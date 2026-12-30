import { useState } from 'react';
import {
  Check,
  ChefHat,
  ChevronRight,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { FeatureFlags, ShopSummary, ShopType } from '../lib/types';
import { FEATURE_LIST, SHOP_TYPE_PRESETS } from '../lib/shopPresets';

type PortalRole = 'owner' | 'kitchen' | 'customer';

interface ShopPortalProps {
  shops: ShopSummary[];
  userEmail?: string | null;
  isPlatformAdmin?: boolean;
  announcement?: string;
  cloudBusy?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectShop: (shopId: string) => void;
  onEnterKitchen: (shopId: string) => void;
  onEnterCustomer: (shopId: string, tableLabel: string) => void;
  onEnterPlatformAdmin?: () => void;
  onDeleteShop: (shopId: string) => void;
  onCreateShop: (opts: {
    shopName: string;
    shopType: ShopType;
    features: FeatureFlags;
    tableCount: number;
  }) => void;
  onOpenInstall: () => void;
}

const TYPE_ICONS: Record<ShopType, typeof Store> = {
  retail: Store,
  restaurant: UtensilsCrossed,
  online: ShoppingBag,
};

export function ShopPortal({
  shops,
  userEmail,
  isPlatformAdmin = false,
  announcement,
  cloudBusy,
  onSignIn,
  onSignOut,
  onSelectShop,
  onEnterKitchen,
  onEnterCustomer,
  onEnterPlatformAdmin,
  onDeleteShop,
  onCreateShop,
  onOpenInstall,
}: ShopPortalProps) {
  const [role, setRole] = useState<PortalRole>('owner');
  const [creating, setCreating] = useState(shops.length === 0);
  const [shopName, setShopName] = useState('');
  const [shopType, setShopType] = useState<ShopType>('restaurant');
  const [features, setFeatures] = useState<FeatureFlags>({
    ...SHOP_TYPE_PRESETS.restaurant.defaultFeatures,
  });
  const [tableCount, setTableCount] = useState(
    String(SHOP_TYPE_PRESETS.restaurant.defaultTableCount)
  );
  const [customerTable, setCustomerTable] = useState('โต๊ะ 1');
  const [customerShopId, setCustomerShopId] = useState('');
  const [error, setError] = useState('');

  const pickType = (next: ShopType) => {
    setShopType(next);
    setFeatures({ ...SHOP_TYPE_PRESETS[next].defaultFeatures });
    setTableCount(String(SHOP_TYPE_PRESETS[next].defaultTableCount));
  };

  const toggleFeature = (key: keyof FeatureFlags) => {
    setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const name = shopName.trim();
    if (!name) {
      setError('กรุณาใส่ชื่อร้านก่อนสร้าง');
      return;
    }
    const anyOn = Object.values(features).some(Boolean);
    if (!anyOn) {
      setError('กรุณาเลือกอย่างน้อย 1 ฟีเจอร์');
      return;
    }
    const tc = Math.max(0, Math.min(99, Math.round(Number(tableCount) || 0)));
    onCreateShop({
      shopName: name,
      shopType,
      features,
      tableCount: features.tableOrder ? Math.max(1, tc) : 0,
    });
  };

  const handleCustomerOpen = (e: React.FormEvent) => {
    e.preventDefault();
    const id = customerShopId.trim() || shops[0]?.shopId;
    if (!id) {
      setError('กรุณากรอกรหัสร้าน (Shop ID) หรือสร้างร้านฝั่งแอดมินก่อน');
      return;
    }
    onEnterCustomer(id, customerTable.trim() || 'โต๊ะ 1');
  };

  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-md flex-col justify-between px-4 py-6">
      <div className="space-y-5">
        {/* Announcement Banner (configured from Platform Admin) */}
        {announcement && (
          <div className="rounded-2xl border border-gold/30 bg-gold-soft px-3.5 py-2.5 text-center text-xs font-bold text-amber-deep">
            {announcement}
          </div>
        )}

        {/* Brand */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="./icon-192.png"
              alt="สมุดร้านค้า"
              className="h-12 w-12 rounded-2xl border border-line shadow-sm"
            />
            <div>
              <h1 className="text-xl font-bold text-ink">สมุดร้านค้า</h1>
              <p className="text-xs text-ink-muted">ใช้งานง่าย · แยกข้อมูลร้านใครร้านมัน</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenInstall}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-forest-soft px-3 text-xs font-bold text-forest"
          >
            <Smartphone className="h-3.5 w-3.5" />
            ลงหน้าจอ
          </button>
        </div>

        {/* Dedicated Platform Super Admin Entry (strictly separate from Shop Owner Admin) */}
        {isPlatformAdmin && onEnterPlatformAdmin && (
          <button
            type="button"
            onClick={onEnterPlatformAdmin}
            className="flex w-full items-center justify-between gap-2 rounded-2xl bg-ink px-4 py-3 text-left text-white shadow-xs transition hover:opacity-95"
          >
            <span className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-emerald-300" />
              <span>
                <span className="block text-xs font-bold">หลังบ้านแอดมินของเว็บ</span>
                <span className="block text-[10px] text-white/75">
                  ตรวจสลิป · ตั้งค่าพร้อมเพย์รับเงินเว็บ · จัดการราคา
                </span>
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-white/80" />
          </button>
        )}

        {/* 3-Role Login / Entry Selector */}
        <section className="space-y-2">
          <p className="text-xs font-bold text-ink-muted">เลือกฝั่งที่ต้องการเข้าใช้งาน</p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'owner', label: 'แอดมิน / ร้าน', icon: ShieldCheck },
                { id: 'kitchen', label: 'ฝั่งครัว', icon: ChefHat },
                { id: 'customer', label: 'ฝั่งลูกค้า', icon: QrCode },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = role === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setRole(id);
                    setError('');
                  }}
                  className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition ${
                    active
                      ? 'border-forest bg-forest text-white shadow-sm'
                      : 'border-line bg-surface text-ink hover:bg-paper'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-xs font-bold">{label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ROLE: OWNER / ADMIN */}
        {role === 'owner' && (
          <div className="space-y-4">
            {/* Strict Login Gate when NOT signed in */}
            {!userEmail ? (
              <section className="card-craft space-y-4 rounded-3xl p-5 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-soft text-forest">
                  <ShieldCheck className="h-7 w-7" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-ink">เข้าสู่ระบบก่อนใช้งาน</h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    เพื่อความปลอดภัยและแยกข้อมูลของแต่ละร้านให้ชัดเจน ต้องล็อกอินด้วยบัญชีก่อนเข้าใช้งาน
                    <br />
                    <strong>ข้อมูลที่ไม่ได้ล็อกอินจะถูกล้างออกอัตโนมัติ</strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={onSignIn}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-forest text-sm font-bold text-white shadow-sm disabled:opacity-60"
                >
                  <ShieldCheck className="h-5 w-5" />
                  {cloudBusy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}
                </button>
              </section>
            ) : (
              <>
                <div className="card-craft flex items-center justify-between gap-2 rounded-2xl p-3.5">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-forest">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      ยืนยันตัวตนเจ้าของร้านแล้ว
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">{userEmail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="min-h-[36px] shrink-0 rounded-xl border border-line bg-paper px-3 text-xs font-bold text-ink"
                  >
                    ออกจากระบบ
                  </button>
                </div>

                {/* Existing Shops Switcher */}
                {!creating && shops.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-ink">เลือกร้านของคุณ (แอดมิน)</h2>
                      <span className="text-xs font-medium text-ink-muted">
                        {shops.length} ร้าน
                      </span>
                    </div>

                    <ul className="space-y-2.5">
                      {shops.map((s) => {
                        const Icon = TYPE_ICONS[s.shopType];
                        return (
                          <li
                            key={s.shopId}
                            className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-2"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectShop(s.shopId)}
                              className="flex min-h-[56px] flex-1 items-center gap-3 rounded-xl px-2 text-left active:bg-paper"
                            >
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest-soft text-forest">
                                <Icon className="h-5 w-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-base font-bold text-ink">
                                  {s.shopName}
                                </span>
                                <span className="block text-xs text-ink-muted">
                                  {SHOP_TYPE_PRESETS[s.shopType].shortLabel}
                                </span>
                              </span>
                              <ChevronRight className="h-5 w-5 text-ink-muted" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `ต้องการลบร้าน "${s.shopName}" และข้อมูลทั้งหมดของร้านนี้หรือไม่?`
                                  )
                                ) {
                                  onDeleteShop(s.shopId);
                                }
                              }}
                              aria-label={`ลบร้าน ${s.shopName}`}
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-terra-soft hover:text-terra"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>

                    <button
                      type="button"
                      onClick={() => {
                        setShopName('');
                        setError('');
                        setCreating(true);
                      }}
                      className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-forest text-base font-bold text-white"
                    >
                      <Plus className="h-5 w-5" />
                      สร้างร้านใหม่
                    </button>
                  </section>
                )}

                {/* Create New Shop Wizard */}
                {creating && (
                  <form onSubmit={handleCreate} className="space-y-4" noValidate>
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-bold text-ink">สร้างร้านของคุณ</h2>
                      {shops.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCreating(false)}
                          className="min-h-[36px] rounded-xl bg-surface-muted px-3 text-xs font-semibold text-ink"
                        >
                          กลับไปเลือกร้าน
                        </button>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="portal-shop-name"
                        className="mb-1.5 block text-sm font-bold text-ink"
                      >
                        1. ชื่อร้าน *
                      </label>
                      <input
                        id="portal-shop-name"
                        type="text"
                        placeholder="เช่น หมูกระทะหน้าซอย / ร้านป้าแดง"
                        value={shopName}
                        aria-invalid={Boolean(error)}
                        onChange={(e) => {
                          setShopName(e.target.value);
                          if (error) setError('');
                        }}
                        className="min-h-[52px] w-full rounded-2xl border border-line bg-surface px-4 text-base font-semibold text-ink outline-none focus:border-forest"
                      />
                    </div>

                    <div>
                      <p className="mb-1.5 text-sm font-bold text-ink">2. เลือกประเภทร้าน</p>
                      <div className="space-y-2">
                        {(['restaurant', 'retail', 'online'] as ShopType[]).map((t) => {
                          const preset = SHOP_TYPE_PRESETS[t];
                          const Icon = TYPE_ICONS[t];
                          const active = shopType === t;
                          return (
                            <button
                              key={t}
                              type="button"
                              aria-pressed={active}
                              onClick={() => pickType(t)}
                              className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                                active ? 'border-forest bg-forest-soft' : 'border-line bg-surface'
                              }`}
                            >
                              <span
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                  active
                                    ? 'bg-forest text-white'
                                    : 'bg-surface-muted text-ink-muted'
                                }`}
                              >
                                <Icon className="h-5 w-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-bold text-ink">
                                  {preset.label}
                                </span>
                                <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
                                  {preset.description}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 text-sm font-bold text-ink">
                        3. เลือกเปิด/ปิดฟีเจอร์เองได้เลย
                      </p>
                      <div className="space-y-2 rounded-2xl border border-line bg-surface p-3">
                        {FEATURE_LIST.map((f) => {
                          const on = features[f.key];
                          return (
                            <button
                              key={f.key}
                              type="button"
                              aria-pressed={on}
                              onClick={() => toggleFeature(f.key)}
                              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-paper"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-ink">
                                  {f.label}
                                </span>
                                <span className="block text-xs text-ink-muted">
                                  {f.description}
                                </span>
                              </span>
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                                  on
                                    ? 'border-forest bg-forest text-white'
                                    : 'border-line bg-paper text-transparent'
                                }`}
                              >
                                <Check className="h-4 w-4" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {features.tableOrder && (
                      <div>
                        <label
                          htmlFor="portal-table-count"
                          className="mb-1.5 block text-sm font-bold text-ink"
                        >
                          จำนวนโต๊ะสำหรับ QR สั่งอาหาร
                        </label>
                        <input
                          id="portal-table-count"
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="99"
                          value={tableCount}
                          onChange={(e) => setTableCount(e.target.value)}
                          className="tabular-nums min-h-[48px] w-full rounded-2xl border border-line bg-surface px-4 text-base font-bold text-ink outline-none focus:border-forest"
                        />
                      </div>
                    )}

                    {error && (
                      <p role="alert" className="text-sm font-medium text-terra">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="min-h-[54px] w-full rounded-2xl bg-forest text-base font-bold text-white shadow-sm active:scale-[0.99]"
                    >
                      เปิดใช้งานร้านนี้
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        )}

        {/* ROLE: KITCHEN DISPLAY (Restricted Staff View — requires owner sign-in) */}
        {role === 'kitchen' && (
          <section className="card-craft space-y-3 rounded-2xl p-4">
            <div className="flex items-start gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber-deep">
                <ChefHat className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">เข้าใช้งานฝั่งครัว (เฉพาะคิว)</h2>
                <p className="text-xs text-ink-muted">
                  เห็นเฉพาะรายการอาหาร เวลารอ (สีเตือน) และปุ่มกดเสร็จทั้งใบ —{' '}
                  <strong>ซ่อนยอดขาย สมุดหนี้ และตั้งค่าร้านทั้งหมด</strong>
                </p>
              </div>
            </div>

            {!userEmail ? (
              <div className="space-y-3 rounded-2xl bg-paper p-4 text-center">
                <p className="text-xs text-ink-muted">
                  ต้องให้เจ้าของร้านเข้าสู่ระบบ Google ก่อนเปิดใช้งานจอครัวครับ
                </p>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={onSignIn}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-forest text-xs font-bold text-white disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {cloudBusy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}
                </button>
              </div>
            ) : shops.length === 0 ? (
              <p className="rounded-xl bg-paper p-4 text-center text-xs text-ink-muted">
                ยังไม่มีร้านในบัญชีนี้ — สร้างร้านที่ฝั่ง “แอดมิน / ร้าน” ก่อนครับ
              </p>
            ) : (
              <ul className="space-y-2">
                {shops.map((s) => (
                  <li key={s.shopId}>
                    <button
                      type="button"
                      onClick={() => onEnterKitchen(s.shopId)}
                      className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 text-left hover:border-forest"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-ink">
                          เปิดจอครัว · {s.shopName}
                        </span>
                        <span className="block text-[11px] text-ink-muted">
                          พร้อมเสียงแจ้งเตือนออเดอร์เข้า &amp; เรียกพนักงาน
                        </span>
                      </span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-forest" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* ROLE: CUSTOMER QR ORDERING */}
        {role === 'customer' && (
          <form onSubmit={handleCustomerOpen} className="card-craft space-y-3 rounded-2xl p-4">
            <div className="flex items-start gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-soft text-forest">
                <QrCode className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">สั่งอาหารฝั่งลูกค้า</h2>
                <p className="text-xs text-ink-muted">
                  ไม่ต้องสมัครสมาชิกหรือโหลดแอป สแกน QR จากโต๊ะหรือเลือกโต๊ะด้านล่างได้เลย
                </p>
              </div>
            </div>

            {shops.length > 0 && (
              <div>
                <label
                  htmlFor="customer-shop-select"
                  className="mb-1 block text-xs font-bold text-ink"
                >
                  เลือกร้าน
                </label>
                <select
                  id="customer-shop-select"
                  value={customerShopId || shops[0].shopId}
                  onChange={(e) => setCustomerShopId(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-line bg-paper px-3 text-sm font-semibold text-ink outline-none focus:border-forest"
                >
                  {shops.map((s) => (
                    <option key={s.shopId} value={s.shopId}>
                      {s.shopName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="customer-table-label"
                className="mb-1 block text-xs font-bold text-ink"
              >
                หมายเลขโต๊ะ / จุดรับ
              </label>
              <input
                id="customer-table-label"
                type="text"
                value={customerTable}
                onChange={(e) => setCustomerTable(e.target.value)}
                placeholder="เช่น โต๊ะ 1"
                className="min-h-[46px] w-full rounded-xl border border-line bg-paper px-3.5 text-sm font-semibold text-ink outline-none focus:border-forest"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-terra">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-forest text-sm font-bold text-white"
            >
              <QrCode className="h-4 w-4" />
              เปิดหน้าเมนูสั่งอาหาร
            </button>
          </form>
        )}
      </div>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-ink-muted">
        เข้าสู่ระบบด้วย Google เพื่อความปลอดภัย แยกข้อมูลร้านใครร้านมัน
      </p>
    </main>
  );
}
