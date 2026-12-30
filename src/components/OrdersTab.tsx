import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  Banknote,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  ExternalLink,
  QrCode,
  ReceiptText,
  SmartphoneNfc,
  Split,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { OrderStatus, PaymentMethod, ShopConfig, ShopOrder } from '../lib/types';
import { formatBaht, formatShortTime } from '../lib/storage';
import { buildPromptPayPayload, formatPromptPayId } from '../lib/promptpay';
import { LivePulse, SPRING_SNAPPY, SpringSheet } from './MotionPrimitives';

interface OrdersTabProps {
  orders: ShopOrder[];
  voiceEnabled: boolean;
  shopPromptPay: ShopConfig;
  kitchenMode?: boolean;
  onChangeStatus: (id: string, status: OrderStatus) => void;
  onMarkPaid: (id: string, method: PaymentMethod) => void;
  onMarkPaidSplit: (id: string, cashAmount: number, transferAmount: number) => void;
  onDeleteOrder: (id: string) => void;
  onOpenCustomerPreview: (tableLabel: string) => void;
  onTestVoice: () => void;
}

type CheckoutMode = 'cash' | 'transfer' | 'split';

const STATUS_META: Record<OrderStatus, { label: string; badge: string }> = {
  new: { label: 'รอทำ', badge: 'bg-terra-soft text-terra' },
  cooking: { label: 'กำลังทำ', badge: 'bg-amber-soft text-amber-deep' },
  served: { label: 'พร้อมเสิร์ฟ / รอจ่าย', badge: 'bg-forest-soft text-forest' },
  paid: { label: 'รับเงินแล้ว', badge: 'bg-forest text-white' },
  cancelled: { label: 'ยกเลิกแล้ว', badge: 'bg-surface-muted text-ink-muted' },
};

const QUICK_CASH_BILLS = [100, 500, 1000];

function getWaitMinutes(iso: string, nowMs: number): number {
  const created = new Date(iso).getTime();
  if (!Number.isFinite(created)) return 0;
  return Math.max(0, Math.floor((nowMs - created) / 60000));
}

/**
 * SLA-colored timer badge (fixes TabFlow POS's flat gray timer where 9m and 0m look identical!)
 */
function getSlaBadgeClass(mins: number): string {
  if (mins >= 10) return 'bg-terra text-white animate-pulse';
  if (mins >= 5) return 'bg-amber-soft text-amber-deep';
  return 'bg-forest-soft text-forest';
}

function getServiceTag(order: ShopOrder): 'call_staff' | 'request_bill' | null {
  if (order.customerNote.startsWith('[เรียกพนักงาน]')) return 'call_staff';
  if (order.customerNote.startsWith('[เช็คบิล]')) return 'request_bill';
  return null;
}

export function OrdersTab({
  orders,
  voiceEnabled,
  shopPromptPay,
  kitchenMode = false,
  onChangeStatus,
  onMarkPaid,
  onMarkPaidSplit,
  onDeleteOrder,
  onOpenCustomerPreview,
  onTestVoice,
}: OrdersTabProps) {
  const [filter, setFilter] = useState<'active' | 'paid'>('active');
  const [selectedTable, setSelectedTable] = useState<string>('ทั้งหมด');
  const [checkoutOrder, setCheckoutOrder] = useState<ShopOrder | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>('cash');
  const [cashReceived, setCashReceived] = useState('');
  const [splitCashInput, setSplitCashInput] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Live refresh wait timers every 30s
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const activeOrders = useMemo(
    () =>
      orders.filter((o) => o.status === 'new' || o.status === 'cooking' || o.status === 'served'),
    [orders]
  );

  // KDS status counters (clean single-line strip)
  const kdsStats = useMemo(() => {
    let waiting = 0;
    let cooking = 0;
    let served = 0;
    let openTotal = 0;
    for (const o of activeOrders) {
      if (o.status === 'new') waiting += 1;
      else if (o.status === 'cooking') cooking += 1;
      else if (o.status === 'served') served += 1;
      openTotal += o.total;
    }
    return { waiting, cooking, served, openTotal };
  }, [activeOrders]);

  const activeTables = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of activeOrders) {
      map.set(o.tableLabel, (map.get(o.tableLabel) || 0) + o.total);
    }
    return Array.from(map.entries());
  }, [activeOrders]);

  const visible = useMemo(() => {
    const base =
      filter === 'active'
        ? activeOrders
        : orders.filter((o) => o.status === 'paid' || o.status === 'cancelled');
    if (filter === 'active' && selectedTable !== 'ทั้งหมด') {
      return base.filter((o) => o.tableLabel === selectedTable);
    }
    return base;
  }, [orders, activeOrders, filter, selectedTable]);

  const openCheckout = (order: ShopOrder) => {
    setCheckoutOrder(order);
    setCheckoutMode('cash');
    setCashReceived('');
    setSplitCashInput(String(Math.floor(order.total / 2)));
  };

  const splitCashNum = Math.max(0, Number(splitCashInput.replace(/,/g, '').trim()) || 0);
  const splitTransferNum = checkoutOrder ? Math.max(0, checkoutOrder.total - splitCashNum) : 0;
  const splitInvalid = checkoutOrder
    ? splitCashNum <= 0 || splitCashNum >= checkoutOrder.total
    : false;

  const qrAmount =
    checkoutOrder == null
      ? 0
      : checkoutMode === 'split'
      ? splitTransferNum
      : checkoutOrder.total;

  // Generate exact-amount BOT EMVCo PromptPay QR inside checkout sheet!
  useEffect(() => {
    if (!checkoutOrder || (checkoutMode !== 'transfer' && checkoutMode !== 'split')) {
      setQrDataUrl(null);
      return;
    }
    if (!shopPromptPay.promptPayId || qrAmount <= 0) {
      setQrDataUrl(null);
      return;
    }
    const payload = buildPromptPayPayload(shopPromptPay.promptPayId, qrAmount);
    if (!payload) {
      setQrDataUrl(null);
      return;
    }
    let alive = true;
    QRCode.toDataURL(payload, { width: 220, margin: 1 })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl(null);
      });
    return () => {
      alive = false;
    };
  }, [checkoutOrder, checkoutMode, shopPromptPay.promptPayId, qrAmount]);

  const cashNum = Number(cashReceived.replace(/,/g, '').trim()) || 0;
  const changeAmount = checkoutOrder ? Math.max(0, cashNum - checkoutOrder.total) : 0;
  const cashShort = checkoutOrder ? cashNum > 0 && cashNum < checkoutOrder.total : false;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="card-craft grid flex-1 grid-cols-2 rounded-2xl p-1 text-xs font-bold">
          {(['active', 'paid'] as const).map((k) => {
            const active = filter === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFilter(k);
                  setSelectedTable('ทั้งหมด');
                }}
                className={`relative min-h-[42px] rounded-xl transition ${
                  active ? 'text-white' : 'text-ink-muted'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="orders-filter-pill"
                    transition={SPRING_SNAPPY}
                    className={`absolute inset-0 rounded-xl ${k === 'active' ? 'bg-forest' : 'bg-ink'}`}
                  />
                )}
                <span className="relative z-10">
                  {k === 'active' ? `คิว / รอจ่าย (${activeOrders.length})` : 'จ่ายแล้ว'}
                </span>
              </button>
            );
          })}
        </div>
        {voiceEnabled && (
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={onTestVoice}
            aria-label="ทดสอบเสียงแจ้งเตือนรับเงิน"
            title="ทดสอบเสียงแจ้งเตือน"
            className="card-craft flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl text-forest"
          >
            <Volume2 className="h-5 w-5" />
          </motion.button>
        )}
      </div>

      {/* Live KDS Status Strip */}
      {filter === 'active' && (
        <div
          className={`card-craft grid divide-x divide-line rounded-2xl py-2.5 text-center ${
            kitchenMode ? 'grid-cols-3' : 'grid-cols-4'
          }`}
        >
          <div>
            <p className="text-[10px] font-semibold text-ink-muted">รอทำ</p>
            <p className="tabular-nums text-base font-bold text-terra">{kdsStats.waiting}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-ink-muted">กำลังทำ</p>
            <p className="tabular-nums text-base font-bold text-amber-deep">{kdsStats.cooking}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-ink-muted">พร้อมเสิร์ฟ</p>
            <p className="tabular-nums text-base font-bold text-forest">{kdsStats.served}</p>
          </div>
          {!kitchenMode && (
            <div>
              <p className="text-[10px] font-semibold text-ink-muted">ยอดเปิดบิล</p>
              <p className="tabular-nums text-sm font-bold text-ink">
                ฿{formatBaht(kdsStats.openTotal)}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Active Table Strip */}
      {filter === 'active' && activeTables.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedTable('ทั้งหมด')}
            className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
              selectedTable === 'ทั้งหมด'
                ? 'bg-ink text-white'
                : 'border border-line bg-surface text-ink'
            }`}
          >
            ทุกโต๊ะ ({activeTables.length})
          </button>
          {activeTables.map(([label, sum]) => (
            <button
              key={label}
              type="button"
              onClick={() => setSelectedTable(label)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition ${
                selectedTable === label
                  ? 'bg-forest text-white'
                  : 'border border-line bg-surface text-ink'
              }`}
            >
              <span>{label}</span>
              {!kitchenMode && sum > 0 && (
                <span className="tabular-nums opacity-80">฿{formatBaht(sum)}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <section className="card-craft rounded-[26px] p-8 text-center">
          <p className="text-base font-bold text-ink">
            {filter === 'active' ? 'ยังไม่มีออเดอร์เข้าตอนนี้' : 'ยังไม่มีออเดอร์ที่ชำระแล้ว'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            ไปที่แท็บ “เมนู/QR” เพื่อเพิ่มเมนูและสร้าง QR ประจำโต๊ะ หรือกดลองสั่งมุมลูกค้าด้านล่าง
          </p>
          {filter === 'active' && (
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => onOpenCustomerPreview('โต๊ะ 1')}
              className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-forest px-4 text-sm font-bold text-white shadow-sm"
            >
              <ExternalLink className="h-4 w-4" />
              ลองสั่งแบบลูกค้า (โต๊ะ 1)
            </motion.button>
          )}
        </section>
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {visible.map((order) => {
              const meta = STATUS_META[order.status];
              const serviceTag = getServiceTag(order);
              const waitMins = getWaitMinutes(order.createdAt, nowMs);
              const isActive =
                order.status === 'new' || order.status === 'cooking' || order.status === 'served';
              return (
                <motion.li
                  key={order.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  className={`card-craft rounded-[26px] p-4 ${
                    serviceTag === 'call_staff'
                      ? 'ring-2 ring-terra/50'
                      : serviceTag === 'request_bill'
                      ? 'ring-2 ring-forest/50'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {order.status === 'new' && <LivePulse color="bg-terra" />}
                        <span className="text-base font-bold text-ink">
                          #{order.orderNumber} · {order.tableLabel}
                        </span>
                        {serviceTag === 'call_staff' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-terra px-2.5 py-0.5 text-[11px] font-bold text-white">
                            <BellRing className="h-3 w-3" />
                            เรียกพนักงาน
                          </span>
                        ) : serviceTag === 'request_bill' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 text-[11px] font-bold text-white">
                            <ReceiptText className="h-3 w-3" />
                            ขอเช็คบิล
                          </span>
                        ) : (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <span>เวลา {formatShortTime(order.createdAt)}</span>
                        {isActive && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${getSlaBadgeClass(
                              waitMins
                            )}`}
                          >
                            <Clock className="h-2.5 w-2.5" />
                            {waitMins === 0 ? 'เพิ่งเข้า' : `รอ ${waitMins} นาที`}
                          </span>
                        )}
                        {order.paymentMethod && (
                          <span>
                            · {order.paymentMethod === 'transfer' ? 'โอนเงิน' : 'เงินสด'}
                          </span>
                        )}
                      </div>
                    </div>
                    {!kitchenMode && order.total > 0 && (
                      <p className="tabular-nums shrink-0 text-xl font-bold text-forest">
                        ฿{formatBaht(order.total)}
                      </p>
                    )}
                  </div>

                  {order.items.length > 0 && (
                    <ul className="mt-3 space-y-1 border-y border-line py-2.5 text-sm">
                      {order.items.map((i, idx) => (
                        <li key={`${order.id}-${idx}`} className="flex justify-between gap-2">
                          <span className="text-ink">
                            <strong className="tabular-nums text-forest">{i.qty}×</strong> {i.name}
                          </span>
                          {!kitchenMode && (
                            <span className="tabular-nums text-ink-muted">
                              ฿{formatBaht(i.price * i.qty)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {order.customerNote && !serviceTag && (
                    <p className="mt-2 rounded-xl bg-amber-soft px-3 py-1.5 text-xs font-medium text-amber-deep">
                      หมายเหตุ: {order.customerNote}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {serviceTag ? (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        onClick={() => onDeleteOrder(order.id)}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest px-3 text-sm font-bold text-white"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        รับทราบ / จัดการแล้ว
                      </motion.button>
                    ) : (
                      <>
                        {order.status === 'new' && (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            type="button"
                            onClick={() => onChangeStatus(order.id, 'cooking')}
                            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-soft px-3 text-sm font-bold text-amber-deep"
                          >
                            <ChefHat className="h-4 w-4" />
                            เริ่มทำทั้งใบ
                          </motion.button>
                        )}
                        {order.status === 'cooking' && (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            type="button"
                            onClick={() => onChangeStatus(order.id, 'served')}
                            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest-soft px-3 text-sm font-bold text-forest"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            เสร็จทั้งใบ
                          </motion.button>
                        )}
                        {!kitchenMode && isActive && (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            type="button"
                            onClick={() => openCheckout(order)}
                            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest px-3 text-sm font-bold text-white shadow-sm"
                          >
                            <Banknote className="h-4 w-4" />
                            คิดเงิน
                          </motion.button>
                        )}
                      </>
                    )}
                    {!kitchenMode && (
                      <button
                        type="button"
                        onClick={() => onDeleteOrder(order.id)}
                        aria-label={`ลบออเดอร์ #${order.orderNumber}`}
                        className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-line text-ink-muted hover:text-terra"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      {/* One-Screen Checkout Sheet: Cash + Exact-Amount PromptPay QR + Split Payment */}
      <SpringSheet
        open={Boolean(checkoutOrder)}
        onClose={() => setCheckoutOrder(null)}
        title={
          checkoutOrder
            ? `คิดเงิน #${checkoutOrder.orderNumber} (${checkoutOrder.tableLabel})`
            : 'คิดเงิน'
        }
        titleId="checkout-sheet-title"
      >
        {checkoutOrder && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-forest-soft p-3.5 text-center">
              <p className="text-xs font-semibold text-forest">ยอดต้องชำระทั้งหมด</p>
              <p className="tabular-nums mt-0.5 text-3xl font-bold text-forest">
                ฿{formatBaht(checkoutOrder.total)}
              </p>
            </div>

            {/* Payment Mode Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-paper p-1 text-xs font-bold">
              {(
                [
                  { id: 'cash', label: 'เงินสด', icon: Banknote },
                  { id: 'transfer', label: 'PromptPay', icon: QrCode },
                  { id: 'split', label: 'สด + โอน', icon: Split },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCheckoutMode(id)}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl transition ${
                    checkoutMode === id
                      ? 'bg-forest text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {checkoutMode === 'cash' && (
              <div>
                <label
                  htmlFor="cash-received"
                  className="mb-1.5 block text-sm font-semibold text-ink"
                >
                  รับเงินสดมา (คำนวณเงินทอนอัตโนมัติ)
                </label>
                <input
                  id="cash-received"
                  type="number"
                  inputMode="decimal"
                  placeholder={`เช่น ${checkoutOrder.total}`}
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  className="tabular-nums min-h-[50px] w-full rounded-2xl border border-line bg-paper px-4 text-2xl font-bold text-ink outline-none focus:border-forest"
                />
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashReceived(String(checkoutOrder.total))}
                    className="min-h-[38px] rounded-xl border border-line bg-paper text-xs font-bold text-forest"
                  >
                    พอดี
                  </button>
                  {QUICK_CASH_BILLS.map((bill) => (
                    <button
                      key={bill}
                      type="button"
                      onClick={() => setCashReceived(String(bill))}
                      className="min-h-[38px] rounded-xl border border-line bg-paper text-xs font-bold text-ink"
                    >
                      ฿{bill}
                    </button>
                  ))}
                </div>

                {cashNum > 0 && (
                  <div
                    className={`mt-3 rounded-2xl px-4 py-2.5 text-center ${
                      cashShort ? 'bg-terra-soft text-terra' : 'bg-gold-soft text-amber-deep'
                    }`}
                  >
                    <p className="text-xs font-semibold">
                      {cashShort ? 'เงินสดที่รับมายังไม่ครบ' : 'เงินทอนที่ต้องคืนลูกค้า'}
                    </p>
                    <p className="tabular-nums text-2xl font-bold">
                      {cashShort
                        ? `ขาดอีก ฿${formatBaht(checkoutOrder.total - cashNum)}`
                        : `฿${formatBaht(changeAmount)}`}
                    </p>
                  </div>
                )}

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => {
                    onMarkPaid(checkoutOrder.id, 'cash');
                    setCheckoutOrder(null);
                  }}
                  className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-forest text-base font-bold text-white"
                >
                  <Banknote className="h-5 w-5" />
                  ยืนยันรับเงินสด ฿{formatBaht(checkoutOrder.total)}
                </motion.button>
              </div>
            )}

            {checkoutMode === 'transfer' && (
              <div className="space-y-3 text-center">
                {qrDataUrl ? (
                  <div className="mx-auto inline-block rounded-2xl border border-line bg-white p-3 shadow-xs">
                    <img src={qrDataUrl} alt="PromptPay QR" className="h-44 w-44" />
                    <p className="mt-1.5 text-xs font-bold text-ink">
                      {shopPromptPay.accountName || 'พร้อมเพย์ร้านค้า'}
                    </p>
                    <p className="tabular-nums text-[11px] text-ink-muted">
                      {formatPromptPayId(shopPromptPay.promptPayId)}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-line bg-paper p-5 text-xs text-ink-muted">
                    ยังไม่ได้ตั้งค่าเบอร์/เลขบัตรพร้อมเพย์ของร้าน — ไปที่แท็บ{' '}
                    <strong>พร้อมเพย์/แพ็กเกจ</strong> เพื่อสร้าง QR ล็อกยอดอัตโนมัติ
                  </div>
                )}

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => {
                    onMarkPaid(checkoutOrder.id, 'transfer');
                    setCheckoutOrder(null);
                  }}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-ink text-base font-bold text-white"
                >
                  <SmartphoneNfc className="h-5 w-5" />
                  ยืนยันรับเงินโอน ฿{formatBaht(checkoutOrder.total)}
                </motion.button>
              </div>
            )}

            {checkoutMode === 'split' && (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="split-cash-input"
                    className="mb-1 block text-xs font-semibold text-ink"
                  >
                    ยอดจ่ายเงินสด (บาท)
                  </label>
                  <input
                    id="split-cash-input"
                    type="number"
                    inputMode="decimal"
                    value={splitCashInput}
                    onChange={(e) => setSplitCashInput(e.target.value)}
                    className="tabular-nums min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-xl font-bold text-ink outline-none focus:border-forest"
                  />
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-paper px-4 py-3 text-sm">
                  <span className="font-semibold text-ink-muted">ยอดโอนที่เหลือ (PromptPay)</span>
                  <span className="tabular-nums text-lg font-bold text-forest">
                    ฿{formatBaht(splitTransferNum)}
                  </span>
                </div>
                {qrDataUrl && !splitInvalid && (
                  <div className="text-center">
                    <div className="mx-auto inline-block rounded-2xl border border-line bg-white p-2.5">
                      <img src={qrDataUrl} alt="Split PromptPay QR" className="h-36 w-36" />
                    </div>
                  </div>
                )}
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  disabled={splitInvalid}
                  onClick={() => {
                    onMarkPaidSplit(checkoutOrder.id, splitCashNum, splitTransferNum);
                    setCheckoutOrder(null);
                  }}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-forest text-sm font-bold text-white disabled:opacity-40"
                >
                  <Split className="h-4 w-4" />
                  ยืนยันแยกจ่าย (สด ฿{formatBaht(splitCashNum)} + โอน ฿
                  {formatBaht(splitTransferNum)})
                </motion.button>
              </div>
            )}
          </div>
        )}
      </SpringSheet>
    </div>
  );
}
