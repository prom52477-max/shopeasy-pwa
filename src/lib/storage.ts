import type { AppState, CreditEntry, LedgerEntry } from './types';

export const STORAGE_KEY = 'shopeasy_pwa_state_v2';
const LEGACY_KEY = 'shopeasy_pwa_state_v1';

export function createInitialState(): AppState {
  return {
    shopName: '',
    onboarded: false,
    trialStartedAt: new Date().toISOString(),
    trialDays: 7,
    ledger: [],
    credits: [],
    payments: [],
    shopPromptPay: {
      promptPayId: '',
      accountName: '',
    },
    billing: {
      monthlyPrice: 199,
      yearlyPrice: 1990,
    },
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
      amount: typeof item.amount === 'number' && Number.isFinite(item.amount) ? Math.max(0, item.amount) : 0,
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
      const status = item.status === 'paid' ? 'paid' : 'unpaid';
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

export function normalizeState(parsed: unknown): AppState | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const p = parsed as Record<string, unknown>;
  const fallback = createInitialState();
  const billingRaw = (p.billing && typeof p.billing === 'object' ? p.billing : {}) as Record<string, unknown>;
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
    shopName: typeof p.shopName === 'string' ? p.shopName : fallback.shopName,
    onboarded: Boolean(p.onboarded),
    trialStartedAt: typeof p.trialStartedAt === 'string' ? p.trialStartedAt : fallback.trialStartedAt,
    trialDays: typeof p.trialDays === 'number' && p.trialDays > 0 ? p.trialDays : 7,
    paidUntil: typeof p.paidUntil === 'string' ? p.paidUntil : undefined,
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

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
    if (!raw) return createInitialState();
    return normalizeState(JSON.parse(raw)) || createInitialState();
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'พื้นที่เก็บข้อมูลในเครื่องเต็ม กรุณาสำรองข้อมูลและลบรายการเก่าออกบางส่วน',
    };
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

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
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
