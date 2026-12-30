import { useMemo, useState } from 'react';
import { Banknote, Calculator, Percent, Scale, TrendingUp } from 'lucide-react';
import { formatBaht } from '../lib/storage';

type CalcTool = 'drawer' | 'price' | 'breakeven' | 'vat';

interface ShopCalculatorsProps {
  expectedCashNet: number;
}

const DENOMS = [
  { key: '1000', label: 'แบงก์ ฿1,000', value: 1000 },
  { key: '500', label: 'แบงก์ ฿500', value: 500 },
  { key: '100', label: 'แบงก์ ฿100', value: 100 },
  { key: '50', label: 'แบงก์ ฿50', value: 50 },
  { key: '20', label: 'แบงก์ ฿20', value: 20 },
  { key: '10', label: 'เหรียญ ฿10', value: 10 },
  { key: '5', label: 'เหรียญ ฿5', value: 5 },
  { key: '1', label: 'เหรียญ ฿1', value: 1 },
] as const;

const GP_PRESETS = [
  { label: 'หน้าร้าน (0%)', gp: 0 },
  { label: 'แอป 20%', gp: 20 },
  { label: 'แอป 30%', gp: 30 },
  { label: 'แอป 32%', gp: 32 },
];

export function ShopCalculators({ expectedCashNet }: ShopCalculatorsProps) {
  const [tool, setTool] = useState<CalcTool>('drawer');

  // 1) End-of-day Cash Drawer Counter
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [floatMoney, setFloatMoney] = useState('0');

  const drawerStats = useMemo(() => {
    const counted = DENOMS.reduce(
      (sum, d) => sum + (Math.max(0, Math.floor(Number(counts[d.key]) || 0)) * d.value),
      0
    );
    const startFloat = Math.max(0, Number(floatMoney) || 0);
    const realCashSales = counted - startFloat;
    const diff = realCashSales - expectedCashNet;
    return { counted, startFloat, realCashSales, diff };
  }, [counts, floatMoney, expectedCashNet]);

  // 2) Price & GP Margin Calculator
  const [cost, setCost] = useState('40');
  const [targetMargin, setTargetMargin] = useState('40');
  const [gpPct, setGpPct] = useState(0);

  const priceStats = useMemo(() => {
    const c = Math.max(0, Number(cost) || 0);
    const m = Math.min(89, Math.max(0, Number(targetMargin) || 0)) / 100;
    const gp = Math.min(60, Math.max(0, gpPct)) / 100;
    const shopPrice = c > 0 ? c / (1 - m) : 0;
    const deliveryPrice = shopPrice > 0 && gp < 1 ? shopPrice / (1 - gp) : shopPrice;
    const profitPerUnit = shopPrice - c;
    return { shopPrice, deliveryPrice, profitPerUnit };
  }, [cost, targetMargin, gpPct]);

  // 3) Break-Even Calculator
  const [fixedCost, setFixedCost] = useState('20000');
  const [avgSell, setAvgSell] = useState('100');
  const [avgUnitCost, setAvgUnitCost] = useState('55');

  const breakEvenStats = useMemo(() => {
    const fixed = Math.max(0, Number(fixedCost) || 0);
    const sell = Math.max(0, Number(avgSell) || 0);
    const unitC = Math.max(0, Number(avgUnitCost) || 0);
    const unitProfit = sell - unitC;
    if (fixed <= 0 || unitProfit <= 0) return { valid: false, perMonth: 0, perDay: 0, unitProfit };
    const perMonth = Math.ceil(fixed / unitProfit);
    const perDay = Math.ceil(perMonth / 30);
    return { valid: true, perMonth, perDay, unitProfit };
  }, [fixedCost, avgSell, avgUnitCost]);

  // 4) Discount & VAT 7% Calculator
  const [basePrice, setBasePrice] = useState('1000');
  const [discountPct, setDiscountPct] = useState('10');
  const [vatMode, setVatMode] = useState<'none' | 'add' | 'include'>('none');

  const vatStats = useMemo(() => {
    const price = Math.max(0, Number(basePrice) || 0);
    const discPct = Math.min(100, Math.max(0, Number(discountPct) || 0));
    const discountAmount = (price * discPct) / 100;
    const afterDiscount = Math.max(0, price - discountAmount);
    if (vatMode === 'add') {
      const vat = afterDiscount * 0.07;
      return { discountAmount, beforeVat: afterDiscount, vat, net: afterDiscount + vat };
    }
    if (vatMode === 'include') {
      const beforeVat = afterDiscount / 1.07;
      const vat = afterDiscount - beforeVat;
      return { discountAmount, beforeVat, vat, net: afterDiscount };
    }
    return { discountAmount, beforeVat: afterDiscount, vat: 0, net: afterDiscount };
  }, [basePrice, discountPct, vatMode]);

  return (
    <div className="space-y-4">
      {/* Tool Picker */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            { id: 'drawer', label: 'นับเงินในเก๊ะ', icon: Banknote },
            { id: 'price', label: 'ตั้งราคา & GP', icon: Calculator },
            { id: 'breakeven', label: 'หาจุดคุ้มทุน', icon: Scale },
            { id: 'vat', label: 'ส่วนลด / VAT', icon: Percent },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tool === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition ${
                active
                  ? 'border-forest bg-forest text-white shadow-xs'
                  : 'border-line bg-surface text-ink hover:bg-paper'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          );
        })}
      </div>

      {/* 1. End-of-Day Cash Drawer Counter */}
      {tool === 'drawer' && (
        <section className="card-craft space-y-4 rounded-2xl p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-ink">นับเงินในเก๊ะปิดร้าน</h3>
              <p className="text-xs text-ink-muted">
                ใส่จำนวนแบงก์และเหรียญที่มีจริง ระบบเทียบกับยอดเงินสดในสมุดให้ทันที
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCounts({});
                setFloatMoney('0');
              }}
              className="min-h-[34px] shrink-0 rounded-lg border border-line px-2.5 text-xs font-semibold text-ink-muted hover:text-ink"
            >
              ล้างเลข
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {DENOMS.map((d) => (
              <label key={d.key} className="block">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">{d.label}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="0"
                  value={counts[d.key] || ''}
                  onChange={(e) => setCounts((prev) => ({ ...prev, [d.key]: e.target.value }))}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-line bg-paper px-3 text-sm font-bold text-ink outline-none focus:border-forest"
                />
              </label>
            ))}
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              เงินทอนตั้งต้นตอนเปิดร้าน (บาท)
            </span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              value={floatMoney}
              onChange={(e) => setFloatMoney(e.target.value)}
              className="tabular-nums min-h-[42px] w-full rounded-xl border border-line bg-paper px-3 text-sm font-bold text-ink outline-none focus:border-forest"
            />
          </label>

          <div className="space-y-2 rounded-2xl bg-paper p-3.5 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">นับเงินสดได้ทั้งหมด</span>
              <span className="tabular-nums font-bold text-ink">
                ฿{formatBaht(drawerStats.counted)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">หักเงินทอนตั้งต้น</span>
              <span className="tabular-nums font-bold text-ink">
                -฿{formatBaht(drawerStats.startFloat)}
              </span>
            </div>
            <div className="flex justify-between border-t border-line pt-2">
              <span className="font-semibold text-ink">ยอดเงินสดที่ขายได้จริง</span>
              <span className="tabular-nums font-bold text-forest">
                ฿{formatBaht(drawerStats.realCashSales)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-ink-muted">ยอดเงินสดที่จดไว้ในระบบ</span>
              <span className="tabular-nums font-semibold text-ink">
                ฿{formatBaht(expectedCashNet)}
              </span>
            </div>
            <div
              className={`mt-1 rounded-xl px-3 py-2 text-center text-sm font-bold ${
                drawerStats.diff === 0
                  ? 'bg-forest-soft text-forest'
                  : drawerStats.diff > 0
                    ? 'bg-gold-soft text-amber-deep'
                    : 'bg-terra-soft text-terra'
              }`}
            >
              {drawerStats.diff === 0
                ? 'เงินในเก๊ะตรงพอดีเป๊ะ!'
                : drawerStats.diff > 0
                  ? `เงินเกิน ฿${formatBaht(drawerStats.diff)}`
                  : `เงินขาด ฿${formatBaht(Math.abs(drawerStats.diff))}`}
            </div>
          </div>
        </section>
      )}

      {/* 2. Price & Delivery GP Calculator */}
      {tool === 'price' && (
        <section className="card-craft space-y-4 rounded-2xl p-4">
          <div>
            <h3 className="text-base font-bold text-ink">ช่วยตั้งราคาขาย &amp; หักค่าแอป</h3>
            <p className="text-xs text-ink-muted">
              คิดให้ทันทีว่าต้องขายกี่บาทถึงจะได้กำไรตามที่ตั้งใจ ไม่โดนค่า GP แอปกินกำไรหมด
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">
                ต้นทุนต่อชิ้น/จาน (บาท)
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-base font-bold text-ink outline-none focus:border-forest"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">
                กำไรที่อยากได้ (%)
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={targetMargin}
                onChange={(e) => setTargetMargin(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-base font-bold text-ink outline-none focus:border-forest"
              />
            </label>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-ink-muted">ค่าธรรมเนียมแอปส่งอาหาร (GP)</p>
            <div className="flex flex-wrap gap-1.5">
              {GP_PRESETS.map((p) => (
                <button
                  key={p.gp}
                  type="button"
                  onClick={() => setGpPct(p.gp)}
                  className={`min-h-[36px] rounded-lg border px-3 text-xs font-bold ${
                    gpPct === p.gp
                      ? 'border-forest bg-forest text-white'
                      : 'border-line bg-paper text-ink'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-paper p-3.5 text-center">
              <p className="text-[11px] font-semibold text-ink-muted">ควรขายหน้าร้าน</p>
              <p className="tabular-nums mt-0.5 text-2xl font-bold text-ink">
                ฿{formatBaht(Math.ceil(priceStats.shopPrice))}
              </p>
              <p className="text-[11px] font-semibold text-forest">
                กำไร ฿{formatBaht(priceStats.profitPerUnit)}/ชิ้น
              </p>
            </div>
            <div className="rounded-2xl bg-forest-soft p-3.5 text-center">
              <p className="text-[11px] font-semibold text-forest">ควรตั้งราคาบนแอป</p>
              <p className="tabular-nums mt-0.5 text-2xl font-bold text-forest">
                ฿{formatBaht(Math.ceil(priceStats.deliveryPrice))}
              </p>
              <p className="text-[11px] text-forest">หลังหัก GP {gpPct}% ยังได้กำไรเท่าเดิม</p>
            </div>
          </div>
        </section>
      )}

      {/* 3. Break-Even Calculator */}
      {tool === 'breakeven' && (
        <section className="card-craft space-y-4 rounded-2xl p-4">
          <div>
            <h3 className="text-base font-bold text-ink">ต้องขายวันละกี่บิลถึงไม่ขาดทุน</h3>
            <p className="text-xs text-ink-muted">
              ใส่ค่าเช่า ค่าแรง ค่าไฟรายเดือน แล้วดูเป้าขั้นต่ำที่ร้านต้องขายให้ได้ทุกวัน
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">
                ค่าใช้จ่ายคงที่ต่อเดือน (ค่าเช่า + ค่าแรง + ค่าน้ำไฟ)
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={fixedCost}
                onChange={(e) => setFixedCost(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-base font-bold text-ink outline-none focus:border-forest"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">
                  ราคาขายเฉลี่ย/บิล
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={avgSell}
                  onChange={(e) => setAvgSell(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-base font-bold text-ink outline-none focus:border-forest"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">
                  ต้นทุนของเฉลี่ย/บิล
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={avgUnitCost}
                  onChange={(e) => setAvgUnitCost(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-base font-bold text-ink outline-none focus:border-forest"
                />
              </label>
            </div>
          </div>

          {breakEvenStats.valid ? (
            <div className="rounded-2xl bg-forest-soft p-4 text-center">
              <p className="inline-flex items-center gap-1 text-xs font-bold text-forest">
                <TrendingUp className="h-3.5 w-3.5" />
                กำไรต่อบิลเฉลี่ย ฿{formatBaht(breakEvenStats.unitProfit)}
              </p>
              <p className="tabular-nums mt-1 text-3xl font-bold text-forest">
                {breakEvenStats.perDay.toLocaleString('th-TH')} บิล / วัน
              </p>
              <p className="mt-0.5 text-xs text-forest">
                รวมเดือนละ {breakEvenStats.perMonth.toLocaleString('th-TH')} บิล จะพอดีทุน (ขายเกินนี้ = กำไร!)
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-terra-soft p-4 text-center text-xs font-bold text-terra">
              ราคาขายต้องมากกว่าราคาต้นทุน ถึงจะคำนวณจุดคุ้มทุนได้ครับ
            </div>
          )}
        </section>
      )}

      {/* 4. Discount & VAT 7% Calculator */}
      {tool === 'vat' && (
        <section className="card-craft space-y-4 rounded-2xl p-4">
          <div>
            <h3 className="text-base font-bold text-ink">คิดส่วนลด &amp; ภาษี VAT 7%</h3>
            <p className="text-xs text-ink-muted">ช่วยคิดยอดเก็บเงินลูกค้าตอนจัดโปรลดราคาหรือออกบิล</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">
                ราคาก่อนลด (บาท)
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-base font-bold text-ink outline-none focus:border-forest"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">ส่วนลด (%)</span>
              <input
                type="number"
                inputMode="decimal"
                value={discountPct}
                onChange={(e) => setDiscountPct(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-line bg-paper px-3 text-base font-bold text-ink outline-none focus:border-forest"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-paper p-1 text-xs font-bold">
            {(
              [
                { id: 'none', label: 'ไม่คิด VAT' },
                { id: 'add', label: 'บวก VAT 7%' },
                { id: 'include', label: 'ราคารวม VAT' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVatMode(opt.id)}
                className={`min-h-[38px] rounded-lg transition ${
                  vatMode === opt.id ? 'bg-forest text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 rounded-2xl bg-paper p-3.5 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">ส่วนลด</span>
              <span className="tabular-nums font-semibold text-terra">
                -฿{formatBaht(vatStats.discountAmount)}
              </span>
            </div>
            {vatMode !== 'none' && (
              <>
                <div className="flex justify-between">
                  <span className="text-ink-muted">ราคาก่อน VAT</span>
                  <span className="tabular-nums font-semibold text-ink">
                    ฿{formatBaht(vatStats.beforeVat)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">VAT 7%</span>
                  <span className="tabular-nums font-semibold text-ink">
                    ฿{formatBaht(vatStats.vat)}
                  </span>
                </div>
              </>
            )}
            <div className="flex items-baseline justify-between border-t border-line pt-2">
              <span className="font-bold text-ink">ยอดสุทธิที่เก็บลูกค้า</span>
              <span className="tabular-nums text-2xl font-bold text-forest">
                ฿{formatBaht(vatStats.net)}
              </span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
