import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Plus,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { FeatureFlags, ShopSummary, ShopType } from '../lib/types';
import { FEATURE_LIST, SHOP_TYPE_PRESETS } from '../lib/shopPresets';

interface ShopPortalProps {
  shops: ShopSummary[];
  userEmail?: string | null;
  cloudBusy?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectShop: (shopId: string) => void;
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
  cloudBusy,
  onSignIn,
  onSignOut,
  onSelectShop,
  onDeleteShop,
  onCreateShop,
  onOpenInstall,
}: ShopPortalProps) {
  const [creating, setCreating] = useState(shops.length === 0);
  const [shopName, setShopName] = useState('');
  const [shopType, setShopType] = useState<ShopType>('restaurant');
  const [features, setFeatures] = useState<FeatureFlags>({
    ...SHOP_TYPE_PRESETS.restaurant.defaultFeatures,
  });
  const [tableCount, setTableCount] = useState(
    String(SHOP_TYPE_PRESETS.restaurant.defaultTableCount)
  );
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

  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-md flex-col justify-between px-4 py-6">
      <div className="space-y-5">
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
              <p className="text-xs text-ink-muted">แยกข้อมูลแต่ละร้าน · เลือกฟีเจอร์เองได้</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenInstall}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-forest-soft px-3 text-xs font-bold text-forest"
          >
            <Smartphone className="h-3.5 w-3.5" />
            ลงหน้าจอ
          </button>
        </div>

        {/* Google Cloud Sign-In Card */}
        <div className="card-craft flex items-center justify-between gap-3 rounded-2xl p-3.5">
          {userEmail ? (
            <>
              <div className="min-w-0">
                <p className="text-xs font-bold text-forest">ซิงค์คลาวด์ Firebase เปิดอยู่</p>
                <p className="truncate text-xs text-ink-muted">{userEmail}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[38px] shrink-0 rounded-xl border border-line bg-paper px-3 text-xs font-bold text-ink"
              >
                ออกจากระบบ
              </button>
            </>
          ) : (
            <>
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink">ซิงค์ข้ามเครื่อง &amp; QR โต๊ะจริง</p>
                <p className="text-xs text-ink-muted">ล็อกอิน Google เพื่อเก็บข้อมูลบน Firebase</p>
              </div>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={onSignIn}
                className="min-h-[40px] shrink-0 rounded-xl bg-forest px-3.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {cloudBusy ? 'กำลังเข้า...' : 'เข้าด้วย Google'}
              </button>
            </>
          )}
        </div>

        {/* Existing Shops Switcher */}
        {!creating && shops.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">เลือกร้านของคุณ</h2>
              <span className="text-xs font-medium text-ink-muted">{shops.length} ร้าน</span>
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
                        if (window.confirm(`ต้องการลบร้าน "${s.shopName}" และข้อมูลทั้งหมดของร้านนี้หรือไม่?`)) {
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
              <h2 className="text-xl font-bold text-ink">สร้างร้านของคุณ</h2>
              {shops.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="min-h-[38px] rounded-xl bg-surface-muted px-3 text-xs font-semibold text-ink"
                >
                  กลับไปเลือกร้าน
                </button>
              )}
            </div>

            <div>
              <label htmlFor="portal-shop-name" className="mb-1.5 block text-sm font-bold text-ink">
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
                          active ? 'bg-forest text-white' : 'bg-surface-muted text-ink-muted'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-ink">{preset.label}</span>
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
              <p className="mb-1.5 text-sm font-bold text-ink">3. เลือกเปิด/ปิดฟีเจอร์เองได้เลย</p>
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
                        <span className="block text-sm font-semibold text-ink">{f.label}</span>
                        <span className="block text-xs text-ink-muted">{f.description}</span>
                      </span>
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                          on ? 'border-forest bg-forest text-white' : 'border-line bg-paper text-transparent'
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
                <label htmlFor="portal-table-count" className="mb-1.5 block text-sm font-bold text-ink">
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

            {error && <p role="alert" className="text-sm font-medium text-terra">{error}</p>}

            <button
              type="submit"
              className="min-h-[54px] w-full rounded-2xl bg-forest text-base font-bold text-white shadow-sm active:scale-[0.99]"
            >
              เปิดใช้งานร้านนี้
            </button>
          </form>
        )}
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-ink-muted">
        ข้อมูลแยกเป็นอิสระตามแต่ละร้านบนเครื่องนี้ (โหมดไม่ต้องลงทะเบียน)
      </p>
    </main>
  );
}
