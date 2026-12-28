import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Banknote,
  CheckCircle2,
  ChefHat,
  ExternalLink,
  SmartphoneNfc,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { OrderStatus, PaymentMethod, ShopOrder } from '../lib/types';
import { formatBaht, formatShortTime } from '../lib/storage';
import { LivePulse, SPRING_SNAPPY, SpringSheet } from './MotionPrimitives';

interface OrdersTabProps {
  orders: ShopOrder[];
  voiceEnabled: boolean;
  onChangeStatus: (id: string, status: OrderStatus) => void;
  onMarkPaid: (id: string, method: PaymentMethod) => void;
  onDeleteOrder: (id: string) => void;
  onOpenCustomerPreview: (tableLabel: string) => void;
  onTestVoice: () => void;
}

const STATUS_META: Record<OrderStatus, { label: string; badge: string }> = {
  new: { label: 'ออเดอร์ใหม่', badge: 'bg-terra-soft text-terra' },
  cooking: { label: 'กำลังทำ', badge: 'bg-amber-soft text-amber-deep' },
  served: { label: 'เสิร์ฟแล้ว / รอจ่าย', badge: 'bg-forest-soft text-forest' },
  paid: { label: 'รับเงินแล้ว', badge: 'bg-forest text-white' },
  cancelled: { label: 'ยกเลิกแล้ว', badge: 'bg-surface-muted text-ink-muted' },
};

const QUICK_CASH_BILLS = [100, 500, 1000];

export function OrdersTab({
  orders,
  voiceEnabled,
  onChangeStatus,
  onMarkPaid,
  onDeleteOrder,
  onOpenCustomerPreview,
  onTestVoice,
}: OrdersTabProps) {
  const [filter, setFilter] = useState<'active' | 'paid'>('active');
  const [selectedTable, setSelectedTable] = useState<string>('ทั้งหมด');
  const [checkoutOrder, setCheckoutOrder] = useState<ShopOrder | null>(null);
  const [cashReceived, setCashReceived] = useState('');

  const activeOrders = useMemo(
    () =>
      orders.filter((o) => o.status === 'new' || o.status === 'cooking' || o.status === 'served'),
    [orders]
  );

  // Table summary strip for instant accuracy
  const activeTables = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of activeOrders) {
      map.set(o.tableLabel, (map.get(o.tableLabel) || 0) + o.total);
    }
    return Array.from(map.entries());
  }, [activeOrders]);

  const visible = useMemo(() => {
    const base = filter === 'active' ? activeOrders : orders.filter((o) => o.status === 'paid' || o.status === 'cancelled');
    if (filter === 'active' && selectedTable !== 'ทั้งหมด') {
      return base.filter((o) => o.tableLabel === selectedTable);
    }
    return base;
  }, [orders, activeOrders, filter, selectedTable]);

  const openCheckout = (order: ShopOrder) => {
    setCheckoutOrder(order);
    setCashReceived('');
  };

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
                  {k === 'active' ? `กำลังทำ / รอจ่าย (${activeOrders.length})` : 'จ่ายแล้ว'}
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
              <span className="tabular-nums opacity-80">฿{formatBaht(sum)}</span>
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
              return (
                <motion.li
                  key={order.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  className="card-craft rounded-[26px] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {order.status === 'new' && <LivePulse color="bg-terra" />}
                        <span className="text-base font-bold text-ink">
                          #{order.orderNumber} · {order.tableLabel}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        เวลา {formatShortTime(order.createdAt)}
                        {order.paymentMethod
                          ? ` · ${order.paymentMethod === 'transfer' ? 'โอนเงิน' : 'เงินสด'}`
                          : ''}
                      </p>
                    </div>
                    <p className="tabular-nums text-xl font-bold text-forest">
                      ฿{formatBaht(order.total)}
                    </p>
                  </div>

                  <ul className="mt-3 space-y-1 border-y border-line py-2.5 text-sm">
                    {order.items.map((i, idx) => (
                      <li key={`${order.id}-${idx}`} className="flex justify-between gap-2">
                        <span className="text-ink">
                          <strong className="tabular-nums text-forest">{i.qty}×</strong> {i.name}
                        </span>
                        <span className="tabular-nums text-ink-muted">
                          ฿{formatBaht(i.price * i.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.customerNote && (
                    <p className="mt-2 rounded-xl bg-amber-soft px-3 py-1.5 text-xs font-medium text-amber-deep">
                      หมายเหตุ: {order.customerNote}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {order.status === 'new' && (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        onClick={() => onChangeStatus(order.id, 'cooking')}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-soft px-3 text-sm font-bold text-amber-deep"
                      >
                        <ChefHat className="h-4 w-4" />
                        รับทำออเดอร์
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
                        เสิร์ฟแล้ว
                      </motion.button>
                    )}
                    {(order.status === 'new' ||
                      order.status === 'cooking' ||
                      order.status === 'served') && (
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
                    <button
                      type="button"
                      onClick={() => onDeleteOrder(order.id)}
                      aria-label={`ลบออเดอร์ #${order.orderNumber}`}
                      className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-line text-ink-muted hover:text-terra"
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

      {/* Smart Checkout Sheet with Cash Change Calculator */}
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
            <div className="rounded-2xl bg-forest-soft p-4 text-center">
              <p className="text-xs font-semibold text-forest">ยอดต้องชำระทั้งหมด</p>
              <p className="tabular-nums mt-0.5 text-4xl font-bold text-forest">
                ฿{formatBaht(checkoutOrder.total)}
              </p>
            </div>

            <div>
              <label htmlFor="cash-received" className="mb-1.5 block text-sm font-semibold text-ink">
                เครื่องคิดเงินทอน (ใส่เงินสดที่ลูกค้าให้มา)
              </label>
              <input
                id="cash-received"
                type="number"
                inputMode="decimal"
                placeholder={`เช่น ${checkoutOrder.total}`}
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                className="tabular-nums min-h-[52px] w-full rounded-2xl border border-line bg-paper px-4 text-2xl font-bold text-ink outline-none focus:border-forest"
              />
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCashReceived(String(checkoutOrder.total))}
                  className="min-h-[40px] rounded-xl border border-line bg-paper text-xs font-bold text-forest"
                >
                  พอดี
                </button>
                {QUICK_CASH_BILLS.map((bill) => (
                  <button
                    key={bill}
                    type="button"
                    onClick={() => setCashReceived(String(bill))}
                    className="min-h-[40px] rounded-xl border border-line bg-paper text-xs font-bold text-ink"
                  >
                    ฿{bill}
                  </button>
                ))}
              </div>

              {cashNum > 0 && (
                <div
                  className={`mt-3 rounded-2xl px-4 py-3 text-center ${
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
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => {
                  onMarkPaid(checkoutOrder.id, 'cash');
                  setCheckoutOrder(null);
                }}
                className="flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl bg-forest text-base font-bold text-white"
              >
                <Banknote className="h-5 w-5" />
                รับเงินสด
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => {
                  onMarkPaid(checkoutOrder.id, 'transfer');
                  setCheckoutOrder(null);
                }}
                className="flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl bg-ink text-base font-bold text-white"
              >
                <SmartphoneNfc className="h-5 w-5" />
                รับเงินโอน
              </motion.button>
            </div>
          </div>
        )}
      </SpringSheet>
    </div>
  );
}
