export type PromptPayType = 'mobile' | 'national_id' | 'ewallet';

export function sanitizePromptPayId(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function detectPromptPayType(digits: string): PromptPayType | null {
  if (/^0\d{9}$/.test(digits)) return 'mobile';
  if (/^\d{13}$/.test(digits)) return 'national_id';
  if (/^\d{15}$/.test(digits)) return 'ewallet';
  return null;
}

export function formatPromptPayId(raw: string): string {
  const d = sanitizePromptPayId(raw);
  if (d.length === 10) {
    return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  }
  if (d.length === 13) {
    return `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d.slice(12)}`;
  }
  return d;
}

function tlv(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, '0')}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Generates a real EMVCo Thai PromptPay QR payload (BOT standard) with CRC16-CCITT checksum.
 * Returns null if the receiver ID is invalid.
 */
export function buildPromptPayPayload(rawId: string, amount?: number): string | null {
  const digits = sanitizePromptPayId(rawId);
  const type = detectPromptPayType(digits);
  if (!type) return null;

  let targetTag = '';
  if (type === 'mobile') {
    const formatted = `0066${digits.slice(1)}`;
    targetTag = tlv('01', formatted);
  } else if (type === 'national_id') {
    targetTag = tlv('02', digits);
  } else {
    targetTag = tlv('03', digits);
  }

  const merchantAccount = tlv('29', tlv('00', 'A000000677010111') + targetTag);
  const hasAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0;

  let payload =
    tlv('00', '01') +
    tlv('01', hasAmount ? '12' : '11') +
    merchantAccount +
    tlv('58', 'TH') +
    tlv('53', '764');

  if (hasAmount) {
    payload += tlv('54', amount.toFixed(2));
  }

  const withCrcPrefix = `${payload}6304`;
  return `${withCrcPrefix}${crc16Ccitt(withCrcPrefix)}`;
}
