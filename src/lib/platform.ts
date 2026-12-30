export const PLATFORM_ADMIN_EMAILS: string[] = [
  'prom52477@gmail.com',
];

export function isPlatformAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return PLATFORM_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export interface PlatformPsychologyFlags {
  showYearlySavingsBadge: boolean; // Price Anchoring: "ประหยัด 2 เดือน"
  showTrialUrgencyBanner: boolean; // Loss Aversion: warn when trial <= 3 days left
  showSetupChecklist: boolean;     // Endowed Progress / Zeigarnik onboarding bar
}

export interface PlatformConfig {
  brandName: string;
  promptPayId: string;     // Platform owner's PromptPay ID for collecting subscriptions
  accountName: string;     // Platform owner's bank account name
  monthlyPrice: number;
  yearlyPrice: number;
  trialDays: number;
  trialMaxLedger: number;
  trialMaxCredits: number;
  supportLine: string;     // e.g. LINE ID or phone number
  announcement: string;    // Optional banner shown across shops
  psychology: PlatformPsychologyFlags;
  updatedAt: string;
}

export interface SubscriptionSubmission {
  id: string;
  shopId: string;
  shopName: string;
  ownerEmail: string;
  planName: string;
  months: number;
  amount: number;
  transferRef: string;
  slipFileName?: string;
  slipImageDataUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectReason?: string;
  createdAt: string;
  reviewedAt?: string;
}

const PLATFORM_CONFIG_KEY = 'shopeasy_platform_config_v1';
const PLATFORM_SUBMISSIONS_KEY = 'shopeasy_platform_submissions_v1';

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  brandName: 'สมุดร้านค้า Pro',
  promptPayId: '',
  accountName: '',
  monthlyPrice: 199,
  yearlyPrice: 1990,
  trialDays: 7,
  trialMaxLedger: 30,
  trialMaxCredits: 5,
  supportLine: '',
  announcement: '',
  psychology: {
    showYearlySavingsBadge: true,
    showTrialUrgencyBanner: true,
    showSetupChecklist: true,
  },
  updatedAt: new Date().toISOString(),
};

export function loadPlatformConfig(): PlatformConfig {
  try {
    const raw = window.localStorage.getItem(PLATFORM_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_PLATFORM_CONFIG, psychology: { ...DEFAULT_PLATFORM_CONFIG.psychology } };
    const parsed = JSON.parse(raw) as Partial<PlatformConfig>;
    return {
      ...DEFAULT_PLATFORM_CONFIG,
      ...parsed,
      psychology: {
        ...DEFAULT_PLATFORM_CONFIG.psychology,
        ...(parsed.psychology || {}),
      },
    };
  } catch {
    return { ...DEFAULT_PLATFORM_CONFIG, psychology: { ...DEFAULT_PLATFORM_CONFIG.psychology } };
  }
}

export function savePlatformConfig(cfg: PlatformConfig): void {
  try {
    window.localStorage.setItem(
      PLATFORM_CONFIG_KEY,
      JSON.stringify({ ...cfg, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPlatformSubmissions(): SubscriptionSubmission[] {
  try {
    const raw = window.localStorage.getItem(PLATFORM_SUBMISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SubscriptionSubmission[]) : [];
  } catch {
    return [];
  }
}

export function savePlatformSubmissions(list: SubscriptionSubmission[]): void {
  try {
    window.localStorage.setItem(PLATFORM_SUBMISSIONS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}
