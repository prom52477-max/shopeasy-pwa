import { useState } from 'react';
import { Check, Download, Lock, LogOut, Smartphone, Upload } from 'lucide-react';
import type { AppState, BillingConfig, FeatureFlags, ShopConfig } from '../lib/types';
import { FEATURE_LIST } from '../lib/shopPresets';
import { detectPromptPayType, sanitizePromptPayId } from '../lib/promptpay';
import { normalizeState } from '../lib/storage';

interface SettingsTabProps {
  shopName: string;
  isPro: boolean;
  features: FeatureFlags;
  shopPromptPay: ShopConfig;
  billing: BillingConfig;
  fullState: AppState;
  onSaveSettings: (patch: {
    shopName: string;
    shopPromptPay: ShopConfig;
    billing: BillingConfig;
  }) => void;
  onToggleFeature: (key: keyof FeatureFlags) => void;
  onImportState: (state: AppState) => void;
  onSwitchShop: () => void;
  onNotify: (msg: string) => void;
  onOpenInstall: () => void;
  onGoToBilling: () => void;
}

export function SettingsTab({
  shopName,
  isPro,
  features,
  shopPromptPay,
  billing,
  fullState,
  onSaveSettings,
  onToggleFeature,
  onImportState,
  onSwitchShop,
  onNotify,
  onOpenInstall,
  onGoToBilling,
}: SettingsTabProps) {
  const [nameInput, setNameInput] = useState(shopName);
  const [ppId, setPpId] = useState(shopPromptPay.promptPayId);
  const [accountName, setAccountName] = useState(shopPromptPay.accountName);
  const [monthlyPrice, setMonthlyPrice] = useState(String(billing.monthlyPrice));
  const [yearlyPrice, setYearlyPrice] = useState(String(billing.yearlyPrice));
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setError('กรุณาใส่ชื่อร้าน');
      return;
    }
    const cleanedId = sanitizePromptPayId(ppId);
    if (cleanedId && !detectPromptPayType(cleanedId)) {
      setError('เลขพร้อมเพย์ต้องเป็นเบอร์มือถือ 10 หลัก (ขึ้นต้น 0) หรือเลขบัตร/นิติบุคคล 13 หลัก');
      return;
    }
    const mPrice = Number(monthlyPrice);
    const yPrice = Number(yearlyPrice);
    if (!Number.isFinite(mPrice) || mPrice <= 0 || !Number.isFinite(yPrice) || yPrice <= 0) {
      setError('กรุณาใส่ราคาแพ็กเกจมากกว่า 0 บาท');
      return;
    }

    onSaveSettings({
      shopName: nameInput.trim(),
      shopPromptPay: {
        promptPayId: cleanedId,
        accountName: accountName.trim(),
      },
      billing: {
        monthlyPrice: mPrice,
        yearlyPrice: yPrice,
      },
    });
    setError('');
    setSaved(true);
    onNotify('บันทึกการตั้งค่าแล้ว');
    setTimeout(() => setSaved(false), 2500);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(fullState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shopeasy-${fullState.shopId.slice(0, 6)}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('ส่งออกไฟล์สำรองข้อมูลแล้ว');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const normalized = normalizeState(JSON.parse(String(reader.result)));
        if (normalized) {
          onImportState({ ...normalized, shopId: fullState.shopId });
          setNameInput(normalized.shopName);
          setPpId(normalized.shopPromptPay.promptPayId);
          setAccountName(normalized.shopPromptPay.accountName);
          setMonthlyPrice(String(normalized.billing.monthlyPrice));
          setYearlyPrice(String(normalized.billing.yearlyPrice));
          setError('');
          setSaved(true);
          onNotify('นำเข้าข้อมูลเรียบร้อยแล้ว');
          setTimeout(() => setSaved(false), 2500);
        } else {
          setError('ไฟล์สำรองข้อมูลไม่ถูกต้อง');
        }
      } catch {
        setError('อ่านไฟล์สำรองข้อมูลไม่สำเร็จ');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      {/* Switch Shop / Logout */}
      <section className="rounded-3xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-muted">กำลังจัดการร้าน</p>
            <p className="truncate text-base font-bold text-ink">{shopName}</p>
          </div>
          <button
            type="button"
            onClick={onSwitchShop}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-line bg-paper px-3.5 text-sm font-bold text-ink"
          >
            <LogOut className="h-4 w-4" />
            สลับร้าน
          </button>
        </div>
      </section>

      {/* Feature Toggles */}
      <section className="rounded-3xl border border-line bg-surface p-5">
        <h2 className="text-base font-bold text-ink">เลือกเปิด/ปิดฟีเจอร์เองได้</h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          ปรับได้ตลอดเวลา เมนูด้านล่างจะแสดงเฉพาะระบบที่คุณเลือกเปิดไว้
        </p>
        <div className="mt-3 space-y-1.5">
          {FEATURE_LIST.map((f) => {
            const on = features[f.key];
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={on}
                onClick={() => onToggleFeature(f.key)}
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
      </section>

      {/* PWA Install */}
      <section className="rounded-3xl border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">เพิ่มเป็นแอปบนหน้าจอหลัก</h2>
            <p className="mt-0.5 text-xs text-ink-muted">เปิดใช้งานเต็มจอจากมือถือได้ทันที ไม่ต้องโหลดไฟล์</p>
          </div>
          <button
            type="button"
            onClick={onOpenInstall}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-forest px-3.5 text-sm font-semibold text-white"
          >
            <Smartphone className="h-4 w-4" />
            วิธีเพิ่ม
          </button>
        </div>
      </section>

      {/* Shop & PromptPay Config */}
      <form onSubmit={handleSave} className="space-y-4 rounded-3xl border border-line bg-surface p-5" noValidate>
        <h2 className="text-base font-bold text-ink">ข้อมูลร้าน &amp; พร้อมเพย์ของร้าน</h2>

        <div>
          <label htmlFor="set-shop" className="mb-1 block text-sm font-semibold text-ink">
            ชื่อร้าน
          </label>
          <input
            id="set-shop"
            type="text"
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              if (error) setError('');
            }}
            className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-base text-ink outline-none focus:border-forest"
          />
        </div>

        <div>
          <label htmlFor="set-pp" className="mb-1 block text-sm font-semibold text-ink">
            เบอร์พร้อมเพย์ / เลข 13 หลัก (ใช้สร้าง QR ให้ลูกค้าสแกนจ่าย)
          </label>
          <input
            id="set-pp"
            type="tel"
            inputMode="numeric"
            placeholder="เช่น 0812345678"
            value={ppId}
            onChange={(e) => {
              setPpId(e.target.value);
              if (error) setError('');
            }}
            className="tabular-nums min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-base text-ink outline-none focus:border-forest"
          />
        </div>

        <div>
          <label htmlFor="set-acc" className="mb-1 block text-sm font-semibold text-ink">
            ชื่อบัญชีผู้รับเงิน
          </label>
          <input
            id="set-acc"
            type="text"
            placeholder="เช่น ร้านหมูกระทะหน้าซอย"
            value={accountName}
            onChange={(e) => {
              setAccountName(e.target.value);
              if (error) setError('');
            }}
            className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-base text-ink outline-none focus:border-forest"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-line pt-4">
          <div>
            <label htmlFor="set-mprice" className="mb-1 block text-xs font-semibold text-ink-muted">
              แพ็กเกจรายเดือน (฿)
            </label>
            <input
              id="set-mprice"
              type="number"
              inputMode="numeric"
              min="1"
              value={monthlyPrice}
              onChange={(e) => {
                setMonthlyPrice(e.target.value);
                if (error) setError('');
              }}
              className="tabular-nums min-h-[46px] w-full rounded-2xl border border-line bg-paper px-3 text-base text-ink outline-none focus:border-forest"
            />
          </div>
          <div>
            <label htmlFor="set-yprice" className="mb-1 block text-xs font-semibold text-ink-muted">
              แพ็กเกจรายปี (฿)
            </label>
            <input
              id="set-yprice"
              type="number"
              inputMode="numeric"
              min="1"
              value={yearlyPrice}
              onChange={(e) => {
                setYearlyPrice(e.target.value);
                if (error) setError('');
              }}
              className="tabular-nums min-h-[46px] w-full rounded-2xl border border-line bg-paper px-3 text-base text-ink outline-none focus:border-forest"
            />
          </div>
        </div>

        {error && <p role="alert" className="text-sm font-medium text-terra">{error}</p>}
        {saved && (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest">
            <Check className="h-4 w-4" /> บันทึกการตั้งค่าเรียบร้อยแล้ว
          </p>
        )}

        <button
          type="submit"
          className="min-h-[50px] w-full rounded-2xl bg-forest text-base font-bold text-white active:scale-[0.99]"
        >
          บันทึกการตั้งค่า
        </button>
      </form>

      {/* Backup */}
      <section className="rounded-3xl border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">สำรอง / ย้ายเครื่อง</h2>
          {!isPro && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2.5 py-0.5 text-xs font-bold text-amber-deep">
              <Lock className="h-3 w-3" /> Pro
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          ข้อมูลบันทึกแยกเฉพาะร้านนี้บนเครื่อง สามารถสำรองเป็นไฟล์เก็บไว้ได้
        </p>
        {isPro ? (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-line bg-paper text-sm font-semibold text-ink"
            >
              <Download className="h-4 w-4" />
              สำรองข้อมูล
            </button>
            <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-paper text-sm font-semibold text-ink">
              <Upload className="h-4 w-4" />
              นำเข้าข้อมูล
              <input type="file" accept="application/json" onChange={handleImport} className="sr-only" />
            </label>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onNotify('สำรองและย้ายข้อมูลเป็นฟีเจอร์ Pro');
              onGoToBilling();
            }}
            className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-amber-deep/25 bg-amber-soft text-sm font-bold text-amber-deep"
          >
            <Lock className="h-4 w-4" />
            ปลดล็อกสำรองข้อมูล (Pro)
          </button>
        )}
      </section>
    </div>
  );
}
