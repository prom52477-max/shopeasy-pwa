import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Copy,
  Lock,
  Pencil,
  Plus,
  Search,
  SmartphoneNfc,
  Trash2,
  X,
} from 'lucide-react';
import type { EntryType, LedgerEntry, PaymentMethod } from '../lib/types';
import { TRIAL_LIMITS } from '../lib/plan';
import {
  copyTextSafe,
  formatBaht,
  formatShortTime,
  formatThaiDate,
  isSameLocalDay,
  isYesterday,
} from '../lib/storage';

const INCOME_CATEGORIES = ['ขายหน้าร้าน', 'เดลิเวอรี่', 'รับคืนเงินเชื่อ', 'รายรับอื่น'];
const EXPENSE_CATEGORIES = ['ซื้อของเข้าร้าน', 'ค่าไฟ/ค่าน้ำ', 'ค่าแรง/ค่าเช่า', 'รายจ่ายอื่น'];
const QUICK_AMOUNTS = [20, 40, 50, 100, 500];

interface LedgerTabProps {
  shopName: string;
  isPro: boolean;
  entries: LedgerEntry[];
  onAdd: (entry: {
    type: EntryType;
    paymentMethod: PaymentMethod;
    amount: number;
    category: string;
    note: string;
  }) => void;
  onUpdate: (
    id: string,
    patch: {
      type: EntryType;
      paymentMethod: PaymentMethod;
      amount: number;
      category: string;
      note: string;
    }
  ) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string) => void;
  onGoToBilling: () => void;
  quickOpenType: EntryType | null;
  onClearQuickOpen: () => void;
}

export function LedgerTab({
  shopName,
  isPro,
  entries,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
  onGoToBilling,
  quickOpenType,
  onClearQuickOpen,
}: LedgerTabProps) {
  const [sheetOpen, setSheetOpen] = useState(Boolean(quickOpenType));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<EntryType>(quickOpenType ?? 'income');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [scope, setScope] = useState<'today' | 'yesterday' | 'all'>('today');
  const [query, setQuery] = useState('');

  const trialFull = !isPro && entries.length >= TRIAL_LIMITS.maxLedgerEntries;

  useEffect(() => {
    if (quickOpenType) {
      if (trialFull) {
        onNotify(`โหมดทดลองใช้จดได้สูงสุด ${TRIAL_LIMITS.maxLedgerEntries} รายการ อัปเกรดเป็น Pro เพื่อจดไม่จำกัด`);
        onGoToBilling();
        onClearQuickOpen();
        return;
      }
      setEditingId(null);
      setEntryType(quickOpenType);
      setPaymentMethod('cash');
      setCategory(quickOpenType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setAmountInput('');
      setNote('');
      setError('');
      setSheetOpen(true);
    }
  }, [quickOpenType, trialFull, onNotify, onGoToBilling, onClearQuickOpen]);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeEntry();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openNew = (type: EntryType) => {
    if (trialFull) {
      onNotify(`โหมดทดลองใช้จดได้สูงสุด ${TRIAL_LIMITS.maxLedgerEntries} รายการ อัปเกรดเป็น Pro เพื่อจดไม่จำกัด`);
      onGoToBilling();
      return;
    }
    setEditingId(null);
    setEntryType(type);
    setPaymentMethod('cash');
    setCategory(type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    setAmountInput('');
    setNote('');
    setError('');
    setSheetOpen(true);
  };

  const openEdit = (item: LedgerEntry) => {
    setEditingId(item.id);
    setEntryType(item.type);
    setPaymentMethod(item.paymentMethod);
    setAmountInput(String(item.amount));
    setCategory(item.category);
    setNote(item.note);
    setError('');
    setSheetOpen(true);
  };

  const closeEntry = () => {
    setSheetOpen(false);
    setEditingId(null);
    setError('');
    onClearQuickOpen();
  };

  const switchType = (next: EntryType) => {
    setEntryType(next);
    const list = next === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.includes(category)) {
      setCategory(list[0]);
    }
  };

  const handleQuickAmount = (val: number) => {
    setAmountInput(String(val));
    if (error) setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = amountInput.replace(/,/g, '').trim();
    const numeric = Number(cleaned);
    if (!cleaned || !Number.isFinite(numeric) || numeric <= 0) {
      // Edge case: keep note, category, and paymentMethod intact!
      setError('กรุณาใส่จำนวนเงินมากกว่า 0 บาท');
      return;
    }

    const payload = {
      type: entryType,
      paymentMethod,
      amount: numeric,
      category:
        category || (entryType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]),
      note: note.trim(),
    };

    if (editingId) {
      onUpdate(editingId, payload);
      onNotify('แก้ไขรายการเรียบร้อยแล้ว');
    } else {
      onAdd(payload);
    }

    setAmountInput('');
    setNote('');
    setError('');
    closeEntry();
  };

  const summary = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inScope = entries.filter((item) => {
      if (scope === 'today') return isSameLocalDay(item.createdAt);
      if (scope === 'yesterday') return isYesterday(item.createdAt);
      return true;
    });

    let income = 0;
    let expense = 0;
    let cashIn = 0;
    let transferIn = 0;
    let cashOut = 0;
    let transferOut = 0;

    for (const item of inScope) {
      if (item.type === 'income') {
        income += item.amount;
        if (item.paymentMethod === 'transfer') transferIn += item.amount;
        else cashIn += item.amount;
      } else {
        expense += item.amount;
        if (item.paymentMethod === 'transfer') transferOut += item.amount;
        else cashOut += item.amount;
      }
    }

    const list = q
      ? inScope.filter(
          (item) =>
            item.note.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            String(item.amount).includes(q)
        )
      : inScope;

    return {
      income,
      expense,
      net: income - expense,
      cashNet: cashIn - cashOut,
      transferNet: transferIn - transferOut,
      cashIn,
      transferIn,
      totalCount: inScope.length,
      list,
    };
  }, [entries, scope, query]);

  const handleCopyCloseSummary = async () => {
    const label =
      scope === 'today' ? 'สรุปปิดร้านวันนี้' : scope === 'yesterday' ? 'สรุปยอดเมื่อวาน' : 'สรุปยอดทั้งหมด';
    const text = [
      `📊 ${label} — ${shopName}`,
      `ขายได้รวม: ฿${formatBaht(summary.income)} (เงินสด ฿${formatBaht(summary.cashIn)} / โอน ฿${formatBaht(summary.transferIn)})`,
      `จ่ายออกรวม: ฿${formatBaht(summary.expense)}`,
      `เหลือจริงสุทธิ: ฿${formatBaht(summary.net)}`,
      `เงินสดในเก๊ะ: ฿${formatBaht(summary.cashNet)} | ยอดโอนสุทธิ: ฿${formatBaht(summary.transferNet)}`,
      `จำนวนรายการ: ${summary.totalCount} รายการ`,
    ].join('\n');

    const ok = await copyTextSafe(text);
    onNotify(ok ? 'คัดลอกสรุปปิดร้านแล้ว วางส่งเข้า LINE ได้เลย' : 'คัดลอกไม่สำเร็จ กรุณาลองอีกครั้ง');
  };

  const categories = entryType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-4">
      {/* Main Summary Card */}
      <section className="rounded-3xl bg-forest p-5 text-white shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-white/90">
            {scope === 'today'
              ? 'ยอดคงเหลือวันนี้'
              : scope === 'yesterday'
                ? 'ยอดคงเหลือเมื่อวาน'
                : 'ยอดคงเหลือทั้งหมด'}
          </span>
          <div className="flex rounded-full bg-white/15 p-1 text-xs font-semibold">
            {(
              [
                { k: 'today', label: 'วันนี้' },
                { k: 'yesterday', label: 'เมื่อวาน' },
                { k: 'all', label: 'ทั้งหมด' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.k}
                type="button"
                aria-pressed={scope === opt.k}
                onClick={() => {
                  if (!isPro && opt.k !== 'today') {
                    onNotify('ดูยอดย้อนหลังได้ในแพ็กเกจ Pro เท่านั้น');
                    onGoToBilling();
                    return;
                  }
                  setScope(opt.k);
                }}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 transition ${
                  scope === opt.k ? 'bg-white text-forest' : 'text-white/90'
                }`}
              >
                {!isPro && opt.k !== 'today' && <Lock className="h-3 w-3" />}
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <p className="tabular-nums text-4xl font-bold tracking-tight">
          {summary.net < 0 ? '-' : ''}฿{formatBaht(Math.abs(summary.net))}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/20 pt-3.5">
          <div>
            <p className="flex items-center gap-1 text-xs text-white/90">
              <ArrowDownLeft className="h-3.5 w-3.5" /> ขายได้
            </p>
            <p className="tabular-nums text-lg font-bold">฿{formatBaht(summary.income)}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs text-white/90">
              <ArrowUpRight className="h-3.5 w-3.5" /> จ่ายออก
            </p>
            <p className="tabular-nums text-lg font-bold">฿{formatBaht(summary.expense)}</p>
          </div>
        </div>

        {/* Daily Cash vs Transfer Breakdown (for closing the shop) */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-2xl bg-white/10 p-3 text-xs">
          <div>
            <p className="flex items-center gap-1 text-white/90">
              <Banknote className="h-3.5 w-3.5" /> เงินสดสุทธิ
            </p>
            <p className="tabular-nums mt-0.5 text-sm font-bold">
              {summary.cashNet < 0 ? '-' : ''}฿{formatBaht(Math.abs(summary.cashNet))}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-white/90">
              <SmartphoneNfc className="h-3.5 w-3.5" /> เงินโอนสุทธิ
            </p>
            <p className="tabular-nums mt-0.5 text-sm font-bold">
              {summary.transferNet < 0 ? '-' : ''}฿{formatBaht(Math.abs(summary.transferNet))}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isPro) {
              onNotify('คัดลอกสรุปปิดร้านส่ง LINE เป็นฟีเจอร์ Pro');
              onGoToBilling();
              return;
            }
            handleCopyCloseSummary();
          }}
          className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-white/15 px-3 text-xs font-semibold text-white active:scale-[0.99]"
        >
          {isPro ? <Copy className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          {isPro ? 'คัดลอกสรุปปิดร้าน (ส่งเข้า LINE)' : 'คัดลอกสรุปปิดร้านส่ง LINE (Pro)'}
        </button>
      </section>

      {!isPro && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-deep/25 bg-amber-soft px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-amber-deep">
            ทดลองใช้: บันทึกแล้ว {entries.length}/{TRIAL_LIMITS.maxLedgerEntries} รายการ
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

      {/* Big 1-Thumb Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => openNew('income')}
          className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border border-forest/25 bg-forest-soft px-4 text-base font-bold text-forest active:scale-[0.98]"
        >
          <Plus className="h-5 w-5" />
          ขายได้
        </button>
        <button
          type="button"
          onClick={() => openNew('expense')}
          className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border border-terra/25 bg-terra-soft px-4 text-base font-bold text-terra active:scale-[0.98]"
        >
          <ArrowUpRight className="h-5 w-5" />
          จ่ายออก
        </button>
      </div>

      {/* Search */}
      {entries.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหารายการ โน้ต หรือจำนวนเงิน..."
            className="min-h-[46px] w-full rounded-2xl border border-line bg-surface pr-3 pl-10 text-sm text-ink outline-none focus:border-forest"
          />
        </div>
      )}

      {/* Recent Transactions */}
      <section className="rounded-3xl border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">
            {scope === 'today'
              ? 'รายการวันนี้'
              : scope === 'yesterday'
                ? 'รายการเมื่อวาน'
                : 'ประวัติทั้งหมด'}
          </h2>
          <span className="text-xs font-medium text-ink-muted">{summary.list.length} รายการ</span>
        </div>

        {summary.list.length === 0 ? (
          <div className="rounded-2xl bg-paper px-4 py-8 text-center">
            <p className="text-sm font-semibold text-ink">
              {query.trim() ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีรายการบันทึก'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {query.trim()
                ? 'ลองล้างคำค้นหาหรือเปลี่ยนช่วงเวลาด้านบน'
                : 'กดปุ่ม “ขายได้” หรือ “จ่ายออก” ด้านบนเพื่อเริ่มจดยอดแรก'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {summary.list.map((item) => {
              const isIncome = item.type === 'income';
              const displayTitle = item.note || item.category;
              const metaParts = [
                ...(item.note ? [item.category] : []),
                item.paymentMethod === 'transfer' ? 'เงินโอน' : 'เงินสด',
                isSameLocalDay(item.createdAt)
                  ? formatShortTime(item.createdAt)
                  : formatThaiDate(item.createdAt),
              ];
              return (
                <li key={item.id} className="flex items-center justify-between gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{displayTitle}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">{metaParts.join(' · ')}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span
                      className={`tabular-nums mr-1 text-base font-bold ${
                        isIncome ? 'text-forest' : 'text-terra'
                      }`}
                    >
                      {isIncome ? '+' : '-'}฿{formatBaht(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`แก้ไขรายการ ${displayTitle}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`ลบรายการ ${displayTitle}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-terra"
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

      {/* Bottom Sheet Entry / Edit Form */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          onClick={closeEntry}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="ledger-sheet-title"
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:rounded-3xl"
            noValidate
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 id="ledger-sheet-title" className="text-lg font-bold text-ink">
                {editingId ? 'แก้ไขรายการ' : entryType === 'income' ? 'จดขายได้' : 'จดจ่ายออก'}
              </h3>
              <button
                type="button"
                onClick={closeEntry}
                aria-label="ปิดหน้าต่าง"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Switch income / expense without closing */}
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-surface-muted p-1">
              <button
                type="button"
                aria-pressed={entryType === 'income'}
                onClick={() => switchType('income')}
                className={`min-h-[44px] rounded-xl text-sm font-bold transition ${
                  entryType === 'income' ? 'bg-forest text-white' : 'text-ink-muted'
                }`}
              >
                ขายได้ (รายรับ)
              </button>
              <button
                type="button"
                aria-pressed={entryType === 'expense'}
                onClick={() => switchType('expense')}
                className={`min-h-[44px] rounded-xl text-sm font-bold transition ${
                  entryType === 'expense' ? 'bg-terra text-white' : 'text-ink-muted'
                }`}
              >
                จ่ายออก (รายจ่าย)
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="ledger-amount" className="mb-1.5 block text-sm font-semibold text-ink">
                  จำนวนเงิน (บาท)
                </label>
                <input
                  id="ledger-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  placeholder="เช่น 120"
                  value={amountInput}
                  aria-invalid={Boolean(error)}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (error) setError('');
                  }}
                  autoFocus
                  className="tabular-nums min-h-[56px] w-full rounded-2xl border border-line bg-paper px-4 text-2xl font-bold text-ink outline-none focus:border-forest"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleQuickAmount(val)}
                      className="min-h-[40px] rounded-xl border border-line bg-paper px-3 text-sm font-semibold text-ink active:bg-surface-muted"
                    >
                      ฿{val}
                    </button>
                  ))}
                </div>
                {error && (
                  <p role="alert" className="mt-1.5 text-sm font-medium text-terra">
                    {error}
                  </p>
                )}
              </div>

              {/* Cash vs Transfer */}
              <div>
                <span className="mb-1.5 block text-sm font-semibold text-ink">วิธีรับ/จ่ายเงิน</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'cash'}
                    onClick={() => setPaymentMethod('cash')}
                    className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border text-sm font-semibold transition ${
                      paymentMethod === 'cash'
                        ? 'border-ink bg-ink text-white'
                        : 'border-line bg-paper text-ink'
                    }`}
                  >
                    <Banknote className="h-4 w-4" />
                    เงินสด
                  </button>
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'transfer'}
                    onClick={() => setPaymentMethod('transfer')}
                    className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border text-sm font-semibold transition ${
                      paymentMethod === 'transfer'
                        ? 'border-ink bg-ink text-white'
                        : 'border-line bg-paper text-ink'
                    }`}
                  >
                    <SmartphoneNfc className="h-4 w-4" />
                    เงินโอน / QR
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-semibold text-ink">หมวดหมู่</span>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={category === cat}
                      onClick={() => setCategory(cat)}
                      className={`min-h-[44px] rounded-full px-3.5 text-sm font-medium transition ${
                        category === cat
                          ? entryType === 'income'
                            ? 'bg-forest text-white'
                            : 'bg-terra text-white'
                          : 'bg-surface-muted text-ink'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="ledger-note" className="mb-1.5 block text-sm font-semibold text-ink">
                  โน้ตสั้นๆ (ไม่บังคับ)
                </label>
                <input
                  id="ledger-note"
                  type="text"
                  placeholder="เช่น ขายข้าวผัด 2 กล่อง"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-base text-ink outline-none focus:border-forest"
                />
              </div>

              <button
                type="submit"
                className={`min-h-[54px] w-full rounded-2xl text-base font-bold text-white active:scale-[0.99] ${
                  entryType === 'income' ? 'bg-forest' : 'bg-terra'
                }`}
              >
                {editingId
                  ? 'บันทึกการแก้ไข'
                  : entryType === 'income'
                    ? 'บันทึกรายรับ'
                    : 'บันทึกรายจ่าย'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
