import { useCallback, useEffect, useRef, useState } from 'react';
import { QrCode, RotateCcw, Settings, Smartphone, Users, Wallet } from 'lucide-react';
import { LedgerTab } from './components/LedgerTab';
import { CreditTab } from './components/CreditTab';
import { BillingTab } from './components/BillingTab';
import { SettingsTab } from './components/SettingsTab';
import {
  InstallAppModal,
  type BeforeInstallPromptEvent,
} from './components/InstallAppModal';
import { formatBaht, loadState, makeId, saveState } from './lib/storage';
import { isProActive } from './lib/plan';
import type {
  AppState,
  BillingConfig,
  CreditEntry,
  EntryType,
  LedgerEntry,
  PaymentMethod,
  ShopConfig,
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

export function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [storageError, setStorageError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t === 'credit' || t === 'billing' || t === 'settings') return t;
    return 'ledger';
  });
  const [quickOpenType, setQuickOpenType] = useState<EntryType | null>(() => {
    const q = new URLSearchParams(window.location.search).get('quick');
    return q === 'income' || q === 'expense' ? q : null;
  });
  const [shopNameDraft, setShopNameDraft] = useState('');
  const [onboardError, setOnboardError] = useState('');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandalone());
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 4500 : 2800);
  }, []);

  useEffect(() => {
    const res = saveState(state);
    setStorageError(res.ok ? null : res.error || 'บันทึกข้อมูลไม่สำเร็จ');
  }, [state]);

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
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const name = shopNameDraft.trim();
    if (!name) {
      setOnboardError('กรุณาใส่ชื่อร้านก่อนเริ่มใช้งาน');
      return;
    }
    setState((prev) => ({
      ...prev,
      shopName: name,
      onboarded: true,
      trialStartedAt: prev.trialStartedAt || new Date().toISOString(),
    }));
  };

  const handleAddLedger = (entry: {
    type: EntryType;
    paymentMethod: PaymentMethod;
    amount: number;
    category: string;
    note: string;
  }) => {
    setState((prev) => ({
      ...prev,
      ledger: [
        {
          id: makeId(),
          ...entry,
          createdAt: new Date().toISOString(),
        },
        ...prev.ledger,
      ],
    }));
    showToast(entry.type === 'income' ? `บันทึกรายรับ ฿${formatBaht(entry.amount)} แล้ว` : `บันทึกรายจ่าย ฿${formatBaht(entry.amount)} แล้ว`);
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
    setState((prev) => ({
      ...prev,
      ledger: prev.ledger.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleDeleteLedger = (id: string) => {
    const removed: LedgerEntry | undefined = state.ledger.find((item) => item.id === id);
    if (!removed) return;
    setState((prev) => ({
      ...prev,
      ledger: prev.ledger.filter((item) => item.id !== id),
    }));
    showToast(`ลบรายการ ฿${formatBaht(removed.amount)} แล้ว`, () => {
      setState((prev) => ({ ...prev, ledger: [removed, ...prev.ledger] }));
    });
  };

  const handleAddCredit = (entry: {
    customerName: string;
    phone: string;
    amount: number;
    note: string;
  }) => {
    setState((prev) => ({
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
    setState((prev) => ({
      ...prev,
      credits: prev.credits.map((c) => {
        if (c.id !== id) return c;
        const paidAmount = Math.min(patch.amount, c.paidAmount);
        return {
          ...c,
          ...patch,
          paidAmount,
          status: paidAmount >= patch.amount ? 'paid' : 'unpaid',
        };
      }),
    }));
  };

  const handleRecordCreditPayment = (id: string, payAmount: number, method: PaymentMethod) => {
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
    setState((prev) => ({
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
    showToast(
      done
        ? `ปิดยอด ${target.customerName} ฿${formatBaht(payAmount)} และลงรายรับแล้ว`
        : `รับบางส่วน ${target.customerName} ฿${formatBaht(payAmount)} แล้ว`
    );
  };

  const handleMarkCreditUnpaid = (id: string) => {
    const target = state.credits.find((c) => c.id === id);
    if (!target) return;
    const linkedSet = new Set(target.linkedLedgerIds);
    setState((prev) => ({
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
    const removedCredit: CreditEntry | undefined = state.credits.find((c) => c.id === id);
    if (!removedCredit) return;
    const linkedSet = new Set(removedCredit.linkedLedgerIds);
    const removedLedgers = state.ledger.filter((l) => linkedSet.has(l.id));
    setState((prev) => ({
      ...prev,
      ledger: prev.ledger.filter((l) => !linkedSet.has(l.id)),
      credits: prev.credits.filter((c) => c.id !== id),
    }));
    showToast(`ลบเงินเชื่อ ${removedCredit.customerName} แล้ว`, () => {
      setState((prev) => ({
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
  }) => {
    setState((prev) => ({
      ...prev,
      payments: [
        {
          id: makeId(),
          ...record,
          status: 'pending',
          createdAt: new Date().toISOString(),
        },
        ...prev.payments,
      ],
    }));
  };

  const handleSaveSettings = (patch: {
    shopName: string;
    shopPromptPay: ShopConfig;
    billing: BillingConfig;
  }) => {
    setState((prev) => ({ ...prev, ...patch }));
  };

  if (!state.onboarded) {
    return (
      <main className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-md flex-col justify-between px-5 py-8">
        <div>
          <div className="mb-8 flex items-center gap-3">
            <img
              src="./icon-192.png"
              alt="สมุดร้านค้า"
              className="h-14 w-14 rounded-2xl border border-line shadow-sm"
            />
            <div>
              <h1 className="text-2xl font-bold text-ink">สมุดร้านค้า</h1>
              <p className="text-sm text-ink-muted">จดง่าย · เพิ่มลงหน้าจอได้เลย</p>
            </div>
          </div>

          <h2 className="text-3xl leading-tight font-bold text-ink">
            เลิกจดสมุดหาย
            <br />
            จบทุกยอดใน 5 วินาที
          </h2>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            จดยอดขายแยกสด/โอน สรุปปิดร้าน เงินเชื่อ และพร้อมเพย์ QR ไม่ต้องโหลดไฟล์ ไม่ต้องลงแอปจากสโตร์
          </p>

          <form onSubmit={handleStart} className="mt-8 space-y-3" noValidate>
            <label htmlFor="onboard-shop" className="block text-sm font-bold text-ink">
              ชื่อร้านของคุณ
            </label>
            <input
              id="onboard-shop"
              type="text"
              placeholder="เช่น ร้านป้าแดง ตามสั่ง"
              value={shopNameDraft}
              aria-invalid={Boolean(onboardError)}
              onChange={(e) => {
                setShopNameDraft(e.target.value);
                if (onboardError) setOnboardError('');
              }}
              className="min-h-[56px] w-full rounded-2xl border border-line bg-surface px-4 text-lg font-semibold text-ink outline-none focus:border-forest"
            />
            {onboardError && <p role="alert" className="text-sm font-medium text-terra">{onboardError}</p>}
            <button
              type="submit"
              className="min-h-[56px] w-full rounded-2xl bg-forest text-base font-bold text-white shadow-sm active:scale-[0.99]"
            >
              เริ่มใช้งานฟรี 7 วัน
            </button>
          </form>
        </div>

        <button
          type="button"
          onClick={() => setInstallOpen(true)}
          className="mt-8 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface text-sm font-semibold text-ink"
        >
          <Smartphone className="h-4 w-4 text-forest" />
          ดูวิธีเพิ่มเป็นแอปบนหน้าจอมือถือ
        </button>

        <InstallAppModal
          open={installOpen}
          onClose={() => setInstallOpen(false)}
          canPrompt={Boolean(installPrompt)}
          onPromptInstall={handlePromptInstall}
          isStandalone={isStandalone}
        />
      </main>
    );
  }

  const unpaidCount = state.credits.filter((c) => c.status === 'unpaid').length;
  const isPro = isProActive(state.paidUntil);

  return (
    <div className="min-h-dvh bg-paper">
      {/* Header */}
      <header className="safe-top sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="./icon-192.png"
              alt=""
              className="h-9 w-9 shrink-0 rounded-xl border border-line"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-base font-bold text-ink">{state.shopName}</h1>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isPro ? 'bg-forest text-white' : 'bg-amber-soft text-amber-deep'
                  }`}
                >
                  {isPro ? 'PRO' : 'ทดลองใช้'}
                </span>
              </div>
              <p className="text-xs text-ink-muted">
                {tab === 'ledger' && 'จดรายรับ-รายจ่าย'}
                {tab === 'credit' && 'สมุดเงินเชื่อ'}
                {tab === 'billing' && 'ต่ออายุ / พร้อมเพย์ QR'}
                {tab === 'settings' && 'ตั้งค่าร้าน'}
              </p>
            </div>
          </div>

          {!isStandalone && (
            <button
              type="button"
              onClick={() => setInstallOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-forest-soft px-3.5 text-xs font-bold text-forest"
            >
              <Smartphone className="h-3.5 w-3.5" />
              เพิ่มลงหน้าจอ
            </button>
          )}
        </div>
      </header>

      {/* Storage Quota Warning Banner */}
      {storageError && (
        <div role="alert" className="mx-auto max-w-md px-4 pt-3">
          <div className="rounded-2xl border border-terra/30 bg-terra-soft px-4 py-3 text-sm font-medium text-terra">
            {storageError}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-md px-4 pt-4 pb-32">
        {tab === 'ledger' && (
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
        {tab === 'credit' && (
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
        {tab === 'billing' && (
          <BillingTab
            shopPromptPay={state.shopPromptPay}
            billing={state.billing}
            trialStartedAt={state.trialStartedAt}
            trialDays={state.trialDays}
            payments={state.payments}
            onSubmitPayment={handleSubmitPayment}
            onNotify={(m) => showToast(m)}
            onGoToSettings={() => setTab('settings')}
          />
        )}
        {tab === 'settings' && (
          <SettingsTab
            shopName={state.shopName}
            isPro={isPro}
            shopPromptPay={state.shopPromptPay}
            billing={state.billing}
            fullState={state}
            onSaveSettings={handleSaveSettings}
            onImportState={(imported) => setState(imported)}
            onNotify={(m) => showToast(m)}
            onOpenInstall={() => setInstallOpen(true)}
            onGoToBilling={() => setTab('billing')}
          />
        )}
      </main>

      {/* Undo / Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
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
        </div>
      )}

      {/* Bottom Navigation (4 big thumb targets) */}
      <nav
        aria-label="เมนูหลัก"
        className="safe-bottom fixed right-0 bottom-0 left-0 z-40 border-t border-line bg-surface/95 backdrop-blur"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
          {[
            { key: 'ledger' as const, label: 'จดยอด', icon: Wallet },
            { key: 'credit' as const, label: 'เงินเชื่อ', icon: Users, badge: unpaidCount },
            { key: 'billing' as const, label: 'พร้อมเพย์', icon: QrCode },
            { key: 'settings' as const, label: 'ตั้งค่า', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setTab(item.key)}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold transition ${
                  active ? 'text-forest' : 'text-ink-muted'
                }`}
              >
                <span className="relative">
                  <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : ''}`} />
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-terra px-1 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </span>
                <span>{item.label}</span>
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
  );
}

export default App;
