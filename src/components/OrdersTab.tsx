import { useMemo, useState } from 'react';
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

  const visible = useMemo(() => {
    return orders.filter((o) =>
      filter === 'active'
        ? o.status === 'new' || o.status === 'cooking' || o.status === 'served'
        : o.status === 'paid' || o.status === 'cancelled'
    );
  }, [orders, filter]);

  const activeCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'cooking' || o.status === 'served'
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-2 rounded-2xl border border-line bg-surface p-1 text-xs font-bold">
          <button
            type="button"
            aria-pressed={filter === 'active'}
            onClick={() => setFilter('active')}
            className={`min-h-[42px] rounded-xl ${
              filter === 'active' ? 'bg-forest text-white' : 'text-ink-muted'
            }`}
          >
            กำลังทำ / รอจ่าย ({activeCount})
          </button>
          <button
            type="button"
            aria-pressed={filter === 'paid'}
            onClick={() => setFilter('paid')}
            className={`min-h-[42px] rounded-xl ${
              filter === 'paid' ? 'bg-ink text-white' : 'text-ink-muted'
            }`}
          >
            จ่ายแล้ว
          </button>
        </div>
        {voiceEnabled && (
          <button
            type="button"
            onClick={onTestVoice}
            aria-label="ทดสอบเสียงแจ้งเตือนรับเงิน"
            className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl border border-line bg-surface text-forest"
          >
            <Volume2 className="h-5 w-5" />
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <section className="rounded-3xl border border-line bg-surface p-8 text-center">
          <p className="text-base font-bold text-ink">
            {filter === 'active' ? 'ยังไม่มีออเดอร์เข้าตอนนี้' : 'ยังไม่มีออเดอร์ที่ชำระแล้ว'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            ไปที่แท็บ “เมนู/QR” เพื่อเพิ่มเมนูและสร้าง QR ประจำโต๊ะ หรือกดลองสั่งมุมลูกค้าด้านล่าง
          </p>
          {filter === 'active' && (
            <button
              type="button"
              onClick={() => onOpenCustomerPreview('โต๊ะ 1')}
              className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-forest px-4 text-sm font-bold text-white"
            >
              <ExternalLink className="h-4 w-4" />
              ลองสั่งแบบลูกค้า (โต๊ะ 1)
            </button>
          )}
        </section>
      ) : (
        <ul className="space-y-3">
          {visible.map((order) => {
            const meta = STATUS_META[order.status];
            return (
              <li key={order.id} className="rounded-3xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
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
                  <p className="tabular-nums text-lg font-bold text-forest">
                    ฿{formatBaht(order.total)}
                  </p>
                </div>

                <ul className="mt-3 space-y-1 border-y border-line py-2.5 text-sm">
                  {order.items.map((i, idx) => (
                    <li key={`${order.id}-${idx}`} className="flex justify-between gap-2">
                      <span className="text-ink">
                        {i.qty}× {i.name}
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
                    <button
                      type="button"
                      onClick={() => onChangeStatus(order.id, 'cooking')}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-soft px-3 text-sm font-bold text-amber-deep"
                    >
                      <ChefHat className="h-4 w-4" />
                      รับออเดอร์ / กำลังทำ
                    </button>
                  )}
                  {order.status === 'cooking' && (
                    <button
                      type="button"
                      onClick={() => onChangeStatus(order.id, 'served')}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest-soft px-3 text-sm font-bold text-forest"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      เสิร์ฟแล้ว
                    </button>
                  )}
                  {(order.status === 'new' ||
                    order.status === 'cooking' ||
                    order.status === 'served') && (
                    <>
                      <button
                        type="button"
                        onClick={() => onMarkPaid(order.id, 'cash')}
                        className="flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-xl bg-forest px-2.5 text-xs font-bold text-white"
                      >
                        <Banknote className="h-4 w-4" />
                        รับสด
                      </button>
                      <button
                        type="button"
                        onClick={() => onMarkPaid(order.id, 'transfer')}
                        className="flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-xl bg-ink px-2.5 text-xs font-bold text-white"
                      >
                        <SmartphoneNfc className="h-4 w-4" />
                        รับโอน
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteOrder(order.id)}
                    aria-label={`ลบออเดอร์ #${order.orderNumber}`}
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-line text-ink-muted hover:text-terra"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
