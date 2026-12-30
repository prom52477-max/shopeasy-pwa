import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Calculator,
  Copy,
  CopyPlus,
  FileSpreadsheet,
  Lock,
  Pencil,
  Plus,
  Search,
  SmartphoneNfc,
  Trash2,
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
import { AnimatedBaht, SPRING_SNAPPY, SpringSheet } from './MotionPrimitives';
import { ShopCalculators } from './ShopCalculators';

const INCOME_CATEGORIES = ['ขายหน้าร้าน', 'เดลิเวอรี่', 'รับคืนเงินเชื่อ', 'รายรับอื่น'];
const EXPENSE_CATEGORIES = ['ซื้อของเข้าร้าน', 'ค่าไฟ/ค่าน้ำ', 'ค่าแรง/ค่าเช่า', 'รายจ่ายอื่น'];
const ADDITIVE_AMOUNTS = [20, 50, 100, 500];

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
  const [ledgerView, setLedgerView] = useState<'summary' | 'calc'>('summary');

  const trialFull = !isPro && entries.length >= TRIAL_LIMITS.maxLedgerEntries;

  useEffect(() => {
    if (quickOpenType) {
      if (trialFull) {
        onNotify(
          `โหมดทดลองใช้จดได้สูงสุด ${TRIAL_LIMITS.maxLedgerEntries} รายการ อัปเกรดเป็น Pro เพื่อจดไม่จำกัด`
        );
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

  const openNew = (type: EntryType) => {
    if (trialFull) {
      onNotify(
        `โหมดทดลองใช้จดได้สูงสุด ${TRIAL_LIMITS.maxLedgerEntries} รายการ อัปเกรดเป็น Pro เพื่อจดไม่จำกัด`
      );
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

  const handleRepeat = (item: LedgerEntry) => {
    if (trialFull) {
      onNotify(
        `โหมดทดลองใช้จดได้สูงสุด ${TRIAL_LIMITS.maxLedgerEntries} รายการ อัปเกรดเป็น Pro เพื่อจดไม่จำกัด`
      );
      onGoToBilling();
      return;
    }
    onAdd({
      type: item.type,
      paymentMethod: item.paymentMethod,
      amount: item.amount,
      category: item.category,
      note: item.note,
    });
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

  const handleAddAmount = (delta: number) => {
    const current = Number(amountInput.replace(/,/g, '').trim()) || 0;
    setAmountInput(String(current + delta));
    if (error) setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = amountInput.replace(/,/g, '').trim();
    const numeric = Number(cleaned);
    if (!cleaned || !Number.isFinite(numeric) || numeric <= 0) {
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

    const totalVolume = cashIn + transferIn;
    const cashRatio = totalVolume > 0 ? Math.round((cashIn / totalVolume) * 100) : 50;

    return {
      income,
      expense,
      net: income - expense,
      cashNet: cashIn - cashOut,
      transferNet: transferIn - transferOut,
      cashIn,
      transferIn,
      cashRatio,
      totalCount: inScope.length,
      list,
    };
  }, [entries, scope, query]);

  const handleCopyCloseSummary = async () => {
    const label =
      scope === 'today'
        ? 'สรุปปิดร้านวันนี้'
        : scope === 'yesterday'
          ? 'สรุปยอดเมื่อวาน'
          : 'สรุปยอดทั้งหมด';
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

  const handleExportCsv = () => {
    const header = ['วันที่', 'เวลา', 'ประเภท', 'ช่องทาง', 'หมวดหมู่', 'รายละเอียด', 'จำนวนเงิน'];
    const rows = summary.list.map((i) => [
      formatThaiDate(i.createdAt),
      formatShortTime(i.createdAt),
      i.type === 'income' ? 'รายรับ' : 'รายจ่าย',
      i.paymentMethod === 'transfer' ? 'เงินโอน' : 'เงินสด',
      i.category,
      i.note.replace(/"/g, '""'),
      i.type === 'income' ? i.amount : -i.amount,
    ]);
    const csv =
      '\uFEFF' +
      [header, ...rows].map((r) => r.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledger-${scope}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('ส่งออกไฟล์ Excel (CSV) เรียบร้อยแล้ว');
  };

  const categories = entryType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-4">
      {/* Clean shadcn-style pill switcher: Summary vs Shop Calculators */}
      <div className="card-craft grid grid-cols-2 rounded-2xl p-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => setLedgerView('summary')}
          className={`min-h-[40px] rounded-xl transition ${
            ledgerView === 'summary' ? 'bg-forest text-white shadow-xs' : 'text-ink-muted hover:text-ink'
          }`}
        >
          สรุปรายรับ-รายจ่าย
        </button>
        <button
          type="button"
          onClick={() => setLedgerView('calc')}
          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl transition ${
            ledgerView === 'calc' ? 'bg-forest text-white shadow-xs' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          เครื่องช่วยคิดเงิน
        </button>
      </div>

      {ledgerView === 'calc' ? (
        <ShopCalculators expectedCashNet={summary.cashNet} />
      ) : (
        <>
      {/* 21st.dev Pure White Shimmer-Border Hero Summary Card */}
      <motion.section
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING_SNAPPY}
        className="hero-craft relative overflow-hidden rounded-[28px] p-5 text-ink"
      >
        <div className="relative mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink-muted">
            {scope === 'today'
              ? 'ยอดสุทธิวันนี้'
              : scope === 'yesterday'
                ? 'ยอดสุทธิเมื่อวาน'
                : 'ยอดสุทธิทั้งหมด'}
          </span>
          <div className="flex rounded-full border border-line bg-surface-muted p-1 text-xs font-semibold">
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
                className={`relative inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 transition ${
                  scope === opt.k ? 'text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {scope === opt.k && (
                  <motion.span
                    layoutId="ledger-scope-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-ink"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1">
                  {!isPro && opt.k !== 'today' && <Lock className="h-3 w-3" />}
                  {opt.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <p className="relative text-4xl font-bold tracking-tight text-ink">
          <AnimatedBaht value={summary.net} />
        </p>

        <div className="relative mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3.5">
          <div>
            <p className="flex items-center gap-1 text-xs text-ink-muted">
              <ArrowDownLeft className="h-3.5 w-3.5 text-ink" /> ขายได้รวม
            </p>
            <p className="text-lg font-bold text-ink">
              <AnimatedBaht value={summary.income} />
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs text-ink-muted">
              <ArrowUpRight className="h-3.5 w-3.5 text-terra" /> จ่ายออกรวม
            </p>
            <p className="text-lg font-bold text-ink">
              <AnimatedBaht value={summary.expense} />
            </p>
          </div>
        </div>

        {/* Cash vs Transfer Monochrome Proportional Bar */}
        <div className="relative mt-3.5 rounded-2xl border border-line bg-surface-muted/60 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 text-ink">
              <Banknote className="h-3.5 w-3.5 text-ink" /> เงินสด{' '}
              <strong className="tabular-nums">฿{formatBaht(summary.cashNet)}</strong>
            </span>
            <span className="inline-flex items-center gap-1 text-ink-muted">
              <SmartphoneNfc className="h-3.5 w-3.5 text-ink-muted" /> เงินโอน{' '}
              <strong className="tabular-nums text-ink">฿{formatBaht(summary.transferNet)}</strong>
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-line">
            <motion.div
              animate={{ width: `${summary.cashIn + summary.transferIn > 0 ? summary.cashRatio : 50}%` }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="h-full bg-ink"
            />
            <div className="h-full flex-1 bg-zinc-400" />
          </div>
        </div>

        <div className="relative mt-3 grid grid-cols-2 gap-2">
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => {
              if (!isPro) {
                onNotify('คัดลอกสรุปปิดร้านส่ง LINE เป็นฟีเจอร์ Pro');
                onGoToBilling();
                return;
              }
              handleCopyCloseSummary();
            }}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-line bg-white px-2.5 text-xs font-semibold text-ink transition hover:bg-surface-muted"
          >
            {isPro ? <Copy className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            {isPro ? 'สรุปส่ง LINE' : 'ส่ง LINE (Pro)'}
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => {
              if (!isPro) {
                onNotify('ส่งออกไฟล์ Excel (CSV) เป็นฟีเจอร์ Pro');
                onGoToBilling();
                return;
              }
              handleExportCsv();
            }}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-line bg-white px-2.5 text-xs font-semibold text-ink transition hover:bg-surface-muted"
          >
            {isPro ? <FileSpreadsheet className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            {isPro ? 'โหลด Excel' : 'Excel (Pro)'}
          </motion.button>
        </div>
      </motion.section>

      {!isPro && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-gold/40 bg-gold-soft px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-amber-deep">
            ทดลองใช้: {entries.length}/{TRIAL_LIMITS.maxLedgerEntries} รายการ
          </span>
          <button
            type="button"
            onClick={onGoToBilling}
            className="min-h-[34px] shrink-0 rounded-xl bg-amber-deep px-3 font-bold text-white active:scale-95"
          >
            ปลดล็อก Pro
          </button>
        </div>
      )}

      {/* Tactile 1-Thumb Actions */}
      <div className="grid grid-cols-2 gap-3">
        <motion.button
          whileTap={{ scale: 0.96 }}
          type="button"
          onClick={() => openNew('income')}
          className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border border-forest/20 bg-forest-soft px-4 text-base font-bold text-forest shadow-sm"
        >
          <Plus className="h-5 w-5" />
          ขายได้
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.96 }}
          type="button"
          onClick={() => openNew('expense')}
          className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border border-terra/20 bg-terra-soft px-4 text-base font-bold text-terra shadow-sm"
        >
          <ArrowUpRight className="h-5 w-5" />
          จ่ายออก
        </motion.button>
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
            className="card-craft min-h-[46px] w-full rounded-2xl pr-3 pl-10 text-sm text-ink outline-none focus:border-forest"
          />
        </div>
      )}

      {/* Recent Transactions with AnimatePresence */}
      <section className="card-craft rounded-[26px] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">
            {scope === 'today'
              ? 'รายการวันนี้'
              : scope === 'yesterday'
                ? 'รายการเมื่อวาน'
                : 'ประวัติทั้งหมด'}
          </h2>
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
            {summary.list.length} รายการ
          </span>
        </div>

        {summary.list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper/70 px-4 py-9 text-center">
            <p className="text-sm font-bold text-ink">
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
            <AnimatePresence initial={false}>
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
                  <motion.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -24, height: 0 }}
                    transition={SPRING_SNAPPY}
                    className="flex items-center justify-between gap-2 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{displayTitle}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">{metaParts.join(' · ')}</p>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <span
                        className={`tabular-nums mr-1 text-sm font-bold ${
                          isIncome ? 'text-forest' : 'text-terra'
                        }`}
                      >
                        {isIncome ? '+' : '-'}฿{formatBaht(item.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRepeat(item)}
                        aria-label={`จดซ้ำรายการ ${displayTitle}`}
                        title="จดซ้ำ"
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-forest-soft hover:text-forest"
                      >
                        <CopyPlus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={`แก้ไขรายการ ${displayTitle}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        aria-label={`ลบรายการ ${displayTitle}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-terra-soft hover:text-terra"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </section>
        </>
      )}

      {/* Spring-Animated Bottom Sheet */}
      <SpringSheet
        open={sheetOpen}
        onClose={closeEntry}
        title={editingId ? 'แก้ไขรายการ' : entryType === 'income' ? 'จดขายได้' : 'จดจ่ายออก'}
        titleId="ledger-sheet-title"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Switch income / expense without closing */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-muted p-1">
            {(['income', 'expense'] as const).map((t) => {
              const active = entryType === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => switchType(t)}
                  className={`relative min-h-[44px] rounded-xl text-sm font-bold transition ${
                    active ? 'text-white' : 'text-ink-muted'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ledger-type-pill"
                      transition={SPRING_SNAPPY}
                      className={`absolute inset-0 rounded-xl ${
                        t === 'income' ? 'bg-forest' : 'bg-terra'
                      }`}
                    />
                  )}
                  <span className="relative z-10">
                    {t === 'income' ? 'ขายได้ (รายรับ)' : 'จ่ายออก (รายจ่าย)'}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="ledger-amount" className="text-sm font-semibold text-ink">
                จำนวนเงิน (บาท)
              </label>
              {amountInput && (
                <button
                  type="button"
                  onClick={() => setAmountInput('')}
                  className="text-xs font-bold text-terra"
                >
                  ล้างยอด
                </button>
              )}
            </div>
            <input
              id="ledger-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              placeholder="0"
              value={amountInput}
              aria-invalid={Boolean(error)}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (error) setError('');
              }}
              autoFocus
              className="tabular-nums min-h-[58px] w-full rounded-2xl border border-line bg-paper px-4 text-3xl font-bold text-ink outline-none focus:border-forest"
            />
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {ADDITIVE_AMOUNTS.map((val) => (
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  key={val}
                  type="button"
                  onClick={() => handleAddAmount(val)}
                  className="min-h-[42px] rounded-xl border border-line bg-paper text-sm font-bold text-ink hover:bg-surface-muted"
                >
                  +{val}
                </motion.button>
              ))}
            </div>
            {error && (
              <p role="alert" className="mt-1.5 text-sm font-medium text-terra">
                {error}
              </p>
            )}
          </div>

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
                  className={`min-h-[42px] rounded-full px-3.5 text-sm font-medium transition ${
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

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            className={`min-h-[54px] w-full rounded-2xl text-base font-bold text-white shadow-sm ${
              entryType === 'income' ? 'bg-forest' : 'bg-terra'
            }`}
          >
            {editingId
              ? 'บันทึกการแก้ไข'
              : entryType === 'income'
                ? 'บันทึกรายรับ'
                : 'บันทึกรายจ่าย'}
          </motion.button>
        </form>
      </SpringSheet>
    </div>
  );
}
