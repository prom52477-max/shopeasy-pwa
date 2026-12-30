export type TabKey = 'orders' | 'menu' | 'ledger' | 'credit' | 'billing' | 'settings';

export type ShopType = 'retail' | 'restaurant' | 'online';

export type EntryType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'transfer';

export interface FeatureFlags {
  menu: boolean;
  tableOrder: boolean;
  ledger: boolean;
  credit: boolean;
  voiceAlert: boolean;
  billing: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  imageDataUrl?: string; // Resized compressed thumbnail (~10-15KB)
  available: boolean;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
}

export type OrderStatus = 'new' | 'cooking' | 'served' | 'paid' | 'cancelled';

export interface ShopOrder {
  id: string;
  orderNumber: number;
  tableLabel: string; // e.g. "โต๊ะ 1" or "สั่งกลับบ้าน / จัดส่ง"
  customerNote: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  linkedLedgerId?: string;
  createdAt: string;
  paidAt?: string;
}

export interface LedgerEntry {
  id: string;
  type: EntryType;
  paymentMethod: PaymentMethod;
  amount: number;
  category: string;
  note: string;
  createdAt: string;
}

export interface CreditEntry {
  id: string;
  customerName: string;
  phone: string;
  amount: number;
  paidAmount: number;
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
  slipImageDataUrl?: string;
  status: 'pending' | 'verified' | 'rejected';
  rejectReason?: string;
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
  shopId: string;
  shopName: string;
  shopType: ShopType;
  features: FeatureFlags;
  tableCount: number;
  onboarded: boolean;
  trialStartedAt: string;
  trialDays: number;
  paidUntil?: string;
  menu: MenuItem[];
  orders: ShopOrder[];
  ledger: LedgerEntry[];
  credits: CreditEntry[];
  payments: PaymentRecord[];
  shopPromptPay: ShopConfig;
  billing: BillingConfig;
}

export interface ShopSummary {
  shopId: string;
  shopName: string;
  shopType: ShopType;
  updatedAt: string;
}
