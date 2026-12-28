import { useEffect } from 'react';
import { Share, PlusSquare, MoreVertical, Smartphone, CheckCircle2, X } from 'lucide-react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  canPrompt: boolean;
  onPromptInstall: () => Promise<void>;
  isStandalone: boolean;
}

export function InstallAppModal({
  open,
  onClose,
  canPrompt,
  onPromptInstall,
  isStandalone,
}: InstallAppModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-modal-title"
        className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="./icon-192.png"
              alt="ไอคอนสมุดร้านค้า"
              className="h-12 w-12 rounded-2xl border border-line"
            />
            <div>
              <h2 id="install-modal-title" className="text-lg font-bold text-ink">
                เพิ่มเป็นแอปบนหน้าจอ
              </h2>
              <p className="text-sm text-ink-muted">ไม่ต้องโหลดไฟล์ · เปิดเต็มจอได้ทันที</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างวิธีเพิ่มแอป"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-muted text-ink-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isStandalone ? (
          <div className="flex items-center gap-3 rounded-2xl bg-forest-soft p-4 text-forest">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <p className="text-sm font-medium">คุณเปิดใช้งานในโหมดแอปบนหน้าจออยู่แล้ว</p>
          </div>
        ) : (
          <div className="space-y-4">
            {canPrompt && (
              <button
                type="button"
                onClick={async () => {
                  await onPromptInstall();
                  onClose();
                }}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-forest px-4 text-base font-semibold text-white active:scale-[0.99]"
              >
                <Smartphone className="h-5 w-5" />
                เพิ่มลงหน้าจอหลักตอนนี้เลย
              </button>
            )}

            <div className="rounded-2xl border border-line bg-paper p-4">
              <p className="mb-2.5 text-sm font-bold text-ink">
                {isIOS ? 'วิธีทำบน iPhone / iPad (Safari)' : 'วิธีทำบน iPhone (Safari)'}
              </p>
              <ol className="space-y-2.5 text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                    1
                  </span>
                  <span className="flex flex-wrap items-center gap-1 pt-0.5">
                    กดปุ่ม <Share className="inline h-4 w-4 text-forest" /> <strong>แชร์</strong> ด้านล่างของ Safari
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                    2
                  </span>
                  <span className="flex flex-wrap items-center gap-1 pt-0.5">
                    เลื่อนลงแล้วเลือก <PlusSquare className="inline h-4 w-4 text-forest" />{' '}
                    <strong>เพิ่มไปยังหน้าจอโฮม</strong>
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                    3
                  </span>
                  <span className="pt-0.5">
                    กด <strong>เพิ่ม (Add)</strong> มุมขวาบน จะได้ไอคอนกดเปิดเหมือนแอปทันที
                  </span>
                </li>
              </ol>
            </div>

            {!canPrompt && (
              <div className="rounded-2xl border border-line bg-paper p-4">
                <p className="mb-2.5 text-sm font-bold text-ink">วิธีทำบน Android (Chrome)</p>
                <ol className="space-y-2 text-sm text-ink">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                      1
                    </span>
                    <span className="flex flex-wrap items-center gap-1 pt-0.5">
                      กดปุ่ม <MoreVertical className="inline h-4 w-4" /> มุมขวาบนของ Chrome
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                      2
                    </span>
                    <span className="pt-0.5">
                      เลือก <strong>เพิ่มลงในหน้าจอหลัก</strong> หรือ <strong>ติดตั้งแอป</strong>
                    </span>
                  </li>
                </ol>
              </div>
            )}

            <p className="text-xs leading-relaxed text-ink-muted">
              เพิ่มเป็น <strong>ไอคอนแอปเต็มจอ</strong> เปิดใช้งานได้เหมือนแอปทั่วไปโดยไม่ต้องดาวน์โหลดไฟล์จากสโตร์
              (หมายเหตุ: ไม่ใช่วิดเจ็ตโชว์ตัวเลขสดโดยไม่เปิดแอป)
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
