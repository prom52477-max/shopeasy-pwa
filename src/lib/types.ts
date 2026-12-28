export type TabKey = 'ledger' | 'credit' | 'billing' | 'settings';

export type EntryType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'transfer';

export interface LedgerEntry {
  id: string;
  type: EntryType;
  paymentMethod: PaymentMethod;
  amount: number;
  category: string;
  note: string;
  createdAt: string; // ISO string
}

export interface CreditEntry {
  id: string;
  customerName: string;
  phone: string;
  amount: number; // Original amount owed
  paidAmount: number; // Amount paid so far (supports partial payment)
  note: string;
  status: 'unpaid' | 'paid';
  createdAt: string;
  paidAt?: string;
  linkedLedgerIds: string[];
}

export interface PaymentRecord {
  id: string;
  planName: string;
  amount: number;
  months: number;
  transferRef: string;
  slipFileName?: string;
  status: 'pending' | 'verified';
  createdAt: string;
}

export interface ShopConfig {
  promptPayId: string;
  accountName: string;
}

export interface BillingConfig {
  monthlyPrice: number;
  yearlyPrice: number;
}

export interface AppState {
  shopName: string;
  onboarded: boolean;
  trialStartedAt: string;
  trialDays: number;
  paidUntil?: string;
  ledger: LedgerEntry[];
  credits: CreditEntry[];
  payments: PaymentRecord[];
  shopPromptPay: ShopConfig;
  billing: BillingConfig;
}
