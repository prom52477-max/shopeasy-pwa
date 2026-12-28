import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Settings,
  Upload,
} from 'lucide-react';
import type { BillingConfig, PaymentRecord, ShopConfig } from '../lib/types';
import { buildPromptPayPayload, formatPromptPayId } from '../lib/promptpay';
import { copyTextSafe, formatBaht, formatThaiDate, getTrialDaysLeft } from '../lib/storage';

interface BillingTabProps {
  shopPromptPay: ShopConfig;
  billing: BillingConfig;
  trialStartedAt: string;
  trialDays: number;
  payments: PaymentRecord[];
  onSubmitPayment: (record: {
    planName: string;
    amount: number;
    months: number;
    transferRef: string;
    slipFileName?: string;
  }) => void;
  onNotify: (msg: string) => void;
  onGoToSettings: () => void;
}

export function BillingTab({
  shopPromptPay,
  billing,
  trialStartedAt,
  trialDays,
  payments,
  onSubmitPayment,
  onNotify,
  onGoToSettings,
}: BillingTabProps) {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [transferRef, setTransferRef] = useState('');
  const [slipFileName, setSlipFileName] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  const amount = selectedPlan === 'monthly' ? billing.monthlyPrice : billing.yearlyPrice;
  const planName = selectedPlan === 'monthly' ? 'รายเดือน (30 วัน)' : 'รายปี (365 วัน)';
  const months = selectedPlan === 'monthly' ? 1 : 12;
  const trialLeft = getTrialDaysLeft(trialStartedAt, trialDays);
  const payload = buildPromptPayPayload(shopPromptPay.promptPayId, amount);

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
      color: { dark: '#113C2E', light: '#FFFFFF' },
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
    const ok = await copyTextSafe(shopPromptPay.promptPayId.replace(/\D/g, ''));
    if (ok) {
      setCopied(true);
      onNotify('คัดลอกเบอร์พร้อมเพย์แล้ว');
      setTimeout(() => setCopied(false), 2000);
    } else {
      onNotify('คัดลอกไม่สำเร็จ กรุณาจดหรือเลือกตัวเลขด้วยตนเอง');
    }
  };

  const handleSaveQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `promptpay-${amount}baht.png`;
    link.click();
    onNotify('บันทึกรูป QR แล้ว');
  };

  const handleSlipChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // Allow re-selecting the same file after an error
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพสลิปเท่านั้น');
      return;
    }
    setError('');
    setSlipFileName(file.name);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payload) {
      setError('ยังไม่ได้ตั้งค่าเบอร์พร้อมเพย์สำหรับรับชำระ');
      return;
    }
    if (!slipFileName && !transferRef.trim()) {
      setError('กรุณาเลือกรูปสลิป หรือกรอกเวลาโอน/เลขอ้างอิง');
      return;
    }
    onSubmitPayment({
      planName,
      amount,
      months,
      transferRef: transferRef.trim(),
      slipFileName,
    });
    setTransferRef('');
    setSlipFileName(undefined);
    setError('');
    onNotify('บันทึกแจ้งโอนแล้ว (สถานะ: รอตรวจสอบ)');
  };

  return (
    <div className="space-y-4">
      {/* Status Banner */}
      <section className="rounded-3xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-ink-muted">สถานะการใช้งาน</p>
            <p className="mt-0.5 text-lg font-bold text-ink">
              {trialLeft > 0 ? `ทดลองใช้ฟรีเหลือ ${trialLeft} วัน` : 'ครบช่วงทดลองใช้แล้ว'}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              trialLeft > 0 ? 'bg-forest-soft text-forest' : 'bg-amber-soft text-amber-deep'
            }`}
          >
            {trialLeft > 0 ? 'ใช้งานได้ปกติ' : 'รอต่ออายุ'}
          </span>
        </div>
      </section>

      {/* Plan Picker */}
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
            ฿{formatBaht(billing.monthlyPrice)}
          </p>
          <p className="text-xs text-ink-muted">30 วัน</p>
        </button>

        <button
          type="button"
          aria-pressed={selectedPlan === 'yearly'}
          onClick={() => setSelectedPlan('yearly')}
          className={`rounded-2xl border p-4 text-left transition ${
            selectedPlan === 'yearly'
              ? 'border-forest bg-forest-soft'
              : 'border-line bg-surface'
          }`}
        >
          <p className="text-xs font-semibold text-forest">รายปี (คุ้มกว่า)</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-ink">
            ฿{formatBaht(billing.yearlyPrice)}
          </p>
          <p className="text-xs text-ink-muted">365 วัน</p>
        </button>
      </div>

      {/* Real EMVCo PromptPay QR Card */}
      <section className="rounded-3xl border border-line bg-surface p-5">
        <div className="mb-3 text-center">
          <p className="text-xs font-bold tracking-wider text-forest uppercase">
            PromptPay QR มาตรฐานจริง
          </p>
          <h2 className="mt-1 text-lg font-bold text-ink">ยอดชำระ ฿{formatBaht(amount)}</h2>
        </div>

        {!payload ? (
          <div className="rounded-2xl border border-amber-deep/25 bg-amber-soft p-4 text-center">
            <AlertCircle className="mx-auto mb-2 h-8 w-8 text-amber-deep" />
            <p className="text-sm font-bold text-ink">ยังไม่ได้ตั้งค่าเบอร์พร้อมเพย์จริง</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              ระบบนี้ไม่สร้าง QR ปลอม กรุณาตั้งค่าเบอร์พร้อมเพย์ (10 หลัก) หรือเลข 13 หลักและชื่อบัญชีก่อน
            </p>
            <button
              type="button"
              onClick={onGoToSettings}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-white"
            >
              <Settings className="h-4 w-4" />
              ไปหน้าตั้งค่า
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex w-fit flex-col items-center rounded-2xl border border-line bg-white p-3">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR พร้อมเพย์ ${amount} บาท`} className="h-56 w-56" />
              ) : (
                <div className="flex h-56 w-56 items-center justify-center text-sm text-ink-muted">
                  กำลังสร้าง QR...
                </div>
              )}
              <p className="mt-2 text-sm font-bold text-ink">
                {shopPromptPay.accountName || 'กรุณาใส่ชื่อบัญชีในหน้าตั้งค่า'}
              </p>
              <p className="tabular-nums text-xs text-ink-muted">
                พร้อมเพย์: {formatPromptPayId(shopPromptPay.promptPayId)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-line bg-paper text-sm font-semibold text-ink"
              >
                {copied ? <Check className="h-4 w-4 text-forest" /> : <Copy className="h-4 w-4" />}
                {copied ? 'คัดลอกแล้ว' : 'คัดลอกเบอร์'}
              </button>
              <button
                type="button"
                onClick={handleSaveQr}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-line bg-paper text-sm font-semibold text-ink"
              >
                <Download className="h-4 w-4" />
                บันทึกรูป QR
              </button>
            </div>

            {/* Slip submission */}
            <form onSubmit={handleSubmit} className="space-y-3 border-t border-line pt-4" noValidate>
              <h3 className="text-sm font-bold text-ink">แจ้งโอนเงิน / แนบชื่อสลิป</h3>
              <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-forest/40 bg-forest-soft/60 px-4 text-sm font-semibold text-forest">
                <Upload className="h-4 w-4" />
                <span className="truncate">{slipFileName || 'เลือกรูปสลิปเพื่ออ้างอิง'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSlipChange}
                  className="sr-only"
                />
              </label>

              <input
                type="text"
                placeholder="หรือกรอกเวลาโอน / เลขที่อ้างอิง (เช่น 14:32)"
                value={transferRef}
                onChange={(e) => {
                  setTransferRef(e.target.value);
                  if (error) setError('');
                }}
                className="min-h-[46px] w-full rounded-2xl border border-line bg-paper px-4 text-sm text-ink outline-none focus:border-forest"
              />

              {error && <p role="alert" className="text-sm font-medium text-terra">{error}</p>}

              <button
                type="submit"
                className="min-h-[50px] w-full rounded-2xl bg-forest text-base font-bold text-white active:scale-[0.99]"
              >
                บันทึกแจ้งโอน
              </button>
              <p className="text-xs leading-relaxed text-ink-muted">
                รายการที่ส่งจะขึ้นสถานะ <strong>รอตรวจสอบ</strong> จนกว่าผู้ดูแลจะยืนยันยอดเงินจริง
                (ระบบไม่เก็บรูปสลิปขนาดใหญ่ไว้ในเครื่อง เพื่อป้องกันพื้นที่เต็ม)
              </p>
            </form>
          </div>
        )}
      </section>

      {/* Payment History */}
      {payments.length > 0 && (
        <section className="rounded-3xl border border-line bg-surface p-4">
          <h3 className="mb-3 text-base font-bold text-ink">ประวัติการแจ้งโอน</h3>
          <ul className="divide-y divide-line">
            {payments.map((p) => {
              const verified = p.status === 'verified';
              return (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {p.planName} — ฿{formatBaht(p.amount)}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {formatThaiDate(p.createdAt)}
                      {p.transferRef ? ` · อ้างอิง ${p.transferRef}` : ''}
                      {p.slipFileName ? ` · ${p.slipFileName}` : ''}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      verified ? 'bg-forest-soft text-forest' : 'bg-amber-soft text-amber-deep'
                    }`}
                  >
                    {verified ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    {verified ? 'ยืนยันแล้ว' : 'รอตรวจสอบ'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
