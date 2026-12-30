import type { FeatureFlags, ShopType } from './types';

export const SHOP_TYPE_PRESETS: Record<
  ShopType,
  {
    label: string;
    shortLabel: string;
    description: string;
    defaultFeatures: FeatureFlags;
    defaultTableCount: number;
  }
> = {
  retail: {
    label: 'ร้านค้าทั่วไป / โชห่วย',
    shortLabel: 'ร้านทั่วไป',
    description: 'เน้นจดยอดขายแยกสด/โอน สรุปปิดร้าน และสมุดเงินเชื่อ',
    defaultFeatures: {
      menu: false,
      tableOrder: false,
      ledger: true,
      credit: true,
      voiceAlert: true,
      billing: true,
    },
    defaultTableCount: 0,
  },
  restaurant: {
    label: 'ร้านอาหาร / หมูกระทะ / คาเฟ่',
    shortLabel: 'ร้านอาหาร',
    description: 'มีเมนูพร้อมรูป ราคา QR สั่งจากโต๊ะ คิวออเดอร์ และเสียงแจ้งเตือนรับเงิน',
    defaultFeatures: {
      menu: true,
      tableOrder: true,
      ledger: true,
      credit: false,
      voiceAlert: true,
      billing: true,
    },
    defaultTableCount: 6,
  },
  online: {
    label: 'ร้านค้าออนไลน์ / รับออเดอร์ส่ง',
    shortLabel: 'ออนไลน์',
    description: 'รวมแค็ตตาล็อกรูปสินค้า รับออเดอร์พร้อมที่อยู่/หมายเหตุ และพร้อมเพย์ QR',
    defaultFeatures: {
      menu: true,
      tableOrder: true,
      ledger: true,
      credit: false,
      voiceAlert: true,
      billing: true,
    },
    defaultTableCount: 1,
  },
};

export const FEATURE_LIST: Array<{
  key: keyof FeatureFlags;
  label: string;
  description: string;
}> = [
  { key: 'menu', label: 'เมนู / สินค้าพร้อมรูป', description: 'เพิ่มรูป ชื่อเมนู ราคา และเปิด/ปิดสินค้าหมด' },
  { key: 'tableOrder', label: 'สั่งจากโต๊ะด้วย QR', description: 'สร้าง QR ประจำโต๊ะให้ลูกค้าสแกนสั่งเข้าคิวออเดอร์' },
  { key: 'ledger', label: 'จดรายรับ-รายจ่าย', description: 'แยกเงินสด/โอน และสรุปปิดร้านประจำวัน' },
  { key: 'credit', label: 'สมุดเงินเชื่อ (ลูกหนี้)', description: 'จดคนติดหนี้ รับชำระบางส่วน และ QR ทวงหนี้' },
  { key: 'voiceAlert', label: 'เสียงแจ้งเตือนรับเงิน', description: 'ส่งเสียงเตือนและอ่านยอดเป็นภาษาไทยเมื่อกดรับเงิน' },
  { key: 'billing', label: 'พร้อมเพย์ QR & แพ็กเกจ', description: 'สร้าง QR พร้อมเพย์มาตรฐานจริงและดูสถานะแพ็กเกจ' },
];

/**
 * Plays a pleasant chime (Web Audio API) followed by Thai spoken confirmation
 * when the shop confirms receiving a payment. Zero external API cost.
 */
export function playMoneyReceivedAlert(amount: number): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const notes = [587.33, 880]; // D5 -> A5
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.35);
      });
    }
  } catch {
    // Audio playback may be blocked by browser autoplay policy
  }

  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(`รับเงินเข้าแล้ว ${amount} บาท`);
      utter.lang = 'th-TH';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Speech synthesis unavailable
  }
}

/**
 * Distinct chime + Thai voice cue when a new QR order, staff call, or bill request arrives.
 */
export function playNewOrderAlert(
  tableLabel: string,
  kind: 'order' | 'call_staff' | 'request_bill' = 'order'
): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const pattern =
        kind === 'call_staff'
          ? [784, 784, 1046.5]
          : kind === 'request_bill'
          ? [659.25, 784, 987.77]
          : [523.25, 659.25, 783.99];
      pattern.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + i * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.11 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.11);
        osc.stop(ctx.currentTime + i * 0.11 + 0.26);
      });
    }
  } catch {
    // Audio playback may be blocked by browser autoplay policy
  }

  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const text =
        kind === 'call_staff'
          ? `${tableLabel} เรียกพนักงานครับ`
          : kind === 'request_bill'
          ? `${tableLabel} ขอเช็คบิลครับ`
          : `มีออเดอร์ใหม่จาก ${tableLabel}`;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'th-TH';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Speech synthesis unavailable
  }
}

/**
 * Compresses an uploaded image file to a tiny JPEG thumbnail (~10-20KB) so localStorage stays healthy.
 */
export function compressImageToDataUrl(file: File, maxSize = 360): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปไม่ถูกต้อง'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถย่อรูปภาพได้'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
