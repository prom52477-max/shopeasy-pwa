import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Download,
  ExternalLink,
  ImagePlus,
  Pencil,
  Plus,
  QrCode,
  Trash2,
  X,
} from 'lucide-react';
import type { MenuItem } from '../lib/types';
import { compressImageToDataUrl } from '../lib/shopPresets';
import { formatBaht } from '../lib/storage';

interface MenuTabProps {
  shopId: string;
  shopName: string;
  menu: MenuItem[];
  tableOrderEnabled: boolean;
  tableCount: number;
  onAddMenu: (item: Omit<MenuItem, 'id'>) => void;
  onUpdateMenu: (id: string, patch: Omit<MenuItem, 'id'>) => void;
  onDeleteMenu: (id: string) => void;
  onToggleAvailable: (id: string) => void;
  onUpdateTableCount: (count: number) => void;
  onOpenCustomerPreview: (tableLabel: string) => void;
  onNotify: (msg: string) => void;
}

export function MenuTab({
  shopId,
  shopName,
  menu,
  tableOrderEnabled,
  tableCount,
  onAddMenu,
  onUpdateMenu,
  onDeleteMenu,
  onToggleAvailable,
  onUpdateTableCount,
  onOpenCustomerPreview,
  onNotify,
}: MenuTabProps) {
  const [subTab, setSubTab] = useState<'menu' | 'qr'>('menu');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  const [selectedTable, setSelectedTable] = useState('โต๊ะ 1');
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  const tableLabels = useMemo(() => {
    const count = Math.max(1, tableCount || 1);
    return Array.from({ length: count }, (_, i) => `โต๊ะ ${i + 1}`);
  }, [tableCount]);

  useEffect(() => {
    if (!tableLabels.includes(selectedTable)) {
      setSelectedTable(tableLabels[0]);
    }
  }, [tableLabels, selectedTable]);

  const orderLink = useMemo(() => {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('mode', 'order');
    url.searchParams.set('shop', shopId);
    url.searchParams.set('table', selectedTable);
    return url.toString();
  }, [shopId, selectedTable]);

  useEffect(() => {
    let cancelled = false;
    if (subTab !== 'qr' || !tableOrderEnabled) return;
    QRCode.toDataURL(orderLink, {
      width: 300,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#113C2E', light: '#FFFFFF' },
    })
      .then((u) => {
        if (!cancelled) setQrUrl(u);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [orderLink, subTab, tableOrderEnabled]);

  useEffect(() => {
    if (!formOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [formOpen]);

  const openNew = () => {
    setEditingId(null);
    setName('');
    setPriceInput('');
    setCategory('');
    setDescription('');
    setImageDataUrl(undefined);
    setError('');
    setFormOpen(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setName(item.name);
    setPriceInput(String(item.price));
    setCategory(item.category);
    setDescription(item.description);
    setImageDataUrl(item.imageDataUrl);
    setError('');
    setFormOpen(true);
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพเท่านั้น');
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file, 360);
      setImageDataUrl(compressed);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ย่อรูปภาพไม่สำเร็จ');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('กรุณาใส่ชื่อเมนู/สินค้า');
      return;
    }
    const price = Number(priceInput.replace(/,/g, '').trim());
    if (!priceInput.trim() || !Number.isFinite(price) || price <= 0) {
      setError('กรุณาใส่ราคามากกว่า 0 บาท');
      return;
    }
    const payload: Omit<MenuItem, 'id'> = {
      name: name.trim(),
      price,
      category: category.trim() || 'เมนูหลัก',
      description: description.trim(),
      imageDataUrl,
      available: true,
    };
    if (editingId) {
      onUpdateMenu(editingId, payload);
      onNotify('แก้ไขเมนูแล้ว');
    } else {
      onAddMenu(payload);
      onNotify(`เพิ่มเมนู "${payload.name}" แล้ว`);
    }
    setFormOpen(false);
  };

  const handleSaveQr = () => {
    if (!qrUrl) return;
    const a = document.createElement('a');
    a.href = qrUrl;
    a.download = `qr-${selectedTable}.png`;
    a.click();
    onNotify(`บันทึกรูป QR ${selectedTable} แล้ว`);
  };

  return (
    <div className="space-y-4">
      {tableOrderEnabled && (
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-surface p-1">
          <button
            type="button"
            aria-pressed={subTab === 'menu'}
            onClick={() => setSubTab('menu')}
            className={`min-h-[44px] rounded-xl text-sm font-bold ${
              subTab === 'menu' ? 'bg-forest text-white' : 'text-ink-muted'
            }`}
          >
            เมนูพร้อมรูป ({menu.length})
          </button>
          <button
            type="button"
            aria-pressed={subTab === 'qr'}
            onClick={() => setSubTab('qr')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-sm font-bold ${
              subTab === 'qr' ? 'bg-forest text-white' : 'text-ink-muted'
            }`}
          >
            <QrCode className="h-4 w-4" />
            QR สั่งจากโต๊ะ
          </button>
        </div>
      )}

      {subTab === 'menu' ? (
        <>
          <button
            type="button"
            onClick={openNew}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-forest text-base font-bold text-white active:scale-[0.99]"
          >
            <Plus className="h-5 w-5" />
            เพิ่มเมนู / สินค้าใหม่
          </button>

          {menu.length === 0 ? (
            <section className="rounded-3xl border border-line bg-surface p-8 text-center">
              <p className="text-base font-bold text-ink">ยังไม่มีเมนูในร้าน</p>
              <p className="mt-1 text-sm text-ink-muted">
                กดปุ่มด้านบนเพื่อเพิ่มชื่อเมนู ราคา และรูปจริง (เช่น ชุดหมูกระทะ, น้ำ, ของเพิ่ม)
              </p>
            </section>
          ) : (
            <ul className="space-y-2.5">
              {menu.map((item) => (
                <li
                  key={item.id}
                  className={`flex gap-3 rounded-3xl border bg-surface p-3 ${
                    item.available ? 'border-line' : 'border-line opacity-65'
                  }`}
                >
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

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-base font-bold text-ink">{item.name}</p>
                        <p className="text-xs text-ink-muted">{item.category}</p>
                      </div>
                      <p className="tabular-nums shrink-0 text-base font-bold text-forest">
                        ฿{formatBaht(item.price)}
                      </p>
                    </div>
                    {item.description && (
                      <p className="mt-1 line-clamp-1 text-xs text-ink-muted">{item.description}</p>
                    )}

                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleAvailable(item.id)}
                        className={`min-h-[36px] rounded-xl px-2.5 text-xs font-bold ${
                          item.available
                            ? 'bg-forest-soft text-forest'
                            : 'bg-terra-soft text-terra'
                        }`}
                      >
                        {item.available ? 'พร้อมขาย' : 'ของหมด'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={`แก้ไข ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-ink-muted hover:text-ink"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMenu(item.id)}
                        aria-label={`ลบ ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-ink-muted hover:text-terra"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5">
          <div>
            <h2 className="text-lg font-bold text-ink">QR สั่งอาหารประจำโต๊ะ</h2>
            <p className="mt-1 text-xs text-ink-muted">
              เลือกลำดับโต๊ะเพื่อพิมพ์หรือบันทึกรูป QR วางที่โต๊ะ ลูกค้าสแกนแล้วเลือกเมนูส่งเข้าคิวออเดอร์ได้ทันที
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-paper p-3">
            <label htmlFor="table-total" className="text-sm font-semibold text-ink">
              จำนวนโต๊ะทั้งหมด
            </label>
            <input
              id="table-total"
              type="number"
              inputMode="numeric"
              min="1"
              max="99"
              value={tableCount || 1}
              onChange={(e) => onUpdateTableCount(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
              className="tabular-nums min-h-[42px] w-20 rounded-xl border border-line bg-surface text-center text-base font-bold text-ink outline-none focus:border-forest"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {tableLabels.map((lbl) => (
              <button
                key={lbl}
                type="button"
                aria-pressed={selectedTable === lbl}
                onClick={() => setSelectedTable(lbl)}
                className={`min-h-[40px] rounded-xl px-3.5 text-sm font-semibold ${
                  selectedTable === lbl
                    ? 'bg-forest text-white'
                    : 'border border-line bg-paper text-ink'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="mx-auto flex w-fit flex-col items-center rounded-2xl border border-line bg-white p-4 text-center">
            {qrUrl ? (
              <img src={qrUrl} alt={`QR สั่งอาหาร ${selectedTable}`} className="h-52 w-52" />
            ) : (
              <div className="flex h-52 w-52 items-center justify-center text-sm text-ink-muted">
                กำลังสร้าง QR...
              </div>
            )}
            <p className="mt-2 text-base font-bold text-ink">{shopName}</p>
            <p className="text-sm font-semibold text-forest">{selectedTable} — สแกนสั่งอาหาร</p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleSaveQr}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-line bg-paper text-sm font-bold text-ink"
            >
              <Download className="h-4 w-4" />
              บันทึกรูป QR
            </button>
            <button
              type="button"
              onClick={() => onOpenCustomerPreview(selectedTable)}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-forest text-sm font-bold text-white"
            >
              <ExternalLink className="h-4 w-4" />
              ลองมุมลูกค้า ({selectedTable})
            </button>
          </div>

          <p className="text-xs leading-relaxed text-ink-muted">
            หมายเหตุ: ตอนนี้ระบบเก็บออเดอร์ไว้บนเครื่อง/เบราว์เซอร์เดียวกัน หากต้องการให้ลูกค้าสแกนจากมือถือคนละเครื่องแล้วเด้งเข้าจอร้านทันที ต้องเชื่อมระบบฐานข้อมูลคลาวด์เพิ่ม
          </p>
        </section>
      )}

      {/* Add / Edit Menu Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-form-title"
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:rounded-3xl"
            noValidate
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 id="menu-form-title" className="text-lg font-bold text-ink">
                {editingId ? 'แก้ไขเมนู' : 'เพิ่มเมนู / สินค้า'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="ปิดหน้าต่าง"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-center gap-3">
                {imageDataUrl ? (
                  <img
                    src={imageDataUrl}
                    alt="ตัวอย่างรูปเมนู"
                    className="h-20 w-20 shrink-0 rounded-2xl border border-line object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-dashed border-line bg-paper text-ink-muted">
                    <ImagePlus className="h-6 w-6" />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-forest-soft px-3.5 text-sm font-semibold text-forest">
                    <ImagePlus className="h-4 w-4" />
                    {imageDataUrl ? 'เปลี่ยนรูป' : 'เลือกรูปเมนู'}
                    <input type="file" accept="image/*" onChange={handleImagePick} className="sr-only" />
                  </label>
                  {imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setImageDataUrl(undefined)}
                      className="block text-xs font-semibold text-terra"
                    >
                      ลบรูป
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="menu-name" className="mb-1 block text-sm font-semibold text-ink">
                  ชื่อเมนู / สินค้า *
                </label>
                <input
                  id="menu-name"
                  type="text"
                  placeholder="เช่น ชุดหมูกระทะใหญ่, น้ำแข็งถัง"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  autoFocus
                  className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-base text-ink outline-none focus:border-forest"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="menu-price" className="mb-1 block text-sm font-semibold text-ink">
                    ราคา (บาท) *
                  </label>
                  <input
                    id="menu-price"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    placeholder="เช่น 299"
                    value={priceInput}
                    onChange={(e) => {
                      setPriceInput(e.target.value);
                      if (error) setError('');
                    }}
                    className="tabular-nums min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-lg font-bold text-ink outline-none focus:border-forest"
                  />
                </div>
                <div>
                  <label htmlFor="menu-cat" className="mb-1 block text-sm font-semibold text-ink">
                    หมวดหมู่
                  </label>
                  <input
                    id="menu-cat"
                    type="text"
                    placeholder="เช่น ชุดหมูกระทะ"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-sm text-ink outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="menu-desc" className="mb-1 block text-sm font-semibold text-ink">
                  รายละเอียดสั้นๆ (ไม่บังคับ)
                </label>
                <input
                  id="menu-desc"
                  type="text"
                  placeholder="เช่น หมูสไลด์ สามชั้น ผักรวม วุ้นเส้น"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-[48px] w-full rounded-2xl border border-line bg-paper px-4 text-sm text-ink outline-none focus:border-forest"
                />
              </div>

              {error && <p role="alert" className="text-sm font-medium text-terra">{error}</p>}

              <button
                type="submit"
                className="min-h-[52px] w-full rounded-2xl bg-forest text-base font-bold text-white"
              >
                {editingId ? 'บันทึกการแก้ไข' : 'เพิ่มลงเมนู'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
