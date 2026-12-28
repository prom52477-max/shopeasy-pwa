import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Banknote,
  Check,
  Copy,
  Lock,
  Pencil,
  Plus,
  QrCode,
  Search,
  SmartphoneNfc,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { CreditEntry, PaymentMethod, ShopConfig } from '../lib/types';
import { TRIAL_LIMITS } from '../lib/plan';
import { buildPromptPayPayload, formatPromptPayId } from '../lib/promptpay';
import { copyTextSafe, formatBaht, formatThaiDate } from '../lib/storage';

interface CreditTabProps {
  shopName: string;
  isPro: boolean;
  shopPromptPay: ShopConfig;
  credits: CreditEntry[];
  onAdd: (entry: { customerName: string; phone: string; amount: number; note: string }) => void;
  onUpdate: (
    id: string,
    patch: { customerName: string; phone: string; amount: number; note: string }
  ) => void;
  onRecordPayment: (id: string, payAmount: number, method: PaymentMethod) => void;
  onMarkUnpaid: (id: string) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string) => void;
  onGoToSettings: () => void;
  onGoToBilling: () => void;
}

export function CreditTab({
  shopName,
  isPro,
  shopPromptPay,
  credits,
  onAdd,
  onUpdate,
  onRecordPayment,
  onMarkUnpaid,
  onDelete,
  onNotify,
  onGoToSettings,
  onGoToBilling,
}: CreditTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ name?: string; amount?: string }>({});

  const [payTarget, setPayTarget] = useState<CreditEntry | null>(null);
  const [payInput, setPayInput] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payError, setPayError] = useState('');

  const [qrTarget, setQrTarget] = useState<CreditEntry | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'unpaid' | 'paid'>('unpaid');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (qrTarget) setQrTarget(null);
      else if (payTarget) setPayTarget(null);
      else if (formOpen) setFormOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [qrTarget, payTarget, formOpen]);

  useEffect(() => {
    let cancelled = false;
    if (!qrTarget) {
      setQrUrl(null);
      return;
    }
    const remaining = Math.max(0, qrTarget.amount - qrTarget.paidAmount);
    const payload = buildPromptPayPayload(shopPromptPay.promptPayId, remaining);
    if (!payload) {
      setQrUrl(null);
      return;
    }
    QRCode.toDataURL(payload, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#113C2E', light: '#FFFFFF' },
    })
      .then((u) => {
        if (!cancelled) setQrUrl(u);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [qrTarget, shopPromptPay.promptPayId]);

  const totals = useMemo(() => {
    let unpaidTotal = 0;
    let unpaidCount = 0;
    for (const c of credits) {
      if (c.status === 'unpaid') {
        unpaidTotal += Math.max(0, c.amount - c.paidAmount);
        unpaidCount += 1;
      }
    }
    return { unpaidTotal, unpaidCount };
  }, [credits]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return credits.filter((c) => {
      if (c.status !== filter) return false;
      if (!q) return true;
      return (
        c.customerName.toLowerCase().includes(q) ||
        c.note.toLowerCase().includes(q) ||
        c.phone.includes(q)
      );
    });
  }, [credits, filter, query]);

  const trialCreditFull = !isPro && credits.length >= TRIAL_LIMITS.maxCreditEntries;

  const openNew = () => {
    if (trialCreditFull) {
      onNotify(`โหมดทดลองใช้จดเงินเชื่อได้สูงสุด ${TRIAL_LIMITS.maxCreditEntries} รายการ อัปเกรดเป็น Pro เพื่อจดไม่จำกัด`);
      onGoToBilling();
      return;
    }
    setEditingId(null);
    setCustomerName('');
    setPhone('');
    setAmountInput('');
    setNote('');
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (c: CreditEntry) => {
    setEditingId(c.id);
    setCustomerName(c.customerName);
    setPhone(c.phone);
    setAmountInput(String(c.amount));
    setNote(c.note);
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; amount?: string } = {};
    if (!customerName.trim()) {
      nextErrors.name = 'กรุณาใส่ชื่อลูกค้า';
    }
    const numeric = Number(amountInput.replace(/,/g, '').trim());
    if (!amountInput.trim() || !Number.isFinite(numeric) || numeric <= 0) {
      nextErrors.amount = 'กรุณาใส่ยอดค้างจ่ายมากกว่า 0 บาท';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      customerName: customerName.trim(),
      phone: phone.trim(),
      amount: numeric,
      note: note.trim(),
    };

    if (editingId) {
      onUpdate(editingId, payload);
      onNotify('แก้ไขข้อมูลเงินเชื่อแล้ว');
    } else {
      onAdd(payload);
    }

    setCustomerName('');
    setPhone('');
    setAmountInput('');
    setNote('');
    setErrors({});
    setFormOpen(false);
  };

  const openPay = (c: CreditEntry) => {
    const remaining = Math.max(0, c.amount - c.paidAmount);
    setPayTarget(c);
    setPayInput(String(remaining));
    setPayMethod('cash');
    setPayError('');
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const remaining = Math.max(0, payTarget.amount - payTarget.paidAmount);
    const val = Number(payInput.replace(/,/g, '').trim());
    if (!payInput.trim() || !Number.isFinite(val) || val <= 0) {
      setPayError('กรุณาใส่จำนวนเงินที่รับมากกว่า 0 บาท');
      return;
    }
    if (val > remaining) {
      setPayError(`ใส่เกินยอดค้าง (เหลือ ฿${formatBaht(remaining)})`);
      return;
    }
    onRecordPayment(payTarget.id, val, payMethod);
    setPayTarget(null);
  };

  const handleCopyReminder = async (c: CreditEntry) => {
    const remaining = Math.max(0, c.amount - c.paidAmount);
    const lines = [
      `สวัสดีครับ/ค่ะ จากร้าน ${shopName}`,
      `ขอแจ้งยอดค้างชำระของคุณ${c.customerName}`,
      c.note ? `รายการ: ${c.note}` : '',
      `ยอดคงเหลือ: ฿${formatBaht(remaining)}`,
      shopPromptPay.promptPayId
        ? `โอนผ่านพร้อมเพย์: ${formatPromptPayId(shopPromptPay.promptPayId)}${shopPromptPay.accountName ? ` (${shopPromptPay.accountName})` : ''}`
        : '',
      `โอนแล้วแจ้งได้เลยนะครับ/ค่ะ ขอบคุณมากครับ/ค่ะ`,
    ].filter(Boolean);
    const ok = await copyTextSafe(lines.join('\n'));
    onNotify(ok ? 'คัดลอกข้อความแจ้งยอดแล้ว ส่งใน LINE ได้เลย' : 'คัดลอกไม่สำเร็จ กรุณาลองอีกครั้ง');
  };

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-terra/20 bg-terra-soft p-5">
        <p className="text-sm font-medium text-terra">
          ยอดลูกค้าค้างจ่ายคงเหลือ ({totals.unpaidCount} รายการ)
        </p>
        <p className="tabular-nums mt-1 text-4xl font-bold text-ink">
          ฿{formatBaht(totals.unpaidTotal)}
        </p>
        <button
          type="button"
          onClick={openNew}
          className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-terra px-4 text-base font-bold text-white active:scale-[0.99]"
        >
          <Plus className="h-5 w-5" />
          จดคนติดหนี้
        </button>
      </section>

      {!isPro && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-deep/25 bg-amber-soft px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-amber-deep">
            ทดลองใช้: เงินเชื่อ {credits.length}/{TRIAL_LIMITS.maxCreditEntries} รายการ
          </span>
          <button
            type="button"
            onClick={onGoToBilling}
            className="min-h-[34px] shrink-0 rounded-xl bg-amber-deep px-3 font-bold text-white"
          >
            ปลดล็อก Pro
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาชื่อลูกค้า..."
            className="min-h-[46px] w-full rounded-2xl border border-line bg-surface pr-3 pl-10 text-sm text-ink outline-none focus:border-forest"
          />
        </div>
        <div className="grid grid-cols-2 rounded-2xl border border-line bg-surface p-1 text-xs font-semibold sm:w-44">
          <button
            type="button"
            aria-pressed={filter === 'unpaid'}
            onClick={() => setFilter('unpaid')}
            className={`min-h-[40px] rounded-xl px-3 ${
              filter === 'unpaid' ? 'bg-ink text-white' : 'text-ink-muted'
            }`}
          >
            ค้างจ่าย
          </button>
          <button
            type="button"
            aria-pressed={filter === 'paid'}
            onClick={() => setFilter('paid')}
            className={`min-h-[40px] rounded-xl px-3 ${
              filter === 'paid' ? 'bg-forest text-white' : 'text-ink-muted'
            }`}
          >
            จ่ายแล้ว
          </button>
        </div>
      </div>

      <section className="rounded-3xl border border-line bg-surface p-4">
        {visible.length === 0 ? (
          <div className="rounded-2xl bg-paper px-4 py-8 text-center">
            <p className="text-sm font-semibold text-ink">
              {filter === 'unpaid' ? 'ไม่มีลูกค้าค้างจ่าย' : 'ยังไม่มีรายการที่จ่ายแล้ว'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              เมื่อลูกค้าเซ็นชื่อติดหนี้ไว้ กด “จดคนติดหนี้” เพื่อกันลืม
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {visible.map((c) => {
              const remaining = Math.max(0, c.amount - c.paidAmount);
              return (
                <li key={c.id} className="py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold text-ink">{c.customerName}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {c.note ? `${c.note} · ` : ''}
                        {formatThaiDate(c.createdAt)}
                        {c.phone ? ` · ${c.phone}` : ''}
                      </p>
                      {c.paidAmount > 0 && c.status === 'unpaid' && (
                        <p className="mt-1 text-xs font-semibold text-forest">
                          จ่ายมาแล้ว ฿{formatBaht(c.paidAmount)} จาก ฿{formatBaht(c.amount)}
                        </p>
                      )}
                    </div>
                    <p className="tabular-nums text-lg font-bold text-ink">
                      ฿{formatBaht(c.status === 'unpaid' ? remaining : c.amount)}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {c.status === 'unpaid' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openPay(c)}
                          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest px-3 text-sm font-semibold text-white active:scale-[0.99]"
                        >
                          <Check className="h-4 w-4" />
                          รับชำระ
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isPro) {
                              onNotify('สร้าง QR ให้ลูกค้าสแกนจ่ายหนี้เป็นฟีเจอร์ Pro');
                              onGoToBilling();
                              return;
                            }
                            setQrTarget(c);
                          }}
                          aria-label={isPro ? `แสดง QR พร้อมเพย์ให้ ${c.customerName}` : 'QR พร้อมเพย์ทวงหนี้ (Pro)'}
                          className={`flex h-[44px] w-[44px] items-center justify-center rounded-xl border ${
                            isPro
                              ? 'border-line bg-paper text-forest'
                              : 'border-amber-deep/25 bg-amber-soft text-amber-deep'
                          }`}
                        >
                          {isPro ? <QrCode className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isPro) {
                              onNotify('คัดลอกข้อความทวงหนี้ส่ง LINE เป็นฟีเจอร์ Pro');
                              onGoToBilling();
                              return;
                            }
                            handleCopyReminder(c);
                          }}
                          aria-label={isPro ? `คัดลอกข้อความแจ้งยอด ${c.customerName}` : 'คัดลอกข้อความทวงหนี้ (Pro)'}
                          className={`flex h-[44px] w-[44px] items-center justify-center rounded-xl border ${
                            isPro
                              ? 'border-line bg-paper text-ink'
                              : 'border-amber-deep/25 bg-amber-soft text-amber-deep'
                          }`}
                        >
                          {isPro ? <Copy className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onMarkUnpaid(c.id)}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface-muted px-3 text-sm font-semibold text-ink"
                      >
                        <Undo2 className="h-4 w-4" />
                        ย้ายกลับค้างจ่าย
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      aria-label={`แก้ไขหนี้ของ ${c.customerName}`}
                      className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-line text-ink-muted hover:text-ink"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(c.id)}
                      aria-label={`ลบหนี้ของ ${c.customerName}`}
                      className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-line text-ink-muted hover:text-terra"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Add / Edit Credit Sheet */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="credit-form-title"
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:rounded-3xl"
            noValidate
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 id="credit-form-title" className="text-lg font-bold text-ink">
                {editingId ? 'แก้ไขข้อมูลเงินเชื่อ' : 'จดลูกค้าค้างจ่าย'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="ปิดหน้าต่าง"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label htmlFor="credit-name" className="mb-1 block text-sm font-semibold text-ink">
                  ชื่อลูกค้า *
                </label>
                <input
                  id="credit-name"
                  type="text"
                  placeholder="เช่น พี่สมชาย โต๊ะ 3"
                  value={customerName}
                  aria-invalid={Boolean(errors.name)}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  autoFocus
                  className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-base text-ink outline-none focus:border-forest"
                />
                {errors.name && <p role="alert" className="mt-1 text-sm text-terra">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="credit-amount" className="mb-1 block text-sm font-semibold text-ink">
                  ยอดรวมที่ค้างจ่าย (บาท) *
                </label>
                <input
                  id="credit-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  placeholder="เช่น 250"
                  value={amountInput}
                  aria-invalid={Boolean(errors.amount)}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                  }}
                  className="tabular-nums min-h-[52px] w-full rounded-2xl border border-line bg-paper px-4 text-xl font-bold text-ink outline-none focus:border-forest"
                />
                {errors.amount && (
                  <p role="alert" className="mt-1 text-sm text-terra">{errors.amount}</p>
                )}
              </div>

              <div>
                <label htmlFor="credit-phone" className="mb-1 block text-sm font-semibold text-ink">
                  เบอร์โทร (ไม่บังคับ)
                </label>
                <input
                  id="credit-phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="08x-xxx-xxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-base text-ink outline-none focus:border-forest"
                />
              </div>

              <div>
                <label htmlFor="credit-note" className="mb-1 block text-sm font-semibold text-ink">
                  รายการของที่เซ็นไว้ (ไม่บังคับ)
                </label>
                <input
                  id="credit-note"
                  type="text"
                  placeholder="เช่น น้ำแข็ง 2 ถุง + โค้ก 1 ขวด"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-base text-ink outline-none focus:border-forest"
                />
              </div>

              <button
                type="submit"
                className="min-h-[52px] w-full rounded-2xl bg-terra text-base font-bold text-white active:scale-[0.99]"
              >
                {editingId ? 'บันทึกการแก้ไข' : 'บันทึกเงินเชื่อ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Partial or Full Payment Sheet */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          onClick={() => setPayTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-sheet-title"
            onSubmit={handlePaySubmit}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:rounded-3xl"
            noValidate
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 id="pay-sheet-title" className="text-lg font-bold text-ink">
                รับชำระจาก {payTarget.customerName}
              </h3>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                aria-label="ปิดหน้าต่าง"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-ink-muted">
              ยอดค้างคงเหลือ:{' '}
              <strong className="tabular-nums text-ink">
                ฿{formatBaht(Math.max(0, payTarget.amount - payTarget.paidAmount))}
              </strong>{' '}
              (จ่ายบางส่วนได้ ระบบจะลงเป็นรายรับให้อัตโนมัติ)
            </p>

            <div className="space-y-4">
              <div>
                <label htmlFor="pay-amount" className="mb-1 block text-sm font-semibold text-ink">
                  จำนวนเงินที่ลูกค้าจ่าย (บาท)
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={payInput}
                  aria-invalid={Boolean(payError)}
                  onChange={(e) => {
                    setPayInput(e.target.value);
                    if (payError) setPayError('');
                  }}
                  autoFocus
                  className="tabular-nums min-h-[54px] w-full rounded-2xl border border-line bg-paper px-4 text-2xl font-bold text-ink outline-none focus:border-forest"
                />
                {payError && <p role="alert" className="mt-1 text-sm text-terra">{payError}</p>}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={payMethod === 'cash'}
                  onClick={() => setPayMethod('cash')}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border text-sm font-semibold ${
                    payMethod === 'cash'
                      ? 'border-ink bg-ink text-white'
                      : 'border-line bg-paper text-ink'
                  }`}
                >
                  <Banknote className="h-4 w-4" /> เงินสด
                </button>
                <button
                  type="button"
                  aria-pressed={payMethod === 'transfer'}
                  onClick={() => setPayMethod('transfer')}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border text-sm font-semibold ${
                    payMethod === 'transfer'
                      ? 'border-ink bg-ink text-white'
                      : 'border-line bg-paper text-ink'
                  }`}
                >
                  <SmartphoneNfc className="h-4 w-4" /> เงินโอน / QR
                </button>
              </div>

              <button
                type="submit"
                className="min-h-[52px] w-full rounded-2xl bg-forest text-base font-bold text-white"
              >
                ยืนยันรับเงิน
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Customer PromptPay QR Modal */}
      {qrTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          onClick={() => setQrTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-debt-title"
            className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 id="qr-debt-title" className="text-lg font-bold text-ink">
                QR ให้ลูกค้าสแกนจ่าย
              </h3>
              <button
                type="button"
                onClick={() => setQrTarget(null)}
                aria-label="ปิดหน้าต่าง QR"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!qrUrl ? (
              <div className="rounded-2xl bg-amber-soft p-4 text-center">
                <p className="text-sm font-bold text-ink">ยังไม่ได้ตั้งค่าพร้อมเพย์ร้านของคุณ</p>
                <p className="mt-1 text-xs text-ink-muted">
                  กรอกเบอร์พร้อมเพย์ร้านในหน้าตั้งค่า เพื่อให้ลูกค้าสแกนจ่ายหนี้เข้าบัญชีร้านได้ทันที
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQrTarget(null);
                    onGoToSettings();
                  }}
                  className="mt-3 min-h-[44px] rounded-xl bg-ink px-4 text-sm font-semibold text-white"
                >
                  ไปตั้งค่าพร้อมเพย์ร้าน
                </button>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-sm text-ink-muted">
                  คุณ{qrTarget.customerName} · ยอด{' '}
                  <strong className="tabular-nums text-ink">
                    ฿{formatBaht(Math.max(0, qrTarget.amount - qrTarget.paidAmount))}
                  </strong>
                </p>
                <div className="mx-auto my-3 w-fit rounded-2xl border border-line bg-white p-3">
                  <img src={qrUrl} alt="QR พร้อมเพย์รับชำระหนี้" className="h-56 w-56" />
                </div>
                <p className="text-sm font-bold text-ink">{shopPromptPay.accountName || shopName}</p>
                <p className="tabular-nums text-xs text-ink-muted">
                  พร้อมเพย์: {formatPromptPayId(shopPromptPay.promptPayId)}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyReminder(qrTarget)}
                  className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-forest text-sm font-bold text-white"
                >
                  <Copy className="h-4 w-4" />
                  คัดลอกข้อความแจ้งยอดส่ง LINE
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
