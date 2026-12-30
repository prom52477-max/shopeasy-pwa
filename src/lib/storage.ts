import type {
  AppState,
  CreditEntry,
  FeatureFlags,
  LedgerEntry,
  MenuItem,
  ShopOrder,
  ShopSummary,
  ShopType,
} from './types';
import { SHOP_TYPE_PRESETS } from './shopPresets';

export const SHOPS_INDEX_KEY = 'shopeasy_shops_index_v3';
export const ACTIVE_SHOP_KEY = 'shopeasy_active_shop_v3';
const SHOP_DATA_PREFIX = 'shopeasy_shop_data_v3_';
const LEGACY_V2_KEY = 'shopeasy_pwa_state_v2';
const LEGACY_V1_KEY = 'shopeasy_pwa_state_v1';

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Removes all locally cached shop records & active session pointers when not logged in
 * so unauthenticated/guest data never persists or leaks across sessions.
 */
export function clearLocalGuestData(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (
        k &&
        (k === SHOPS_INDEX_KEY ||
          k === ACTIVE_SHOP_KEY ||
          k === LEGACY_V1_KEY ||
          k === LEGACY_V2_KEY ||
          k.startsWith(SHOP_DATA_PREFIX))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function createShopState(opts: {
  shopId?: string;
  shopName: string;
  shopType: ShopType;
  features?: FeatureFlags;
  tableCount?: number;
}): AppState {
  const preset = SHOP_TYPE_PRESETS[opts.shopType];
  return {
    shopId: opts.shopId || makeId(),
    shopName: opts.shopName,
    shopType: opts.shopType,
    features: opts.features ? { ...opts.features } : { ...preset.defaultFeatures },
    tableCount:
      typeof opts.tableCount === 'number' && opts.tableCount >= 0
        ? opts.tableCount
        : preset.defaultTableCount,
    onboarded: true,
    trialStartedAt: new Date().toISOString(),
    trialDays: 7,
    menu: [],
    orders: [],
    ledger: [],
    credits: [],
    payments: [],
    shopPromptPay: { promptPayId: '', accountName: '' },
    billing: { monthlyPrice: 199, yearlyPrice: 1990 },
  };
}

function normalizeLedger(raw: unknown): LedgerEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id : makeId(),
      type: item.type === 'expense' ? ('expense' as const) : ('income' as const),
      paymentMethod: item.paymentMethod === 'transfer' ? ('transfer' as const) : ('cash' as const),
      amount:
        typeof item.amount === 'number' && Number.isFinite(item.amount) ? Math.max(0, item.amount) : 0,
      category: typeof item.category === 'string' ? item.category : 'อื่นๆ',
      note: typeof item.note === 'string' ? item.note : '',
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    }))
    .filter((item) => item.amount > 0);
}

function normalizeCredits(raw: unknown): CreditEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const amount =
        typeof item.amount === 'number' && Number.isFinite(item.amount) ? Math.max(0, item.amount) : 0;
      const status = item.status === 'paid' ? ('paid' as const) : ('unpaid' as const);
      const paidAmount =
        typeof item.paidAmount === 'number' && Number.isFinite(item.paidAmount)
          ? Math.min(amount, Math.max(0, item.paidAmount))
          : status === 'paid'
            ? amount
            : 0;
      const linkedLedgerIds = Array.isArray(item.linkedLedgerIds)
        ? item.linkedLedgerIds.filter((x): x is string => typeof x === 'string')
        : typeof item.linkedLedgerId === 'string'
          ? [item.linkedLedgerId]
          : [];
      return {
        id: typeof item.id === 'string' ? item.id : makeId(),
        customerName: typeof item.customerName === 'string' ? item.customerName : 'ไม่ระบุชื่อ',
        phone: typeof item.phone === 'string' ? item.phone : '',
        amount,
        paidAmount,
        note: typeof item.note === 'string' ? item.note : '',
        status: paidAmount >= amount && amount > 0 ? ('paid' as const) : ('unpaid' as const),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        paidAt: typeof item.paidAt === 'string' ? item.paidAt : undefined,
        linkedLedgerIds,
      };
    })
    .filter((item) => item.amount > 0);
}

function normalizeMenu(raw: unknown): MenuItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id : makeId(),
      name: typeof item.name === 'string' ? item.name : 'เมนูไม่ระบุชื่อ',
      price:
        typeof item.price === 'number' && Number.isFinite(item.price) ? Math.max(0, item.price) : 0,
      category: typeof item.category === 'string' && item.category.trim() ? item.category : 'ทั่วไป',
      description: typeof item.description === 'string' ? item.description : '',
      imageDataUrl: typeof item.imageDataUrl === 'string' ? item.imageDataUrl : undefined,
      available: item.available !== false,
    }))
    .filter((item) => item.name.trim().length > 0);
}

function normalizeOrders(raw: unknown): ShopOrder[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const statusRaw = item.status;
      const status: ShopOrder['status'] =
        statusRaw === 'cooking' ||
        statusRaw === 'served' ||
        statusRaw === 'paid' ||
        statusRaw === 'cancelled'
          ? statusRaw
          : 'new';
      const itemsRaw = Array.isArray(item.items) ? item.items : [];
      const items = itemsRaw
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((x) => ({
          menuItemId: typeof x.menuItemId === 'string' ? x.menuItemId : makeId(),
          name: typeof x.name === 'string' ? x.name : 'สินค้า',
          price: typeof x.price === 'number' && Number.isFinite(x.price) ? x.price : 0,
          qty: typeof x.qty === 'number' && x.qty > 0 ? Math.round(x.qty) : 1,
        }));
      const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
      return {
        id: typeof item.id === 'string' ? item.id : makeId(),
        orderNumber:
          typeof item.orderNumber === 'number' && item.orderNumber > 0 ? item.orderNumber : idx + 1,
        tableLabel: typeof item.tableLabel === 'string' ? item.tableLabel : 'หน้าร้าน',
        customerNote: typeof item.customerNote === 'string' ? item.customerNote : '',
        items,
        total:
          typeof item.total === 'number' && Number.isFinite(item.total) ? item.total : total,
        status,
        paymentMethod:
          item.paymentMethod === 'transfer' || item.paymentMethod === 'cash'
            ? item.paymentMethod
            : undefined,
        linkedLedgerId: typeof item.linkedLedgerId === 'string' ? item.linkedLedgerId : undefined,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        paidAt: typeof item.paidAt === 'string' ? item.paidAt : undefined,
      };
    });
}

export function normalizeState(parsed: unknown): AppState | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const p = parsed as Record<string, unknown>;
  const shopType: ShopType =
    p.shopType === 'restaurant' || p.shopType === 'online' ? p.shopType : 'retail';
  const preset = SHOP_TYPE_PRESETS[shopType];
  const featRaw = (p.features && typeof p.features === 'object' ? p.features : {}) as Record<
    string,
    unknown
  >;
  const features: FeatureFlags = {
    menu: typeof featRaw.menu === 'boolean' ? featRaw.menu : preset.defaultFeatures.menu,
    tableOrder:
      typeof featRaw.tableOrder === 'boolean' ? featRaw.tableOrder : preset.defaultFeatures.tableOrder,
    ledger: typeof featRaw.ledger === 'boolean' ? featRaw.ledger : preset.defaultFeatures.ledger,
    credit: typeof featRaw.credit === 'boolean' ? featRaw.credit : preset.defaultFeatures.credit,
    voiceAlert:
      typeof featRaw.voiceAlert === 'boolean' ? featRaw.voiceAlert : preset.defaultFeatures.voiceAlert,
    billing: typeof featRaw.billing === 'boolean' ? featRaw.billing : preset.defaultFeatures.billing,
  };

  const billingRaw = (p.billing && typeof p.billing === 'object' ? p.billing : {}) as Record<
    string,
    unknown
  >;
  const shopPpRaw = (p.shopPromptPay && typeof p.shopPromptPay === 'object'
    ? p.shopPromptPay
    : {}) as Record<string, unknown>;
  const legacyPpId = typeof billingRaw.promptPayId === 'string' ? billingRaw.promptPayId : '';
  const legacyAccName = typeof billingRaw.accountName === 'string' ? billingRaw.accountName : '';

  const paymentsRaw = Array.isArray(p.payments) ? p.payments : [];
  const payments = paymentsRaw
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x) => ({
      id: typeof x.id === 'string' ? x.id : makeId(),
      planName: typeof x.planName === 'string' ? x.planName : 'รายเดือน',
      amount: typeof x.amount === 'number' && Number.isFinite(x.amount) ? x.amount : 0,
      months: typeof x.months === 'number' && x.months > 0 ? x.months : 1,
      transferRef: typeof x.transferRef === 'string' ? x.transferRef : '',
      slipFileName: typeof x.slipFileName === 'string' ? x.slipFileName : undefined,
      status: x.status === 'verified' ? ('verified' as const) : ('pending' as const),
      createdAt: typeof x.createdAt === 'string' ? x.createdAt : new Date().toISOString(),
    }));

  return {
    shopId: typeof p.shopId === 'string' && p.shopId ? p.shopId : makeId(),
    shopName: typeof p.shopName === 'string' ? p.shopName : '',
    shopType,
    features,
    tableCount:
      typeof p.tableCount === 'number' && p.tableCount >= 0
        ? Math.min(99, Math.round(p.tableCount))
        : preset.defaultTableCount,
    onboarded: Boolean(p.onboarded),
    trialStartedAt:
      typeof p.trialStartedAt === 'string' ? p.trialStartedAt : new Date().toISOString(),
    trialDays: typeof p.trialDays === 'number' && p.trialDays > 0 ? p.trialDays : 7,
    paidUntil: typeof p.paidUntil === 'string' ? p.paidUntil : undefined,
    menu: normalizeMenu(p.menu),
    orders: normalizeOrders(p.orders),
    ledger: normalizeLedger(p.ledger),
    credits: normalizeCredits(p.credits),
    payments,
    shopPromptPay: {
      promptPayId: typeof shopPpRaw.promptPayId === 'string' ? shopPpRaw.promptPayId : legacyPpId,
      accountName: typeof shopPpRaw.accountName === 'string' ? shopPpRaw.accountName : legacyAccName,
    },
    billing: {
      monthlyPrice:
        typeof billingRaw.monthlyPrice === 'number' && billingRaw.monthlyPrice > 0
          ? billingRaw.monthlyPrice
          : 199,
      yearlyPrice:
        typeof billingRaw.yearlyPrice === 'number' && billingRaw.yearlyPrice > 0
          ? billingRaw.yearlyPrice
          : 1990,
    },
  };
}

export function loadShopsIndex(): ShopSummary[] {
  try {
    const raw = localStorage.getItem(SHOPS_INDEX_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        return list.filter(
          (x): x is ShopSummary =>
            Boolean(x && typeof x.shopId === 'string' && typeof x.shopName === 'string')
        );
      }
    }
    // Migrate legacy single-shop data once if present
    const legacyRaw = localStorage.getItem(LEGACY_V2_KEY) || localStorage.getItem(LEGACY_V1_KEY);
    if (legacyRaw) {
      const normalized = normalizeState(JSON.parse(legacyRaw));
      if (normalized && normalized.onboarded && normalized.shopName) {
        saveShopState(normalized);
        return loadShopsIndex();
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export function getActiveShopId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SHOP_KEY);
  } catch {
    return null;
  }
}

export function setActiveShopId(shopId: string | null): void {
  try {
    if (shopId) localStorage.setItem(ACTIVE_SHOP_KEY, shopId);
    else localStorage.removeItem(ACTIVE_SHOP_KEY);
  } catch {
    // ignore
  }
}

export function loadShopState(shopId: string): AppState | null {
  try {
    const raw = localStorage.getItem(`${SHOP_DATA_PREFIX}${shopId}`);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveShopState(state: AppState): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(`${SHOP_DATA_PREFIX}${state.shopId}`, JSON.stringify(state));
    const currentIndexRaw = localStorage.getItem(SHOPS_INDEX_KEY);
    const list: ShopSummary[] = currentIndexRaw ? JSON.parse(currentIndexRaw) : [];
    const nextEntry: ShopSummary = {
      shopId: state.shopId,
      shopName: state.shopName,
      shopType: state.shopType,
      updatedAt: new Date().toISOString(),
    };
    const filtered = Array.isArray(list) ? list.filter((s) => s.shopId !== state.shopId) : [];
    localStorage.setItem(SHOPS_INDEX_KEY, JSON.stringify([nextEntry, ...filtered]));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'พื้นที่เก็บข้อมูลในเครื่องเต็ม กรุณาสำรองข้อมูลและลบรูปเมนูหรือรายการเก่าออกบางส่วน',
    };
  }
}

export function deleteShop(shopId: string): void {
  try {
    localStorage.removeItem(`${SHOP_DATA_PREFIX}${shopId}`);
    const list = loadShopsIndex().filter((s) => s.shopId !== shopId);
    localStorage.setItem(SHOPS_INDEX_KEY, JSON.stringify(list));
    if (getActiveShopId() === shopId) {
      setActiveShopId(null);
    }
  } catch {
    // ignore
  }
}

export function formatBaht(amount: number): string {
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function isSameLocalDay(isoA: string, dateB = new Date()): boolean {
  const a = new Date(isoA);
  return (
    a.getFullYear() === dateB.getFullYear() &&
    a.getMonth() === dateB.getMonth() &&
    a.getDate() === dateB.getDate()
  );
}

export function isYesterday(isoA: string): boolean {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return isSameLocalDay(isoA, y);
}

export function formatShortTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
}

export function formatThaiDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
}

export function getTrialDaysLeft(trialStartedAt: string, trialDays: number): number {
  const start = new Date(trialStartedAt).getTime();
  const msLeft = start + trialDays * 24 * 60 * 60 * 1000 - Date.now();
  return Math.max(0, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
}

export async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
