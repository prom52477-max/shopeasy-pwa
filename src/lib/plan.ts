import type { TabKey } from './types';

export type EntryType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'transfer';

export const TRIAL_LIMITS = {
  maxLedgerEntries: 30,
  maxCreditEntries: 5,
} as const;

export function isProActive(paidUntil?: string): boolean {
  if (!paidUntil) return false;
  const ts = new Date(paidUntil).getTime();
  return Number.isFinite(ts) && ts > Date.now();
}

export interface PlanGateProps {
  isPro: boolean;
  onGoToBilling: () => void;
  tab?: TabKey;
}
