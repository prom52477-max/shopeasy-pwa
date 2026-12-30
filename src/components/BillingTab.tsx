import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Image as ImageIcon,
  MessageCircle,
  Upload,
  XCircle,
} from 'lucide-react';
import type { PaymentRecord } from '../lib/types';
import type { PlatformConfig } from '../lib/platform';
import { buildPromptPayPayload, formatPromptPayId } from '../lib/promptpay';
import { copyTextSafe, formatBaht, formatThaiDate, getTrialDaysLeft } from '../lib/storage';
import { compressImageToDataUrl } from '../lib/shopPresets';

interface BillingTabProps {
  platformConfig: PlatformConfig;
  trialStartedAt: string;
  trialDays: number;
  paidUntil?: string;
  payments: PaymentRecord[];
  onSubmitPayment: (record: {
    planName: string;
    amount: number;
    months: number;
    transferRef: string;
    slipFileName?: string;
    slipImageDataUrl?: string;
  }) => void;
  onNotify: (msg: string) => void;
}

export function BillingTab({
  platformConfig,
  trialStartedAt,
  trialDays,
  paidUntil,
  payments,
  onSubmitPayment,
  onNotify,
}: BillingTabProps) {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('yearly');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [transferRef, setTransferRef] = useState('');
  const [slipFileName, setSlipFileName] = useState<string | undefined>(undefined);
  const [slipImageDataUrl, setSlipImageDataUrl] = useState<string | undefined>(undefined);
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [error, setError] = useState('');

  const amount =
    selectedPlan === 'monthly' ? platformConfig.monthlyPrice : platformConfig.yearlyPrice;
  const planName = selectedPlan === 'monthly' ? 'รายเดือน (30 วัน)' : 'รายปี (365 วัน)';
  const months = selectedPlan === 'monthly' ? 1 : 12;
  const trialLeft = getTrialDaysLeft(trialStartedAt, trialDays);
  const isPaidActive = Boolean(paidUntil && new Date(paidUntil).getTime() > Date.now());
  const yearlySavings = Math.max(0, platformConfig.monthlyPrice * 12 - platformConfig.yearlyPrice);
  const avgMonthlyOnYearly = Math.round(platformConfig.yearlyPrice / 12);

  // Strictly uses PLATFORM's PromptPay receiver (NOT the shop owner's PromptPay!)
  const payload = buildPromptPayPayload(platformConfig.promptPayId, amount);

  useEffect(() => {
    let cancelled = false;
    if (!payload) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [payload]);

  const handleCopy = async () => {
    const ok = await copyTextSafe(platformConfig.promptPayId.replace(/\D/g, ''));
    if (ok) {
      setCopied(true);
      onNotify('คัดลอกเบอร์พร้อมเพย์แล้ว');
      setTimeout(() => setCopied(false), 2000);
    } else {
      onNotify('คัดลอกไม่สำเร็จ กรุณาจดตัวเลขด้วยตนเอง');
    }
  };

  const handleSaveQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `promptpay-plan-${amount}baht.png`;
    link.click();
    onNotify('บันทึกรูป QR แล้ว');
  };

  const handleSlipChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพสลิปเท่านั้น');
      return;
    }
    setUploadingSlip(true);
    try {
      const compressed = await compressImageToDataUrl(file, 640);
      setSlipImageDataUrl(compressed);
      setSlipFileName(file.name);
      setError('');
    } catch {
      setError('อ่านรูปสลิปไม่สำเร็จ กรุณาลองรูปอื่น');
    } finally {
      setUploadingSlip(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payload) {
      setError('แอดมินเว็บยังไม่ได้ตั้งค่าเบอร์พร้อมเพย์รับชำระ กรุณาติดต่อแอดมิน');
      return;
    }
    if (!slipImageDataUrl && !transferRef.trim()) {
      setError('กรุณาแนบรูปสลิปการโอนเงิน หรือกรอกเวลาโอน/เลขอ้างอิง');
      return;
    }
    onSubmitPayment({
      planName,
      amount,
      months,
      transferRef: transferRef.trim(),
      slipFileName,
      slipImageDataUrl,
    });
    setTransferRef('');
    setSlipFileName(undefined);
    setSlipImageDataUrl(undefined);
    setError('');
    onNotify('ส่งสลิปให้แอดมินเว็บตรวจสอบแล้ว (รอตรวจสอบ)');
  };

  return (
    <div className="space-y-4">
      {/* Status Banner */}
      <section className="card-craft rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-ink-muted">สถานะแพ็กเกจร้านของคุณ</p>
            <p className="mt-0.5 text-lg font-bold text-ink">
              {isPaidActive && paidUntil
                ? `แพ็กเกจ Pro ใช้งานได้ถึง ${formatThaiDate(paidUntil)}`
                : trialLeft > 0
                  ? `ทดลองใช้ฟรีเหลือ ${trialLeft} วัน`
                  : 'ครบช่วงทดลองใช้แล้ว'}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
              isPaidActive
                ? 'bg-forest text-white'
                : trialLeft > 0
                  ? 'bg-forest-soft text-forest'
                  : 'bg-amber-soft text-amber-deep'
            }`}
          >
            {isPaidActive ? 'Pro ใช้งานอยู่' : trialLeft > 0 ? 'ทดลองใช้' : 'รอต่ออายุ'}
          </span>
        </div>
        {!isPaidActive &&
          platformConfig.psychology.showTrialUrgencyBanner &&
          trialLeft <= 3 && (
            <p className="mt-2.5 rounded-xl bg-amber-soft px-3 py-2 text-xs font-semibold text-amber-deep">
              {trialLeft > 0
                ? `เหลืออีกเพียง ${trialLeft} วัน — ต่ออายุล่วงหน้าได้ทันที วันใช้งานไม่หายครับ`
                : 'ต่ออายุวันนี้เพื่อเปิดใช้งานจดรายรับ-รายจ่ายและลูกหนี้ไม่จำกัดครับ'}
            </p>
          )}
      </section>

      {/* Step 1: Plan Picker */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-ink-muted">1. เลือกแพ็กเกจที่ต้องการ</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={selectedPlan === 'monthly'}
            onClick={() => setSelectedPlan('monthly')}
            className={`rounded-2xl border p-4 text-left transition ${
              selectedPlan === 'monthly'
                ? 'border-forest bg-forest-soft'
                : 'border-line bg-surface'
            }`}
          >
            <p className="text-xs font-semibold text-ink-muted">รายเดือน</p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-ink">
              ฿{formatBaht(platformConfig.monthlyPrice)}
            </p>
            <p className="text-xs text-ink-muted">ใช้งาน 30 วัน</p>
          </button>

          <button
            type="button"
            aria-pressed={selectedPlan === 'yearly'}
            onClick={() => setSelectedPlan('yearly')}
            className={`relative rounded-2xl border p-4 text-left transition ${
              selectedPlan === 'yearly'
                ? 'border-forest bg-forest-soft'
                : 'border-line bg-surface'
            }`}
          >
            {platformConfig.psychology.showYearlySavingsBadge && yearlySavings > 0 && (
              <span className="absolute -top-2.5 right-3 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                ประหยัด ฿{formatBaht(yearlySavings)}
              </span>
            )}
            <p className="text-xs font-semibold text-forest">รายปี (คุ้มสุด)</p>
            <p className="tabular-nums mt-1 text-2xl font-bold text-ink">
              ฿{formatBaht(platformConfig.yearlyPrice)}
            </p>
            <p className="text-xs text-ink-muted">เฉลี่ย ฿{formatBaht(avgMonthlyOnYearly)}/เดือน</p>
          </button>
        </div>
      </div>

      {/* Step 2: Real Platform EMVCo PromptPay QR */}
      <section className="card-craft rounded-2xl p-5">
        <div className="mb-3 text-center">
          <p className="text-xs font-bold text-forest">2. สแกนพร้อมเพย์จ่ายค่าแพ็กเกจให้เว็บ</p>
          <h2 className="mt-1 text-xl font-bold text-ink">ยอดชำระ ฿{formatBaht(amount)}</h2>
        </div>

        {!payload ? (
          <div className="rounded-2xl border border-amber-deep/25 bg-amber-soft p-4 text-center">
            <AlertCircle className="mx-auto mb-2 h-8 w-8 text-amber-deep" />
            <p className="text-sm font-bold text-ink">แอดมินเว็บยังไม่ได้ตั้งค่าเบอร์พร้อมเพย์</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              เจ้าของเว็บสามารถเข้าไปตั้งค่าเบอร์พร้อมเพย์ได้ที่หน้า{' '}
              <strong>แอดมินของเว็บ → ตั้งค่าเว็บ &amp; QR</strong>
            </p>
            {platformConfig.supportLine && (
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-ink">
                <MessageCircle className="h-3.5 w-3.5 text-forest" />
                {platformConfig.supportLine}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex w-fit flex-col items-center rounded-2xl border border-line bg-white p-3">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR พร้อมเพย์ ${amount} บาท`} className="h-52 w-52" />
              ) : (
                <div className="flex h-52 w-52 items-center justify-center text-sm text-ink-muted">
                  กำลังสร้าง QR...
                </div>
              )}
              <p className="mt-2 text-sm font-bold text-ink">
                {platformConfig.accountName || 'บัญชีผู้ให้บริการเว็บ'}
              </p>
              <p className="tabular-nums text-xs text-ink-muted">
                พร้อมเพย์: {formatPromptPayId(platformConfig.promptPayId)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-line bg-paper text-xs font-bold text-ink"
              >
                {copied ? <Check className="h-4 w-4 text-forest" /> : <Copy className="h-4 w-4" />}
                {copied ? 'คัดลอกแล้ว' : 'คัดลอกเบอร์'}
              </button>
              <button
                type="button"
                onClick={handleSaveQr}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-line bg-paper text-xs font-bold text-ink"
              >
                <Download className="h-4 w-4" />
                บันทึกรูป QR
              </button>
            </div>

            {/* Step 3: Upload Slip Image */}
            <form onSubmit={handleSubmit} className="space-y-3 border-t border-line pt-4" noValidate>
              <h3 className="text-xs font-bold text-ink-muted">3. แนบสลิปโอนเงินเพื่อยืนยัน</h3>

              <label className="flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-forest/50 bg-forest-soft px-4 text-sm font-bold text-forest">
                <Upload className="h-4 w-4" />
                <span className="truncate">
                  {uploadingSlip
                    ? 'กำลังย่อรูปสลิป...'
                    : slipFileName
                      ? `แนบแล้ว: ${slipFileName}`
                      : 'กดเลือกรูปสลิปโอนเงิน'}
                </span>
                <input type="file" accept="image/*" onChange={handleSlipChange} className="hidden" />
              </label>

              {slipImageDataUrl && (
                <div className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-2.5">
                  <img
                    src={slipImageDataUrl}
                    alt="ตัวอย่างสลิป"
                    className="h-16 w-16 shrink-0 rounded-xl border border-line object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="inline-flex items-center gap-1 text-xs font-bold text-forest">
                      <ImageIcon className="h-3.5 w-3.5" />
                      พร้อมส่งตรวจแล้ว
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">{slipFileName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSlipImageDataUrl(undefined);
                      setSlipFileName(undefined);
                    }}
                    className="text-xs font-bold text-terra"
                  >
                    ลบ
                  </button>
                </div>
              )}

              <input
                type="text"
                placeholder="เวลาโอน / เลขอ้างอิง (ถ้ามี เช่น 14:25)"
                value={transferRef}
                onChange={(e) => setTransferRef(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-line bg-paper px-3.5 text-sm text-ink outline-none focus:border-forest"
              />

              {error && (
                <p role="alert" className="text-xs font-bold text-terra">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={uploadingSlip}
                className="min-h-[50px] w-full rounded-2xl bg-forest text-sm font-bold text-white shadow-xs disabled:opacity-60"
              >
                ส่งสลิปแจ้งโอนเงิน ฿{formatBaht(amount)}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Submission History */}
      {payments.length > 0 && (
        <section className="card-craft space-y-2.5 rounded-2xl p-4">
          <h3 className="text-sm font-bold text-ink">ประวัติการแจ้งโอนของคุณ</h3>
          <ul className="divide-y divide-line">
            {payments.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-2 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-ink">
                    {p.planName} · ฿{formatBaht(p.amount)}
                  </p>
                  <p className="text-ink-muted">
                    {formatThaiDate(p.createdAt)} {p.transferRef ? `· ${p.transferRef}` : ''}
                  </p>
                  {p.rejectReason && (
                    <p className="mt-0.5 font-semibold text-terra">เหตุผล: {p.rejectReason}</p>
                  )}
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    p.status === 'verified'
                      ? 'bg-forest-soft text-forest'
                      : p.status === 'rejected'
                        ? 'bg-terra-soft text-terra'
                        : 'bg-amber-soft text-amber-deep'
                  }`}
                >
                  {p.status === 'verified' ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : p.status === 'rejected' ? (
                    <XCircle className="h-3 w-3" />
                  ) : (
                    <Clock className="h-3 w-3" />
                  )}
                  {p.status === 'verified'
                    ? 'อนุมัติแล้ว'
                    : p.status === 'rejected'
                      ? 'ปฏิเสธ'
                      : 'รอตรวจสอบ'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
