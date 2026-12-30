import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ClipboardList,
  QrCode,
  RotateCcw,
  Settings,
  Smartphone,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { SPRING_SNAPPY } from './components/MotionPrimitives';
import { ShopPortal } from './components/ShopPortal';
import { OrdersTab } from './components/OrdersTab';
import { MenuTab } from './components/MenuTab';
import { CustomerOrderView } from './components/CustomerOrderView';
import { LedgerTab } from './components/LedgerTab';
import { CreditTab } from './components/CreditTab';
import { BillingTab } from './components/BillingTab';
import { SettingsTab } from './components/SettingsTab';
import { PlatformAdminView } from './components/PlatformAdminView';
import {
  isPlatformAdminEmail,
  loadPlatformConfig,
  loadPlatformSubmissions,
  savePlatformConfig,
  savePlatformSubmissions,
  type PlatformConfig,
  type SubscriptionSubmission,
} from './lib/platform';
import {
  InstallAppModal,
  type BeforeInstallPromptEvent,
} from './components/InstallAppModal';
import {
  clearLocalGuestData,
  createShopState,
  deleteShop,
  formatBaht,
  getActiveShopId,
  loadShopState,
  loadShopsIndex,
  makeId,
  saveShopState,
  setActiveShopId,
} from './lib/storage';
import { isProActive } from './lib/plan';
import { playMoneyReceivedAlert, playNewOrderAlert } from './lib/shopPresets';
import type { User } from 'firebase/auth';
import {
  deleteIncomingOrder,
  deleteShopCloud,
  fetchPublicMenu,
  publishPublicMenu,
  saveShopCloud,
  signInGoogle,
  signOutGoogle,
  subscribeAuth,
  subscribeIncomingOrders,
  subscribeOwnerShops,
  submitPublicOrder,
  updateIncomingOrderStatus,
} from './lib/cloudSync';
import type {
  AppState,
  BillingConfig,
  CreditEntry,
  EntryType,
  FeatureFlags,
  LedgerEntry,
  MenuItem,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  ShopConfig,
  ShopOrder,
  ShopSummary,
  ShopType,
  TabKey,
} from './lib/types';

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const displayStandalone = window.matchMedia?.('(display-mode: standalone)').matches;
  const iosStandalone = Boolean((window.navigator as { standalone?: boolean }).standalone);
  return Boolean(displayStandalone || iosStandalone);
}

interface ToastState {
  message: string;
  undo?: () => void;
}

function getDefaultTab(features: FeatureFlags): TabKey {
  if (features.tableOrder) return 'orders';
  if (features.menu) return 'menu';
  if (features.ledger) return 'ledger';
  if (features.credit) return 'credit';
  if (features.billing) return 'billing';
  return 'settings';
}

export function App() {
  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const orderModeShopId = initialParams.get('mode') === 'order' ? initialParams.get('shop') : null;
  const orderModeTable = initialParams.get('table') || 'โต๊ะ 1';

  const [shopsIndex, setShopsIndex] = useState<ShopSummary[]>(() => loadShopsIndex());
  const [state, setState] = useState<AppState | null>(() => {
    if (orderModeShopId) {
      return loadShopState(orderModeShopId);
    }
    const activeId = getActiveShopId();
    return activeId ? loadShopState(activeId) : null;
  });
  const [customerModeTable, setCustomerModeTable] = useState<string | null>(
    orderModeShopId ? orderModeTable : null
  );
  const [kitchenMode, setKitchenMode] = useState<boolean>(
    () => initialParams.get('mode') === 'kitchen' && Boolean(initialParams.get('shop'))
  );
  const [platformAdminMode, setPlatformAdminMode] = useState<boolean>(false);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(() => loadPlatformConfig());
  const [submissions, setSubmissions] = useState<SubscriptionSubmission[]>(() =>
    loadPlatformSubmissions()
  );
  const [storageError, setStorageError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>(() => {
    const t = initialParams.get('tab');
    if (
      t === 'orders' ||
      t === 'menu' ||
      t === 'ledger' ||
      t === 'credit' ||
      t === 'billing' ||
      t === 'settings'
    ) {
      return t;
    }
    const activeId = getActiveShopId();
    const s = activeId ? loadShopState(activeId) : null;
    return s ? getDefaultTab(s.features) : 'ledger';
  });
  const [quickOpenType, setQuickOpenType] = useState<EntryType | null>(() => {
    const q = initialParams.get('quick');
    return q === 'income' || q === 'expense' ? q : null;
  });
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandalone());
  const [toast, setToast] = useState<ToastState | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [publicMenuLoading, setPublicMenuLoading] = useState(false);
  const [publicOrderActive, setPublicOrderActive] = useState(false);
  const [publishedShopId, setPublishedShopId] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const knownOrderIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 4500 : 2800);
  }, []);

  // Firebase Auth listener — strictly wipe unauthenticated guest/local shop data when signed out
  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      setCloudUser(user);
      if (!user && !orderModeShopId) {
        clearLocalGuestData();
        setShopsIndex([]);
        setState(null);
        setKitchenMode(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [orderModeShopId]);

  // Load owner's cloud shops when signed in
  useEffect(() => {
    if (!cloudUser) return;
    const unsub = subscribeOwnerShops(cloudUser.uid, (cloudShops) => {
      if (cloudShops.length > 0) {
        for (const s of cloudShops) {
          saveShopState(s);
        }
        setShopsIndex(loadShopsIndex());
      }
    });
    return () => unsub();
  }, [cloudUser]);

  // Customer QR scan on another phone: load publicMenu from Firestore if not in localStorage
  useEffect(() => {
    if (!orderModeShopId || state) return;
    setPublicMenuLoading(true);
    fetchPublicMenu(orderModeShopId)
      .then((pub) => {
        if (!pub) {
          showToast('ไม่พบร้านนี้บนระบบคลาวด์');
          return;
        }
        setPublicOrderActive(true);
        setState(
          createShopState({
            shopId: pub.shopId,
            shopName: pub.shopName,
            shopType: pub.shopType,
          })
        );
        setState((prev) => (prev ? { ...prev, menu: pub.menu } : prev));
      })
      .catch(() => showToast('โหลดเมนูจากคลาวด์ไม่สำเร็จ'))
      .finally(() => setPublicMenuLoading(false));
  }, [orderModeShopId, state, showToast]);

  // Save locally + mirror to Firebase when signed in (skip mirroring in public customer view)
  useEffect(() => {
    if (!state || publicOrderActive) return;
    const res = saveShopState(state);
    setStorageError(res.ok ? null : res.error || 'บันทึกข้อมูลไม่สำเร็จ');
    setShopsIndex(loadShopsIndex());

    if (cloudUser) {
      const targetShopId = state.shopId;
      const t = window.setTimeout(() => {
        saveShopCloud(cloudUser.uid, state)
          .then(() => publishPublicMenu(cloudUser.uid, state))
          .then(() => setPublishedShopId(targetShopId))
          .catch(() => showToast('ซิงค์ข้อมูลขึ้น Firebase ไม่สำเร็จ'));
      }, 600);
      return () => window.clearTimeout(t);
    }
  }, [state, cloudUser, publicOrderActive, showToast]);

  // Real-time incoming orders listener for signed-in shop owner (only after menu is published)
  useEffect(() => {
    if (
      !cloudUser ||
      !state ||
      !state.features.tableOrder ||
      publicOrderActive ||
      publishedShopId !== state.shopId
    ) {
      return;
    }
    const unsub = subscribeIncomingOrders(
      state.shopId,
      (cloudOrders) => {
        let hasBrandNew = false;
        let newestOrder: ShopOrder | null = null;
        for (const o of cloudOrders) {
          if (!knownOrderIdsRef.current.has(o.id)) {
            knownOrderIdsRef.current.add(o.id);
            if (o.status === 'new') {
              hasBrandNew = true;
              newestOrder = o;
            }
          }
        }
        setState((prev) => {
          if (!prev) return prev;
          const map = new Map<string, ShopOrder>();
          for (const localO of prev.orders) map.set(localO.id, localO);
          for (const cO of cloudOrders) map.set(cO.id, { ...map.get(cO.id), ...cO });
          const merged = Array.from(map.values()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt)
          );
          return { ...prev, orders: merged };
        });
        if (hasBrandNew && newestOrder && state.features.voiceAlert) {
          const kind = newestOrder.customerNote.startsWith('[เรียกพนักงาน]')
            ? 'call_staff'
            : newestOrder.customerNote.startsWith('[เช็คบิล]')
            ? 'request_bill'
            : 'order';
          playNewOrderAlert(newestOrder.tableLabel, kind);
          showToast(
            kind === 'call_staff'
              ? `${newestOrder.tableLabel} เรียกพนักงาน!`
              : kind === 'request_bill'
              ? `${newestOrder.tableLabel} ขอเช็คบิล!`
              : `มีออเดอร์ใหม่จาก ${newestOrder.tableLabel} ฿${formatBaht(newestOrder.total)}`
          );
        }
      },
      () => {
        showToast('เชื่อมต่อรับออเดอร์เรียลไทม์ไม่สำเร็จ');
      }
    );
    return () => unsub();
  }, [
    cloudUser,
    state?.shopId,
    state?.features.tableOrder,
    publicOrderActive,
    publishedShopId,
    showToast,
  ]);

  const handleSignIn = async () => {
    setCloudBusy(true);
    try {
      const u = await signInGoogle();
      showToast(`เชื่อมต่อ Firebase แล้ว (${u.email || u.displayName || 'สำเร็จ'})`);
    } catch {
      showToast('เข้าสู่ระบบ Google ไม่สำเร็จ (ตรวจสอบว่าอนุญาตโดเมนใน Firebase Auth แล้ว)');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    clearLocalGuestData();
    setShopsIndex([]);
    setState(null);
    setKitchenMode(false);
    setCustomerModeTable(null);
    showToast('ออกจากระบบและล้างข้อมูลชั่วคราวบนเครื่องแล้ว');
  };

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handlePromptInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  };

  const handleSelectShop = (shopId: string) => {
    const loaded = loadShopState(shopId);
    if (!loaded) {
      showToast('ไม่พบข้อมูลร้านนี้');
      return;
    }
    setActiveShopId(shopId);
    setState(loaded);
    setCustomerModeTable(null);
    setPublicOrderActive(false);
    setTab(getDefaultTab(loaded.features));
  };

  const handleCreateShop = (opts: {
    shopName: string;
    shopType: ShopType;
    features: FeatureFlags;
    tableCount: number;
  }) => {
    const created = createShopState(opts);
    saveShopState(created);
    if (cloudUser) {
      saveShopCloud(cloudUser.uid, created)
        .then(() => publishPublicMenu(cloudUser.uid, created))
        .catch(() => undefined);
    }
    setActiveShopId(created.shopId);
    setShopsIndex(loadShopsIndex());
    setState(created);
    setCustomerModeTable(null);
    setPublicOrderActive(false);
    setTab(getDefaultTab(created.features));
    showToast(`สร้างร้าน "${created.shopName}" เรียบร้อยแล้ว`);
  };

  const handleDeleteShop = (shopId: string) => {
    deleteShop(shopId);
    if (cloudUser) {
      deleteShopCloud(cloudUser.uid, shopId).catch(() => undefined);
    }
    setShopsIndex(loadShopsIndex());
    if (state?.shopId === shopId) {
      setState(null);
    }
    showToast('ลบร้านเรียบร้อยแล้ว');
  };

  const handleSwitchShop = () => {
    setActiveShopId(null);
    setState(null);
    setCustomerModeTable(null);
  };

  const updateState = (fn: (prev: AppState) => AppState) => {
    setState((prev) => (prev ? fn(prev) : prev));
  };

  // Menu handlers
  const handleAddMenu = (item: Omit<MenuItem, 'id'>) => {
    updateState((prev) => ({
      ...prev,
      menu: [{ id: makeId(), ...item }, ...prev.menu],
    }));
  };

  const handleUpdateMenu = (id: string, patch: Omit<MenuItem, 'id'>) => {
    updateState((prev) => ({
      ...prev,
      menu: prev.menu.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const handleDeleteMenu = (id: string) => {
    if (!state) return;
    const removed = state.menu.find((m) => m.id === id);
    if (!removed) return;
    updateState((prev) => ({ ...prev, menu: prev.menu.filter((m) => m.id !== id) }));
    showToast(`ลบเมนู "${removed.name}" แล้ว`, () => {
      updateState((prev) => ({ ...prev, menu: [removed, ...prev.menu] }));
    });
  };

  const handleToggleMenuAvailable = (id: string) => {
    updateState((prev) => ({
      ...prev,
      menu: prev.menu.map((m) => (m.id === id ? { ...m, available: !m.available } : m)),
    }));
  };

  // Order handlers
  const handleSubmitCustomerOrder = (items: OrderItem[], customerNote: string) => {
    if (!state || !customerModeTable) return;
    const nextNum =
      state.orders.length > 0 ? Math.max(...state.orders.map((o) => o.orderNumber)) + 1 : 1;
    const total = items.reduce((s, i) => s + i.price * i.qty, 0);
    const newOrder: ShopOrder = {
      id: makeId(),
      orderNumber: nextNum,
      tableLabel: customerModeTable,
      customerNote,
      items,
      total,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({ ...prev, orders: [newOrder, ...prev.orders] }));
    if (cloudUser || publicOrderActive) {
      submitPublicOrder(state.shopId, customerModeTable, items, customerNote).catch(() => undefined);
    }
    if (state.features.voiceAlert) {
      playNewOrderAlert(customerModeTable, 'order');
    }
  };

  const handleServiceRequest = (kind: 'call_staff' | 'request_bill') => {
    if (!state || !customerModeTable) return;
    const tag = kind === 'call_staff' ? '[เรียกพนักงาน]' : '[เช็คบิล]';
    const nextNum =
      state.orders.length > 0 ? Math.max(...state.orders.map((o) => o.orderNumber)) + 1 : 1;
    const reqOrder: ShopOrder = {
      id: makeId(),
      orderNumber: nextNum,
      tableLabel: customerModeTable,
      customerNote: `${tag} จาก ${customerModeTable}`,
      items: [],
      total: 0,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({ ...prev, orders: [reqOrder, ...prev.orders] }));
    if (state.features.voiceAlert) {
      playNewOrderAlert(customerModeTable, kind);
    }
  };

  const handleChangeOrderStatus = (id: string, status: OrderStatus) => {
    updateState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === id ? { ...o, status } : o)),
    }));
    if (cloudUser && state) {
      updateIncomingOrderStatus(state.shopId, id, status).catch(() => undefined);
    }
  };

  const handleMarkOrderPaid = (id: string, method: PaymentMethod) => {
    if (!state) return;
    const target = state.orders.find((o) => o.id === id);
    if (!target || target.status === 'paid') return;
    const ledgerId = makeId();
    const newLedger: LedgerEntry = {
      id: ledgerId,
      type: 'income',
      paymentMethod: method,
      amount: target.total,
      category: 'ขายหน้าร้าน',
      note: `ออเดอร์ #${target.orderNumber} (${target.tableLabel})`,
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      ledger: [newLedger, ...prev.ledger],
      orders: prev.orders.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'paid',
              paymentMethod: method,
              linkedLedgerId: ledgerId,
              paidAt: new Date().toISOString(),
            }
          : o
      ),
    }));
    if (cloudUser) {
      updateIncomingOrderStatus(state.shopId, id, 'paid').catch(() => undefined);
    }
    if (state.features.voiceAlert) {
      playMoneyReceivedAlert(target.total);
    }
    showToast(`รับเงิน ฿${formatBaht(target.total)} (${method === 'transfer' ? 'โอน' : 'สด'}) แล้ว`);
  };

  const handleMarkOrderPaidSplit = (id: string, cashAmount: number, transferAmount: number) => {
    if (!state) return;
    const target = state.orders.find((o) => o.id === id);
    if (!target || target.status === 'paid') return;
    const nowIso = new Date().toISOString();
    const cashLedgerId = makeId();
    const transferLedgerId = makeId();
    const cashEntry: LedgerEntry = {
      id: cashLedgerId,
      type: 'income',
      paymentMethod: 'cash',
      amount: cashAmount,
      category: 'ขายหน้าร้าน',
      note: `ออเดอร์ #${target.orderNumber} (${target.tableLabel}) [แยกจ่าย: สด]`,
      createdAt: nowIso,
    };
    const transferEntry: LedgerEntry = {
      id: transferLedgerId,
      type: 'income',
      paymentMethod: 'transfer',
      amount: transferAmount,
      category: 'ขายหน้าร้าน',
      note: `ออเดอร์ #${target.orderNumber} (${target.tableLabel}) [แยกจ่าย: โอน]`,
      createdAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      ledger: [transferEntry, cashEntry, ...prev.ledger],
      orders: prev.orders.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'paid',
              paymentMethod: 'transfer',
              linkedLedgerId: transferLedgerId,
              paidAt: nowIso,
            }
          : o
      ),
    }));
    if (cloudUser) {
      updateIncomingOrderStatus(state.shopId, id, 'paid').catch(() => undefined);
    }
    if (state.features.voiceAlert) {
      playMoneyReceivedAlert(target.total);
    }
    showToast(
      `รับแยกจ่าย ฿${formatBaht(target.total)} (สด ฿${formatBaht(cashAmount)} + โอน ฿${formatBaht(
        transferAmount
      )})`
    );
  };

  const handleDeleteOrder = (id: string) => {
    if (!state) return;
    const removed = state.orders.find((o) => o.id === id);
    if (!removed) return;
    updateState((prev) => ({
      ...prev,
      ledger: removed.linkedLedgerId
        ? prev.ledger.filter((l) => l.id !== removed.linkedLedgerId)
        : prev.ledger,
      orders: prev.orders.filter((o) => o.id !== id),
    }));
    if (cloudUser) {
      deleteIncomingOrder(state.shopId, id).catch(() => undefined);
    }
    showToast(`ลบออเดอร์ #${removed.orderNumber} แล้ว`);
  };

  // Ledger handlers
  const handleAddLedger = (entry: {
    type: EntryType;
    paymentMethod: PaymentMethod;
    amount: number;
    category: string;
    note: string;
  }) => {
    updateState((prev) => ({
      ...prev,
      ledger: [{ id: makeId(), ...entry, createdAt: new Date().toISOString() }, ...prev.ledger],
    }));
    if (entry.type === 'income' && state?.features.voiceAlert) {
      playMoneyReceivedAlert(entry.amount);
    }
    showToast(
      entry.type === 'income'
        ? `บันทึกรายรับ ฿${formatBaht(entry.amount)} แล้ว`
        : `บันทึกรายจ่าย ฿${formatBaht(entry.amount)} แล้ว`
    );
  };

  const handleUpdateLedger = (
    id: string,
    patch: {
      type: EntryType;
      paymentMethod: PaymentMethod;
      amount: number;
      category: string;
      note: string;
    }
  ) => {
    updateState((prev) => ({
      ...prev,
      ledger: prev.ledger.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleDeleteLedger = (id: string) => {
    if (!state) return;
    const removed = state.ledger.find((item) => item.id === id);
    if (!removed) return;
    updateState((prev) => ({
      ...prev,
      ledger: prev.ledger.filter((item) => item.id !== id),
    }));
    showToast(`ลบรายการ ฿${formatBaht(removed.amount)} แล้ว`, () => {
      updateState((prev) => ({ ...prev, ledger: [removed, ...prev.ledger] }));
    });
  };

  // Credit handlers
  const handleAddCredit = (entry: {
    customerName: string;
    phone: string;
    amount: number;
    note: string;
  }) => {
    updateState((prev) => ({
      ...prev,
      credits: [
        {
          id: makeId(),
          ...entry,
          paidAmount: 0,
          status: 'unpaid',
          createdAt: new Date().toISOString(),
          linkedLedgerIds: [],
        },
        ...prev.credits,
      ],
    }));
    showToast(`จดเงินเชื่อ ${entry.customerName} ฿${formatBaht(entry.amount)} แล้ว`);
  };

  const handleUpdateCredit = (
    id: string,
    patch: { customerName: string; phone: string; amount: number; note: string }
  ) => {
    updateState((prev) => ({
      ...prev,
      credits: prev.credits.map((c) => {
        if (c.id !== id) return c;
        const paidAmount = Math.min(patch.amount, c.paidAmount);
        return { ...c, ...patch, paidAmount, status: paidAmount >= patch.amount ? 'paid' : 'unpaid' };
      }),
    }));
  };

  const handleRecordCreditPayment = (id: string, payAmount: number, method: PaymentMethod) => {
    if (!state) return;
    const target = state.credits.find((c) => c.id === id);
    if (!target) return;
    const ledgerId = makeId();
    const newLedger: LedgerEntry = {
      id: ledgerId,
      type: 'income',
      paymentMethod: method,
      amount: payAmount,
      category: 'รับคืนเงินเชื่อ',
      note: `${target.customerName}${target.note ? ` (${target.note})` : ''}`,
      createdAt: new Date().toISOString(),
    };
    const nextPaid = Math.min(target.amount, target.paidAmount + payAmount);
    const done = nextPaid >= target.amount;
    updateState((prev) => ({
      ...prev,
      ledger: [newLedger, ...prev.ledger],
      credits: prev.credits.map((c) =>
        c.id === id
          ? {
              ...c,
              paidAmount: nextPaid,
              status: done ? 'paid' : 'unpaid',
              paidAt: done ? new Date().toISOString() : c.paidAt,
              linkedLedgerIds: [...c.linkedLedgerIds, ledgerId],
            }
          : c
      ),
    }));
    if (state.features.voiceAlert) {
      playMoneyReceivedAlert(payAmount);
    }
    showToast(
      done
        ? `ปิดยอด ${target.customerName} ฿${formatBaht(payAmount)} และลงรายรับแล้ว`
        : `รับบางส่วน ${target.customerName} ฿${formatBaht(payAmount)} แล้ว`
    );
  };

  const handleMarkCreditUnpaid = (id: string) => {
    if (!state) return;
    const target = state.credits.find((c) => c.id === id);
    if (!target) return;
    const linkedSet = new Set(target.linkedLedgerIds);
    updateState((prev) => ({
      ...prev,
      ledger: prev.ledger.filter((l) => !linkedSet.has(l.id)),
      credits: prev.credits.map((c) =>
        c.id === id
          ? { ...c, status: 'unpaid', paidAmount: 0, paidAt: undefined, linkedLedgerIds: [] }
          : c
      ),
    }));
    showToast(`ย้าย ${target.customerName} กลับเป็นค้างจ่ายแล้ว`);
  };

  const handleDeleteCredit = (id: string) => {
    if (!state) return;
    const removedCredit: CreditEntry | undefined = state.credits.find((c) => c.id === id);
    if (!removedCredit) return;
    const linkedSet = new Set(removedCredit.linkedLedgerIds);
    const removedLedgers = state.ledger.filter((l) => linkedSet.has(l.id));
    updateState((prev) => ({
      ...prev,
      ledger: prev.ledger.filter((l) => !linkedSet.has(l.id)),
      credits: prev.credits.filter((c) => c.id !== id),
    }));
    showToast(`ลบเงินเชื่อ ${removedCredit.customerName} แล้ว`, () => {
      updateState((prev) => ({
        ...prev,
        credits: [removedCredit, ...prev.credits],
        ledger: [...removedLedgers, ...prev.ledger],
      }));
    });
  };

  const handleSubmitPayment = (record: {
    planName: string;
    amount: number;
    months: number;
    transferRef: string;
    slipFileName?: string;
    slipImageDataUrl?: string;
  }) => {
    const id = makeId();
    const nowIso = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      payments: [
        { id, ...record, status: 'pending', createdAt: nowIso },
        ...prev.payments,
      ],
    }));
    if (state) {
      const sub: SubscriptionSubmission = {
        id,
        shopId: state.shopId,
        shopName: state.shopName,
        ownerEmail: cloudUser?.email || '',
        planName: record.planName,
        months: record.months,
        amount: record.amount,
        transferRef: record.transferRef,
        slipFileName: record.slipFileName,
        slipImageDataUrl: record.slipImageDataUrl,
        status: 'pending',
        createdAt: nowIso,
      };
      setSubmissions((prev) => {
        const next = [sub, ...prev];
        savePlatformSubmissions(next);
        return next;
      });
    }
  };

  const handleSavePlatformConfig = (cfg: PlatformConfig) => {
    setPlatformConfig(cfg);
    savePlatformConfig(cfg);
  };

  const handleApproveSubmission = (id: string) => {
    const target = submissions.find((s) => s.id === id);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const daysToAdd = target.months === 12 ? 365 : 30;
    const nextList = submissions.map((s) =>
      s.id === id ? { ...s, status: 'approved' as const, reviewedAt: nowIso } : s
    );
    setSubmissions(nextList);
    savePlatformSubmissions(nextList);

    // Update target shop's paidUntil immediately
    const shopData = loadShopState(target.shopId);
    if (shopData) {
      const baseMs =
        shopData.paidUntil && new Date(shopData.paidUntil).getTime() > Date.now()
          ? new Date(shopData.paidUntil).getTime()
          : Date.now();
      const newPaidUntil = new Date(baseMs + daysToAdd * 86400000).toISOString();
      const updatedShop: AppState = {
        ...shopData,
        paidUntil: newPaidUntil,
        payments: shopData.payments.map((p) =>
          p.id === id ? { ...p, status: 'verified' } : p
        ),
      };
      saveShopState(updatedShop);
      if (state?.shopId === target.shopId) {
        setState(updatedShop);
      }
      if (cloudUser) {
        saveShopCloud(cloudUser.uid, updatedShop).catch(() => undefined);
      }
    }
  };

  const handleRejectSubmission = (id: string, reason: string) => {
    const target = submissions.find((s) => s.id === id);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const nextList = submissions.map((s) =>
      s.id === id
        ? { ...s, status: 'rejected' as const, rejectReason: reason, reviewedAt: nowIso }
        : s
    );
    setSubmissions(nextList);
    savePlatformSubmissions(nextList);

    const shopData = loadShopState(target.shopId);
    if (shopData) {
      const updatedShop: AppState = {
        ...shopData,
        payments: shopData.payments.map((p) =>
          p.id === id ? { ...p, status: 'rejected', rejectReason: reason } : p
        ),
      };
      saveShopState(updatedShop);
      if (state?.shopId === target.shopId) {
        setState(updatedShop);
      }
    }
  };

  const handleSaveSettings = (patch: {
    shopName: string;
    shopPromptPay: ShopConfig;
    billing: BillingConfig;
  }) => {
    updateState((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleFeature = (key: keyof FeatureFlags) => {
    updateState((prev) => {
      const nextFeatures = { ...prev.features, [key]: !prev.features[key] };
      return { ...prev, features: nextFeatures };
    });
  };

  // Loading public menu when scanning QR on another phone
  if (publicMenuLoading) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-paper px-6 text-center">
        <p className="text-base font-bold text-ink">กำลังโหลดเมนูร้าน...</p>
      </main>
    );
  }

  // Loading auth state on initial boot (prevents flashing old local data before auth resolves)
  if (!authReady && !orderModeShopId) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-paper px-6 text-center">
        <p className="text-base font-bold text-ink">กำลังตรวจสอบการเข้าสู่ระบบ...</p>
      </main>
    );
  }

  // Dedicated Platform Super Admin Dashboard (strictly separate from Shop Owner Admin)
  if (platformAdminMode && cloudUser && isPlatformAdminEmail(cloudUser.email)) {
    return (
      <PlatformAdminView
        adminEmail={cloudUser.email || ''}
        config={platformConfig}
        submissions={submissions}
        shops={shopsIndex}
        onSaveConfig={handleSavePlatformConfig}
        onApproveSubmission={handleApproveSubmission}
        onRejectSubmission={handleRejectSubmission}
        onNotify={(m) => showToast(m)}
        onExit={() => setPlatformAdminMode(false)}
      />
    );
  }

  // Not signed in (outside customer QR mode) or no active shop -> strict 3-role Login Portal
  if (!state || (!cloudUser && !customerModeTable)) {
    return (
      <>
        <ShopPortal
          shops={shopsIndex}
          userEmail={cloudUser?.email || null}
          isPlatformAdmin={isPlatformAdminEmail(cloudUser?.email)}
          announcement={platformConfig.announcement}
          cloudBusy={cloudBusy}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSelectShop={(shopId) => {
            setKitchenMode(false);
            handleSelectShop(shopId);
          }}
          onEnterKitchen={(shopId) => {
            handleSelectShop(shopId);
            setKitchenMode(true);
          }}
          onEnterCustomer={(shopId, tableLabel) => {
            handleSelectShop(shopId);
            setKitchenMode(false);
            setCustomerModeTable(tableLabel);
          }}
          onEnterPlatformAdmin={() => setPlatformAdminMode(true)}
          onDeleteShop={handleDeleteShop}
          onCreateShop={handleCreateShop}
          onOpenInstall={() => setInstallOpen(true)}
        />
        <InstallAppModal
          open={installOpen}
          onClose={() => setInstallOpen(false)}
          canPrompt={Boolean(installPrompt)}
          onPromptInstall={handlePromptInstall}
          isStandalone={isStandalone}
        />
      </>
    );
  }

  // Dedicated Kitchen Display Mode (restricted staff view — hides all money, ledger, credit, billing & settings)
  if (kitchenMode) {
    return (
      <div className="min-h-dvh bg-paper pb-10">
        <header className="safe-top sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-ink">จอครัว · {state.shopName}</h1>
              <p className="text-xs font-semibold text-amber-deep">
                โหมดพนักงานครัว (ซ่อนยอดขายและข้อมูลการเงิน)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setKitchenMode(false);
                setState(null);
              }}
              className="min-h-[40px] shrink-0 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-ink"
            >
              สลับฝั่ง / ออก
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-2xl px-4 pt-4">
          <OrdersTab
            orders={state.orders}
            voiceEnabled={state.features.voiceAlert}
            shopPromptPay={state.shopPromptPay}
            kitchenMode
            onChangeStatus={handleChangeOrderStatus}
            onMarkPaid={handleMarkOrderPaid}
            onMarkPaidSplit={handleMarkOrderPaidSplit}
            onDeleteOrder={handleDeleteOrder}
            onOpenCustomerPreview={(lbl) => {
              setKitchenMode(false);
              setCustomerModeTable(lbl);
            }}
            onTestVoice={() => playNewOrderAlert('โต๊ะ 1', 'order')}
          />
        </main>
      </div>
    );
  }

  // Customer Table QR Ordering Mode
  if (customerModeTable) {
    return (
      <CustomerOrderView
        shopName={state.shopName}
        tableLabel={customerModeTable}
        menu={state.menu}
        onSubmitOrder={handleSubmitCustomerOrder}
        onServiceRequest={handleServiceRequest}
        onExit={() => {
          setCustomerModeTable(null);
          if (state.features.tableOrder) setTab('orders');
        }}
      />
    );
  }

  const unpaidCount = state.credits.filter((c) => c.status === 'unpaid').length;
  const activeOrdersCount = state.orders.filter(
    (o) => o.status === 'new' || o.status === 'cooking' || o.status === 'served'
  ).length;
  const isPro = isProActive(state.paidUntil);

  const navItems: Array<{ key: TabKey; label: string; icon: typeof Wallet; badge?: number }> = [
    ...(state.features.tableOrder
      ? [{ key: 'orders' as const, label: 'ออเดอร์', icon: ClipboardList, badge: activeOrdersCount }]
      : []),
    ...(state.features.menu
      ? [{ key: 'menu' as const, label: 'เมนู/QR', icon: UtensilsCrossed }]
      : []),
    ...(state.features.ledger ? [{ key: 'ledger' as const, label: 'จดยอด', icon: Wallet }] : []),
    ...(state.features.credit
      ? [{ key: 'credit' as const, label: 'เงินเชื่อ', icon: Users, badge: unpaidCount }]
      : []),
    ...(state.features.billing ? [{ key: 'billing' as const, label: 'พร้อมเพย์', icon: QrCode }] : []),
    { key: 'settings' as const, label: 'ตั้งค่า', icon: Settings },
  ];

  const validTab = navItems.some((i) => i.key === tab) ? tab : navItems[0].key;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh">
        <header className="safe-top sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="./icon-192.png"
                alt=""
                className="h-10 w-10 shrink-0 rounded-2xl border border-line shadow-sm"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate text-base font-bold text-ink">{state.shopName}</h1>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                      isPro ? 'bg-forest text-white' : 'bg-gold-soft text-amber-deep border border-gold/30'
                    }`}
                  >
                    {isPro ? 'PRO' : 'ทดลองใช้'}
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  {validTab === 'orders' && 'คิวออเดอร์จากโต๊ะ'}
                  {validTab === 'menu' && 'เมนูพร้อมรูป & QR โต๊ะ'}
                  {validTab === 'ledger' && 'จดรายรับ-รายจ่าย'}
                  {validTab === 'credit' && 'สมุดเงินเชื่อ'}
                  {validTab === 'billing' && 'ต่ออายุ / พร้อมเพย์ QR'}
                  {validTab === 'settings' && 'ตั้งค่าร้าน & ฟีเจอร์'}
                </p>
              </div>
            </div>

            {!isStandalone && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setInstallOpen(true)}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border border-forest/15 bg-forest-soft px-3 text-xs font-bold text-forest"
              >
                <Smartphone className="h-3.5 w-3.5" />
                ลงหน้าจอ
              </motion.button>
            )}
          </div>
        </header>

        {storageError && (
          <div role="alert" className="mx-auto max-w-md px-4 pt-3">
            <div className="rounded-2xl border border-terra/30 bg-terra-soft px-4 py-3 text-sm font-medium text-terra">
              {storageError}
            </div>
          </div>
        )}

        <main className="mx-auto max-w-md px-4 pt-4 pb-32">
          <AnimatePresence mode="wait">
            <motion.div
              key={validTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {validTab === 'orders' && (
                <OrdersTab
                  orders={state.orders}
                  voiceEnabled={state.features.voiceAlert}
                  shopPromptPay={state.shopPromptPay}
                  onChangeStatus={handleChangeOrderStatus}
                  onMarkPaid={handleMarkOrderPaid}
                  onMarkPaidSplit={handleMarkOrderPaidSplit}
                  onDeleteOrder={handleDeleteOrder}
                  onOpenCustomerPreview={(lbl) => setCustomerModeTable(lbl)}
                  onTestVoice={() => playMoneyReceivedAlert(199)}
                />
              )}
              {validTab === 'menu' && (
                <MenuTab
                  shopId={state.shopId}
                  shopName={state.shopName}
                  menu={state.menu}
                  tableOrderEnabled={state.features.tableOrder}
                  tableCount={state.tableCount}
                  onAddMenu={handleAddMenu}
                  onUpdateMenu={handleUpdateMenu}
                  onDeleteMenu={handleDeleteMenu}
                  onToggleAvailable={handleToggleMenuAvailable}
                  onUpdateTableCount={(c) => updateState((prev) => ({ ...prev, tableCount: c }))}
                  onOpenCustomerPreview={(lbl) => setCustomerModeTable(lbl)}
                  onNotify={(m) => showToast(m)}
                />
              )}
              {validTab === 'ledger' && (
                <LedgerTab
                  shopName={state.shopName}
                  isPro={isPro}
                  entries={state.ledger}
                  onAdd={handleAddLedger}
                  onUpdate={handleUpdateLedger}
                  onDelete={handleDeleteLedger}
                  onNotify={(m) => showToast(m)}
                  onGoToBilling={() => setTab('billing')}
                  quickOpenType={quickOpenType}
                  onClearQuickOpen={() => setQuickOpenType(null)}
                />
              )}
              {validTab === 'credit' && (
                <CreditTab
                  shopName={state.shopName}
                  isPro={isPro}
                  shopPromptPay={state.shopPromptPay}
                  credits={state.credits}
                  onAdd={handleAddCredit}
                  onUpdate={handleUpdateCredit}
                  onRecordPayment={handleRecordCreditPayment}
                  onMarkUnpaid={handleMarkCreditUnpaid}
                  onDelete={handleDeleteCredit}
                  onNotify={(m) => showToast(m)}
                  onGoToSettings={() => setTab('settings')}
                  onGoToBilling={() => setTab('billing')}
                />
              )}
              {validTab === 'billing' && (
                <BillingTab
                  platformConfig={platformConfig}
                  trialStartedAt={state.trialStartedAt}
                  trialDays={platformConfig.trialDays || state.trialDays}
                  paidUntil={state.paidUntil}
                  payments={state.payments}
                  onSubmitPayment={handleSubmitPayment}
                  onNotify={(m) => showToast(m)}
                />
              )}
              {validTab === 'settings' && (
                <SettingsTab
                  shopName={state.shopName}
                  isPro={isPro}
                  features={state.features}
                  shopPromptPay={state.shopPromptPay}
                  billing={state.billing}
                  fullState={state}
                  onSaveSettings={handleSaveSettings}
                  onToggleFeature={handleToggleFeature}
                  onImportState={(imported) => setState(imported)}
                  onSwitchShop={handleSwitchShop}
                  onNotify={(m) => showToast(m)}
                  onOpenInstall={() => setInstallOpen(true)}
                  onGoToBilling={() => setTab('billing')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={SPRING_SNAPPY}
              className="fixed right-4 bottom-24 left-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-xl"
            >
              <span className="min-w-0 flex-1">{toast.message}</span>
              {toast.undo && (
                <button
                  type="button"
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-white/15 px-3 text-xs font-bold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  เลิกทำ
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dynamic Bottom Navigation with sliding active pill */}
        <nav
          aria-label="เมนูหลัก"
          className="safe-bottom fixed right-0 bottom-0 left-0 z-40 border-t border-line/90 bg-surface/95 backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-md items-stretch justify-around gap-0.5 px-1.5 pt-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = validTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setTab(item.key)}
                  className={`relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition ${
                    active ? 'text-forest' : 'text-ink-muted'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-x-1 inset-y-0.5 rounded-2xl bg-forest-soft"
                    />
                  )}
                  <span className="relative z-10">
                    <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : ''}`} />
                    {item.badge && item.badge > 0 ? (
                      <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-terra px-1 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="relative z-10 truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <InstallAppModal
          open={installOpen}
          onClose={() => setInstallOpen(false)}
          canPrompt={Boolean(installPrompt)}
          onPromptInstall={handlePromptInstall}
          isStandalone={isStandalone}
        />
      </div>
    </MotionConfig>
  );
}

export default App;
