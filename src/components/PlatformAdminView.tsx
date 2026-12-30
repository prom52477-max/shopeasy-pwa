import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  Image as ImageIcon,
  LayoutDashboard,
  Megaphone,
  Search,
  Settings2,
  Sparkles,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { BrandLogo } from './BrandLogo';
import type {
  PlatformConfig,
  PlatformPsychologyFlags,
  SubscriptionSubmission,
} from '../lib/platform';
import type { ShopSummary } from '../lib/types';
import { buildPromptPayPayload, detectPromptPayType, formatPromptPayId, sanitizePromptPayId } from '../lib/promptpay';
import { formatBaht, formatThaiDate, formatShortTime } from '../lib/storage';
import { SHOP_TYPE_PRESETS } from '../lib/shopPresets';

type AdminSection = 'overview' | 'slips' | 'shops' | 'settings';

interface PlatformAdminViewProps {
  adminEmail: string;
  config: PlatformConfig;
  submissions: SubscriptionSubmission[];
  shops: ShopSummary[];
  onSaveConfig: (cfg: PlatformConfig) => void;
  onApproveSubmission: (id: string) => void;
  onRejectSubmission: (id: string, reason: string) => void;
  onNotify: (msg: string) => void;
  onExit: () => void;
}

const NAV_ITEMS: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'ภาพรวมระบบ', icon: LayoutDashboard },
  { id: 'slips', label: 'ตรวจสลิป', icon: CreditCard },
  { id: 'shops', label: 'ร้านค้าทั้งหมด', icon: Store },
  { id: 'settings', label: 'ตั้งค่าเว็บ & QR', icon: Settings2 },
];

export function PlatformAdminView({
  adminEmail,
  config,
  submissions,
  shops,
  onSaveConfig,
  onApproveSubmission,
  onRejectSubmission,
  onNotify,
  onExit,
}: PlatformAdminViewProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [slipFilter, setSlipFilter] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [shopQuery, setShopQuery] = useState('');
  const [previewSlip, setPreviewSlip] = useState<SubscriptionSubmission | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('ยอดเงินหรือเวลาโอนไม่ตรง กรุณาตรวจสอบอีกครั้ง');

  // Local editable form for platform settings
  const [draft, setDraft] = useState<PlatformConfig>(config);
  const [settingsError, setSettingsError] = useState('');
  const [previewQr, setPreviewQr] = useState<string | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const previewPayload = useMemo(
    () => buildPromptPayPayload(draft.promptPayId, draft.monthlyPrice),
    [draft.promptPayId, draft.monthlyPrice]
  );

  useEffect(() => {
    let alive = true;
    if (!previewPayload) {
      setPreviewQr(null);
      return;
    }
    QRCode.toDataURL(previewPayload, {
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setPreviewQr(url);
      })
      .catch(() => {
        if (alive) setPreviewQr(null);
      });
    return () => {
      alive = false;
    };
  }, [previewPayload]);

  // Real platform metrics computed strictly from real records
  const stats = useMemo(() => {
    const pending = submissions.filter((s) => s.status === 'pending');
    const approved = submissions.filter((s) => s.status === 'approved');
    const rejected = submissions.filter((s) => s.status === 'rejected');
    const totalRevenue = approved.reduce((sum, s) => sum + s.amount, 0);
    const paidShopIds = new Set(approved.map((s) => s.shopId));
    return {
      pendingCount: pending.length,
      approvedCount: approved.length,
      rejectedCount: rejected.length,
      totalRevenue,
      paidShopsCount: paidShopIds.size,
      totalShops: shops.length,
    };
  }, [submissions, shops]);

  const filteredSubmissions = useMemo(
    () => submissions.filter((s) => s.status === slipFilter),
    [submissions, slipFilter]
  );

  const filteredShops = useMemo(() => {
    const q = shopQuery.trim().toLowerCase();
    if (!q) return shops;
    return shops.filter(
      (s) => s.shopName.toLowerCase().includes(q) || s.shopId.toLowerCase().includes(q)
    );
  }, [shops, shopQuery]);

  const togglePsych = (key: keyof PlatformPsychologyFlags) => {
    setDraft((prev) => ({
      ...prev,
      psychology: { ...prev.psychology, [key]: !prev.psychology[key] },
    }));
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = sanitizePromptPayId(draft.promptPayId);
    if (cleanedId && !detectPromptPayType(cleanedId)) {
      setSettingsError('เลขพร้อมเพย์ต้องเป็นเบอร์มือถือ 10 หลัก หรือเลขบัตร/นิติบุคคล 13 หลัก');
      return;
    }
    if (draft.monthlyPrice <= 0 || draft.yearlyPrice <= 0) {
      setSettingsError('ราคาแพ็กเกจต้องมากกว่า 0 บาท');
      return;
    }
    if (draft.trialDays < 0 || draft.trialDays > 90) {
      setSettingsError('วันทดลองใช้ฟรีต้องอยู่ระหว่าง 0–90 วัน');
      return;
    }
    onSaveConfig({
      ...draft,
      brandName: draft.brandName.trim() || 'สมุดร้านค้า Pro',
      promptPayId: cleanedId,
      accountName: draft.accountName.trim(),
      supportLine: draft.supportLine.trim(),
      announcement: draft.announcement.trim(),
    });
    setSettingsError('');
    onNotify('บันทึกการตั้งค่าแอดมินเว็บเรียบร้อยแล้ว');
  };

  const paidPct =
    stats.totalShops > 0 ? Math.min(100, Math.round((stats.paidShopsCount / stats.totalShops) * 100)) : 0;

  return (
    <div className="min-h-dvh bg-paper text-ink">
      {/* Top Bar */}
      <header className="safe-top sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandLogo size={38} />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-ink">หลังบ้านแอดมินเว็บ</h1>
              <p className="truncate text-[11px] text-ink-muted">{adminEmail}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-line bg-paper px-3 text-xs font-bold text-ink hover:bg-surface-muted"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับหน้าร้าน
          </button>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-5 md:grid-cols-[220px_1fr]">
        {/* Sidebar (Desktop) / Horizontal Pills (Mobile) */}
        <nav className="no-scrollbar flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            const badge = id === 'slips' && stats.pendingCount > 0 ? stats.pendingCount : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex min-h-[42px] shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-ink text-white shadow-xs'
                    : 'border border-line bg-surface text-ink-muted hover:text-ink md:border-transparent md:bg-transparent md:hover:bg-surface-muted'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </span>
                {badge > 0 && (
                  <span className="tabular-nums rounded-full bg-terra px-2 py-0.5 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Main Content with distinct per-section animations */}
        <main className="min-w-0 space-y-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              initial={
                section === 'overview'
                  ? { opacity: 0, y: 20 }
                  : section === 'slips'
                    ? { opacity: 0, x: -20 }
                    : section === 'shops'
                      ? { opacity: 0, scale: 0.96 }
                      : { opacity: 0, x: 22 }
              }
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="space-y-5"
            >
          {/* 1. OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-ink">ภาพรวมแพลตฟอร์ม</h2>
                <p className="text-xs text-ink-muted">
                  แยกจากข้อมูลร้านค้าชัดเจน — แสดงเฉพาะตัวเลขจริงที่บันทึกอยู่ในระบบ
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="card-craft rounded-2xl p-4">
                  <p className="text-xs font-medium text-ink-muted">รายได้แพ็กเกจ (อนุมัติแล้ว)</p>
                  <p className="tabular-nums mt-1.5 text-2xl font-bold text-forest">
                    ฿{formatBaht(stats.totalRevenue)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    จาก {stats.approvedCount} บิลที่อนุมัติ
                  </p>
                </div>

                <div className="card-craft rounded-2xl p-4">
                  <p className="text-xs font-medium text-ink-muted">สลิปรอตรวจสอบ</p>
                  <p className="tabular-nums mt-1.5 text-2xl font-bold text-terra">
                    {stats.pendingCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSlipFilter('pending');
                      setSection('slips');
                    }}
                    className="mt-0.5 text-[11px] font-bold text-forest hover:underline"
                  >
                    ไปหน้าตรวจสลิป →
                  </button>
                </div>

                <div className="card-craft rounded-2xl p-4">
                  <p className="text-xs font-medium text-ink-muted">ร้านค้าที่จ่ายเงินแล้ว</p>
                  <p className="tabular-nums mt-1.5 text-2xl font-bold text-ink">
                    {stats.paidShopsCount}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">สัดส่วน {paidPct}% ของทั้งหมด</p>
                </div>

                <div className="card-craft rounded-2xl p-4">
                  <p className="text-xs font-medium text-ink-muted">ร้านค้าทั้งหมด</p>
                  <p className="tabular-nums mt-1.5 text-2xl font-bold text-ink">
                    {stats.totalShops}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">ในระบบตอนนี้</p>
                </div>
              </div>

              {/* PromptPay Setup Readiness Alert */}
              {!config.promptPayId && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-deep/20 bg-amber-soft p-4">
                  <div>
                    <p className="text-sm font-bold text-amber-deep">
                      ยังไม่ได้ตั้งค่าเบอร์พร้อมเพย์ของเว็บ
                    </p>
                    <p className="text-xs text-amber-deep/90">
                      ร้านค้าจะยังสแกนจ่ายค่าแพ็กเกจรายเดือน/รายปีไม่ได้จนกว่าคุณจะใส่เบอร์พร้อมเพย์จริง
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('settings')}
                    className="min-h-[40px] shrink-0 rounded-xl bg-ink px-4 text-xs font-bold text-white"
                  >
                    ไปตั้งค่าพร้อมเพย์เว็บ
                  </button>
                </div>
              )}

              {/* Plan Mix + Recent Slips */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="card-craft space-y-3 rounded-2xl p-4">
                  <h3 className="text-sm font-bold text-ink">สัดส่วนร้านทดลองใช้ vs ร้านจ่ายเงิน</h3>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full bg-forest transition-all"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-ink-muted">
                    <span>
                      จ่ายเงินแล้ว <strong className="text-forest">{stats.paidShopsCount}</strong> ร้าน
                    </span>
                    <span>
                      ทดลองใช้ / รอต่ออายุ{' '}
                      <strong className="text-ink">
                        {Math.max(0, stats.totalShops - stats.paidShopsCount)}
                      </strong>{' '}
                      ร้าน
                    </span>
                  </div>
                </section>

                <section className="card-craft space-y-2.5 rounded-2xl p-4">
                  <h3 className="text-sm font-bold text-ink">กลยุทธ์จิตวิทยาที่เปิดใช้งานอยู่</h3>
                  <ul className="space-y-2 text-xs">
                    {[
                      {
                        on: config.psychology.showYearlySavingsBadge,
                        label: 'Price Anchoring — ป้าย “ประหยัด 2 เดือน” บนแพ็กเกจรายปี',
                      },
                      {
                        on: config.psychology.showTrialUrgencyBanner,
                        label: 'Loss Aversion — แจ้งเตือนเมื่อวันทดลองใช้เหลือ ≤ 3 วัน',
                      },
                      {
                        on: config.psychology.showSetupChecklist,
                        label: 'Endowed Progress — เช็กลิสต์ตั้งค่าร้านเริ่มต้นกระตุ้นใช้งานจริง',
                      },
                    ].map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        <BadgeCheck
                          className={`h-4 w-4 shrink-0 ${
                            item.on ? 'text-forest' : 'text-ink-muted/40'
                          }`}
                        />
                        <span className={item.on ? 'text-ink' : 'text-ink-muted line-through'}>
                          {item.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          )}

          {/* 2. SLIP VERIFICATION QUEUE */}
          {section === 'slips' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-ink">ตรวจสลิป &amp; อนุมัติแพ็กเกจ</h2>
                  <p className="text-xs text-ink-muted">
                    กดดูรูปสลิปจริงแล้วอนุมัติ เพื่อต่ออายุร้านค้าอัตโนมัติ (+30 หรือ +365 วัน)
                  </p>
                </div>
                <div className="flex rounded-xl border border-line bg-surface p-1 text-xs font-bold">
                  {(
                    [
                      { k: 'pending', label: `รอตรวจ (${stats.pendingCount})` },
                      { k: 'approved', label: `อนุมัติ (${stats.approvedCount})` },
                      { k: 'rejected', label: `ปฏิเสธ (${stats.rejectedCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.k}
                      type="button"
                      onClick={() => setSlipFilter(tab.k)}
                      className={`min-h-[34px] rounded-lg px-3 transition ${
                        slipFilter === tab.k ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSubmissions.length === 0 ? (
                <section className="card-craft rounded-2xl p-10 text-center">
                  <p className="text-sm font-bold text-ink">ยังไม่มีรายการในหมวดนี้</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    เมื่อร้านค้าสแกนพร้อมเพย์และแนบสลิปส่งมา รายการจะโผล่ที่นี่ทันที
                  </p>
                </section>
              ) : (
                <ul className="space-y-3">
                  {filteredSubmissions.map((s) => (
                    <li key={s.id} className="card-craft space-y-3 rounded-2xl p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-base font-bold text-ink">{s.shopName}</p>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                s.status === 'approved'
                                  ? 'bg-forest-soft text-forest'
                                  : s.status === 'rejected'
                                    ? 'bg-terra-soft text-terra'
                                    : 'bg-amber-soft text-amber-deep'
                              }`}
                            >
                              {s.status === 'approved'
                                ? 'อนุมัติแล้ว'
                                : s.status === 'rejected'
                                  ? 'ปฏิเสธแล้ว'
                                  : 'รอตรวจ'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {s.planName} · อ้างอิง: {s.transferRef || 'ไม่ระบุ'} ·{' '}
                            {formatThaiDate(s.createdAt)} {formatShortTime(s.createdAt)}
                          </p>
                          {s.ownerEmail && (
                            <p className="text-[11px] text-ink-muted">อีเมล: {s.ownerEmail}</p>
                          )}
                          {s.rejectReason && (
                            <p className="mt-1 text-xs font-semibold text-terra">
                              เหตุผลที่ปฏิเสธ: {s.rejectReason}
                            </p>
                          )}
                        </div>
                        <p className="tabular-nums text-2xl font-bold text-forest">
                          ฿{formatBaht(s.amount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                        {s.slipImageDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewSlip(s)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-line bg-paper px-3 text-xs font-bold text-ink"
                          >
                            <ImageIcon className="h-3.5 w-3.5" />
                            ดูรูปสลิป
                          </button>
                        )}
                        {s.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onApproveSubmission(s.id);
                                onNotify(`อนุมัติสลิปของร้าน "${s.shopName}" แล้ว`);
                              }}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-forest px-4 text-xs font-bold text-white"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              อนุมัติ (+{s.months === 12 ? 365 : 30} วัน)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId(s.id);
                                setRejectReason('ยอดเงินหรือเวลาโอนไม่ตรง กรุณาตรวจสอบอีกครั้ง');
                              }}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-terra/30 bg-terra-soft px-3 text-xs font-bold text-terra"
                            >
                              <XCircle className="h-4 w-4" />
                              ปฏิเสธ
                            </button>
                          </>
                        )}
                      </div>

                      {rejectingId === s.id && (
                        <div className="space-y-2 rounded-xl bg-paper p-3">
                          <input
                            type="text"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="ระบุเหตุผลที่ปฏิเสธให้ร้านค้าเห็น"
                            className="min-h-[40px] w-full rounded-lg border border-line bg-surface px-3 text-xs outline-none focus:border-terra"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onRejectSubmission(s.id, rejectReason.trim() || 'สลิปไม่ถูกต้อง');
                                setRejectingId(null);
                                onNotify('ปฏิเสธสลิปเรียบร้อยแล้ว');
                              }}
                              className="min-h-[36px] rounded-lg bg-terra px-3 text-xs font-bold text-white"
                            >
                              ยืนยันปฏิเสธ
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectingId(null)}
                              className="min-h-[36px] rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* 3. SHOPS DIRECTORY */}
          {section === 'shops' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-ink">ร้านค้าทั้งหมด ({shops.length})</h2>
                  <p className="text-xs text-ink-muted">รายชื่อร้านที่สร้างภายใต้บัญชีนี้</p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="search"
                    value={shopQuery}
                    onChange={(e) => setShopQuery(e.target.value)}
                    placeholder="ค้นหาชื่อร้าน..."
                    className="min-h-[40px] w-full rounded-xl border border-line bg-surface pr-3 pl-9 text-xs outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div className="card-craft overflow-hidden rounded-2xl">
                {filteredShops.length === 0 ? (
                  <p className="p-8 text-center text-xs text-ink-muted">ไม่พบร้านค้าที่ค้นหา</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-line bg-paper text-ink-muted">
                        <tr>
                          <th className="px-4 py-3 font-semibold">ชื่อร้าน</th>
                          <th className="px-4 py-3 font-semibold">ประเภท</th>
                          <th className="px-4 py-3 font-semibold">อัปเดตล่าสุด</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {filteredShops.map((s) => (
                          <tr key={s.shopId} className="hover:bg-paper/60">
                            <td className="px-4 py-3 font-bold text-ink">{s.shopName}</td>
                            <td className="px-4 py-3 text-ink-muted">
                              {SHOP_TYPE_PRESETS[s.shopType].shortLabel}
                            </td>
                            <td className="px-4 py-3 text-ink-muted">
                              {formatThaiDate(s.updatedAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. PLATFORM SETTINGS & PROMPTPAY QR */}
          {section === 'settings' && (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-ink">ตั้งค่าเว็บ &amp; พร้อมเพย์รับค่าแพ็กเกจ</h2>
                <p className="text-xs text-ink-muted">
                  บัญชีพร้อมเพย์นี้จะถูกนำไปสร้าง QR ให้ <strong>ร้านค้าสแกนจ่ายให้เจ้าของเว็บ</strong>{' '}
                  (แยกขาดจากพร้อมเพย์ของร้านค้าเอง!)
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px]">
                <section className="card-craft space-y-4 rounded-2xl p-5">
                  <h3 className="text-sm font-bold text-ink">ข้อมูลรับชำระของเจ้าของเว็บ</h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-ink-muted">
                        เบอร์พร้อมเพย์ / เลขบัตร 13 หลัก
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="เช่น 0812345678"
                        value={draft.promptPayId}
                        onChange={(e) => setDraft({ ...draft, promptPayId: e.target.value })}
                        className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-sm font-bold outline-none focus:border-forest"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-ink-muted">
                        ชื่อบัญชีรับเงิน
                      </span>
                      <input
                        type="text"
                        placeholder="เช่น นายสมชาย ใจดี"
                        value={draft.accountName}
                        onChange={(e) => setDraft({ ...draft, accountName: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-sm font-semibold outline-none focus:border-forest"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-ink-muted">
                        รายเดือน (฿)
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={draft.monthlyPrice}
                        onChange={(e) =>
                          setDraft({ ...draft, monthlyPrice: Number(e.target.value) || 0 })
                        }
                        className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-sm font-bold outline-none focus:border-forest"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-ink-muted">
                        รายปี (฿)
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={draft.yearlyPrice}
                        onChange={(e) =>
                          setDraft({ ...draft, yearlyPrice: Number(e.target.value) || 0 })
                        }
                        className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-sm font-bold outline-none focus:border-forest"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-ink-muted">
                        ทดลองฟรี (วัน)
                      </span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={draft.trialDays}
                        onChange={(e) =>
                          setDraft({ ...draft, trialDays: Number(e.target.value) || 0 })
                        }
                        className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-sm font-bold outline-none focus:border-forest"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
                        <Megaphone className="h-3.5 w-3.5" />
                        ข้อความประกาศหน้าเว็บ
                      </span>
                      <input
                        type="text"
                        placeholder="เช่น โปรปีใหม่ ลด 20%!"
                        value={draft.announcement}
                        onChange={(e) => setDraft({ ...draft, announcement: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-sm outline-none focus:border-forest"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-ink-muted">
                        LINE / เบอร์ติดต่อแอดมินเว็บ
                      </span>
                      <input
                        type="text"
                        placeholder="เช่น LINE: @myshopadmin"
                        value={draft.supportLine}
                        onChange={(e) => setDraft({ ...draft, supportLine: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-sm outline-none focus:border-forest"
                      />
                    </label>
                  </div>

                  <div className="space-y-2 border-t border-line pt-4">
                    <p className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                      <Sparkles className="h-4 w-4 text-gold" />
                      สวิตช์จิตวิทยาธุรกิจ (เพิ่มยอดใช้ซ้ำ &amp; อัปเกรด)
                    </p>
                    {(
                      [
                        {
                          key: 'showYearlySavingsBadge',
                          title: 'ป้าย “ประหยัด 2 เดือน” บนรายปี',
                          desc: 'เทียบราคาให้เห็นความคุ้มค่าชัดเจน ช่วยเพิ่มยอดสมัครรายปี',
                        },
                        {
                          key: 'showTrialUrgencyBanner',
                          title: 'แจ้งเตือนเมื่อทดลองใกล้หมดอายุ',
                          desc: 'เตือนอัตโนมัติเมื่อเหลือ ≤ 3 วัน เพื่อกันร้านค้าลืมต่ออายุ',
                        },
                        {
                          key: 'showSetupChecklist',
                          title: 'เช็กลิสต์ตั้งค่าร้านเริ่มต้น',
                          desc: 'พาร้านใหม่ทำครบ 3 ขั้นแรก (เพิ่มเมนู, ตั้งพร้อมเพย์, จดขาย)',
                        },
                      ] as const
                    ).map((item) => {
                      const on = draft.psychology[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => togglePsych(item.key)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-paper px-3 py-2.5 text-left"
                        >
                          <span className="min-w-0">
                            <span className="block text-xs font-bold text-ink">{item.title}</span>
                            <span className="block text-[11px] text-ink-muted">{item.desc}</span>
                          </span>
                          <span
                            className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
                              on ? 'justify-end bg-forest' : 'justify-start bg-line'
                            }`}
                          >
                            <span className="h-5 w-5 rounded-full bg-white shadow-xs" />
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {settingsError && (
                    <p role="alert" className="text-xs font-bold text-terra">
                      {settingsError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="min-h-[48px] w-full rounded-xl bg-ink text-sm font-bold text-white"
                  >
                    บันทึกการตั้งค่าแอดมินเว็บ
                  </button>
                </section>

                {/* Live PromptPay QR Preview */}
                <aside className="card-craft flex flex-col items-center justify-center rounded-2xl p-5 text-center">
                  <p className="text-xs font-bold text-forest">ตัวอย่าง QR ที่ร้านค้าจะสแกน</p>
                  {previewQr ? (
                    <>
                      <img
                        src={previewQr}
                        alt="Platform PromptPay QR Preview"
                        className="mt-3 h-48 w-48 rounded-xl border border-line bg-white p-2"
                      />
                      <p className="mt-2 text-sm font-bold text-ink">
                        {draft.accountName || 'ยังไม่ได้ใส่ชื่อบัญชี'}
                      </p>
                      <p className="tabular-nums text-xs text-ink-muted">
                        {formatPromptPayId(draft.promptPayId)}
                      </p>
                      <p className="mt-1 rounded-full bg-forest-soft px-3 py-0.5 text-[11px] font-bold text-forest">
                        ยอดล็อกอัตโนมัติ ฿{formatBaht(draft.monthlyPrice)}
                      </p>
                    </>
                  ) : (
                    <div className="mt-3 rounded-xl bg-paper p-6 text-xs text-ink-muted">
                      <Clock className="mx-auto mb-2 h-6 w-6 text-ink-muted" />
                      กรอกเบอร์พร้อมเพย์ 10 หลัก หรือเลข 13 หลักเพื่อสร้าง QR ทันที
                    </div>
                  )}
                </aside>
              </div>
            </form>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Slip Image Lightbox */}
      {previewSlip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setPreviewSlip(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-auto rounded-2xl bg-surface p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-bold text-ink">สลิปจากร้าน {previewSlip.shopName}</p>
              <button
                type="button"
                onClick={() => setPreviewSlip(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-paper text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewSlip.slipImageDataUrl && (
              <img
                src={previewSlip.slipImageDataUrl}
                alt="Slip preview"
                className="w-full rounded-xl border border-line"
              />
            )}
            <p className="mt-2 text-center text-xs text-ink-muted">
              ยอด ฿{formatBaht(previewSlip.amount)} · {previewSlip.planName}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
