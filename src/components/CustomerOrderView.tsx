import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  LayoutGrid,
  List,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingCart,
  Star,
  X,
} from 'lucide-react';
import type { MenuItem, OrderItem } from '../lib/types';
import { formatBaht } from '../lib/storage';

interface CustomerOrderViewProps {
  shopName: string;
  tableLabel: string;
  menu: MenuItem[];
  onSubmitOrder: (items: OrderItem[], customerNote: string) => void;
  onServiceRequest?: (kind: 'call_staff' | 'request_bill') => void;
  onExit: () => void;
}

export function CustomerOrderView({
  shopName,
  tableLabel,
  menu,
  onSubmitOrder,
  onServiceRequest,
  onExit,
}: CustomerOrderViewProps) {
  const availableMenu = useMemo(() => menu.filter((m) => m.available), [menu]);
  const soldOutCount = useMemo(() => menu.length - availableMenu.length, [menu, availableMenu]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const m of availableMenu) set.add(m.category);
    return ['ทั้งหมด', ...Array.from(set)];
  }, [availableMenu]);

  const [selectedCat, setSelectedCat] = useState('ทั้งหมด');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serviceFeedback, setServiceFeedback] = useState<string | null>(null);

  // Deduplicated single menu list (avoids TabFlow POS's duplicate-card bug where recommended items appear twice!)
  const recommendedIds = useMemo(() => new Set(availableMenu.slice(0, 2).map((m) => m.id)), [availableMenu]);

  const visibleMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    return availableMenu.filter((m) => {
      const catOk = selectedCat === 'ทั้งหมด' || m.category === selectedCat;
      const qOk =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [availableMenu, selectedCat, search]);

  const cartItems: OrderItem[] = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const found = menu.find((m) => m.id === id);
        return found ? { menuItemId: id, name: found.name, price: found.price, qty } : null;
      })
      .filter((x): x is OrderItem => Boolean(x));
  }, [cart, menu]);

  const totalQty = cartItems.reduce((s, i) => s + i.qty, 0);
  const totalPrice = cartItems.reduce((s, i) => s + i.price * i.qty, 0);

  const changeQty = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const triggerService = (kind: 'call_staff' | 'request_bill') => {
    onServiceRequest?.(kind);
    setServiceFeedback(
      kind === 'call_staff'
        ? 'แจ้งเรียกพนักงานที่หน้าร้านให้แล้วครับ'
        : 'แจ้งขอเช็คบิลให้แล้วครับ กรุณารอสักครู่'
    );
    window.setTimeout(() => setServiceFeedback(null), 3200);
  };

  if (submitted) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-paper px-6 text-center">
        <CheckCircle2 className="h-16 w-16 text-forest" />
        <h1 className="mt-4 text-2xl font-bold text-ink">ส่งออเดอร์เรียบร้อย!</h1>
        <p className="mt-2 text-sm text-ink-muted">
          ร้าน <strong>{shopName}</strong> ได้รับออเดอร์ของ <strong>{tableLabel}</strong> แล้ว
        </p>
        <div className="mt-6 flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCart({});
              setNote('');
              setSubmitted(false);
            }}
            className="min-h-[50px] w-full rounded-2xl bg-forest text-base font-bold text-white"
          >
            สั่งอาหารเพิ่ม
          </button>
          {onServiceRequest && (
            <button
              type="button"
              onClick={() => triggerService('request_bill')}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface text-sm font-bold text-forest"
            >
              <ReceiptText className="h-4 w-4" />
              ขอเช็คบิล
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="min-h-[48px] w-full rounded-2xl border border-line bg-surface text-sm font-semibold text-ink"
          >
            กลับหน้าเจ้าของร้าน
          </button>
        </div>
        {serviceFeedback && (
          <p className="mt-4 rounded-xl bg-forest-soft px-4 py-2 text-xs font-bold text-forest">
            {serviceFeedback}
          </p>
        )}
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-paper pb-44">
      <header className="safe-top sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto max-w-md space-y-2.5 px-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-ink">{shopName}</h1>
              <p className="text-xs font-bold text-forest">
                {tableLabel} · สแกนสั่งเองไม่ต้องโหลดแอป
                {soldOutCount > 0 ? ` · ซ่อนของหมด ${soldOutCount} เมนู` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              หลังร้าน
            </button>
          </div>

          {/* Search bar + Grid/List toggle */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="อยากทานอะไรดี? ค้นหาเมนู"
                className="min-h-[42px] w-full rounded-xl border border-line bg-surface pr-8 pl-9 text-sm text-ink outline-none focus:border-forest"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex rounded-xl border border-line bg-surface p-0.5">
              <button
                type="button"
                aria-label="มุมมองตาราง"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`flex h-[36px] w-[36px] items-center justify-center rounded-lg ${
                  viewMode === 'grid' ? 'bg-forest text-white' : 'text-ink-muted'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="มุมมองรายการ"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`flex h-[36px] w-[36px] items-center justify-center rounded-lg ${
                  viewMode === 'list' ? 'bg-forest text-white' : 'text-ink-muted'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {categories.length > 2 && (
          <div className="no-scrollbar mx-auto flex max-w-md gap-2 overflow-x-auto px-4 pb-3">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={selectedCat === cat}
                onClick={() => setSelectedCat(cat)}
                className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold ${
                  selectedCat === cat
                    ? 'bg-forest text-white'
                    : 'border border-line bg-surface text-ink'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="mx-auto max-w-md space-y-3 px-4 pt-4">
        {serviceFeedback && (
          <div
            role="status"
            className="rounded-2xl border border-forest/20 bg-forest-soft px-4 py-2.5 text-center text-xs font-bold text-forest"
          >
            {serviceFeedback}
          </div>
        )}

        {visibleMenu.length === 0 ? (
          <section className="rounded-3xl border border-line bg-surface p-8 text-center">
            <p className="text-base font-bold text-ink">
              {search ? 'ไม่พบเมนูที่ค้นหา' : 'ยังไม่มีเมนูที่พร้อมขาย'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {search
                ? 'ลองพิมพ์คำอื่น หรือกดล้างคำค้นหา'
                : 'เจ้าของร้านสามารถเพิ่มเมนูพร้อมรูปได้ที่แท็บ “เมนู/QR”'}
            </p>
          </section>
        ) : viewMode === 'grid' ? (
          <ul className="grid grid-cols-2 gap-2.5">
            {visibleMenu.map((item) => {
              const qty = cart[item.id] || 0;
              const isRec = recommendedIds.has(item.id) && availableMenu.length >= 3;
              return (
                <li
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-line bg-surface"
                >
                  <div className="relative aspect-[4/3] w-full bg-surface-muted">
                    {item.imageDataUrl ? (
                      <img
                        src={item.imageDataUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xl font-bold text-forest">
                        {item.name.slice(0, 2)}
                      </div>
                    )}
                    {isRec && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-0.5 rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-bold text-amber-deep shadow-xs">
                        <Star className="h-2.5 w-2.5 fill-current" />
                        แนะนำ
                      </span>
                    )}
                    {qty > 0 && (
                      <span className="tabular-nums absolute top-2 right-2 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-forest px-1.5 text-xs font-bold text-white shadow">
                        {qty}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-2.5">
                    <div>
                      <p className="line-clamp-2 text-sm font-bold leading-snug text-ink">{item.name}</p>
                      {item.description && (
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-muted">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-1">
                      <span className="tabular-nums text-sm font-bold text-forest">
                        ฿{formatBaht(item.price)}
                      </span>
                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => changeQty(item.id, 1)}
                          aria-label={`เพิ่ม ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest text-white"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1 rounded-xl bg-paper p-0.5">
                          <button
                            type="button"
                            onClick={() => changeQty(item.id, -1)}
                            aria-label={`ลด ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface text-ink"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => changeQty(item.id, 1)}
                            aria-label={`เพิ่ม ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="space-y-2.5">
            {visibleMenu.map((item) => {
              const qty = cart[item.id] || 0;
              const isRec = recommendedIds.has(item.id) && availableMenu.length >= 3;
              return (
                <li key={item.id} className="flex gap-3 rounded-3xl border border-line bg-surface p-3">
                  {item.imageDataUrl ? (
                    <img
                      src={item.imageDataUrl}
                      alt={item.name}
                      className="h-20 w-20 shrink-0 rounded-2xl border border-line object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-surface-muted text-xl font-bold text-forest">
                      {item.name.slice(0, 2)}
                    </div>
                  )}

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-base font-bold text-ink">{item.name}</p>
                        {isRec && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-bold text-amber-deep">
                            <Star className="h-2.5 w-2.5 fill-current" />
                            แนะนำ
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="line-clamp-1 text-xs text-ink-muted">{item.description}</p>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="tabular-nums text-base font-bold text-forest">
                        ฿{formatBaht(item.price)}
                      </span>
                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => changeQty(item.id, 1)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-forest px-3 text-xs font-bold text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          เพิ่ม
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 rounded-xl bg-paper p-1">
                          <button
                            type="button"
                            onClick={() => changeQty(item.id, -1)}
                            aria-label={`ลด ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface text-ink"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="tabular-nums min-w-[20px] text-center text-sm font-bold text-ink">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeQty(item.id, 1)}
                            aria-label={`เพิ่ม ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest text-white"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {/* Smart bottom bar: Cart checkout when items added, else Call Staff / Request Bill */}
      <div className="safe-bottom fixed right-0 bottom-0 left-0 z-40 border-t border-line bg-surface p-3.5 shadow-2xl">
        <div className="mx-auto max-w-md space-y-2.5">
          {totalQty > 0 ? (
            <>
              <input
                type="text"
                placeholder="หมายเหตุถึงร้าน (เช่น ไม่ใส่ผัก, ขอเตาเพิ่ม)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-line bg-paper px-3.5 text-sm text-ink outline-none focus:border-forest"
              />
              <button
                type="button"
                onClick={() => {
                  onSubmitOrder(cartItems, note.trim());
                  setSubmitted(true);
                }}
                className="flex min-h-[52px] w-full items-center justify-between rounded-2xl bg-forest px-5 text-base font-bold text-white"
              >
                <span className="inline-flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  ส่งออเดอร์ ({totalQty} รายการ)
                </span>
                <span className="tabular-nums">฿{formatBaht(totalPrice)}</span>
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => triggerService('call_staff')}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-line bg-paper text-sm font-bold text-ink active:scale-[0.98]"
              >
                <BellRing className="h-4 w-4 text-terra" />
                เรียกพนักงาน
              </button>
              <button
                type="button"
                onClick={() => triggerService('request_bill')}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-line bg-forest-soft text-sm font-bold text-forest active:scale-[0.98]"
              >
                <ReceiptText className="h-4 w-4" />
                เช็คบิล
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
