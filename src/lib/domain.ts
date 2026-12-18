// Fungsi murni dari Fokus_Backend/lib/domain.ts (tanpa efek samping).
// Aturan ini juga ada di SQL (bill_total) - server tetap yang memutuskan angka akhir.
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const rupiah = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID');

/**
 * Tarif/biaya yang dipakai untuk menghitung tagihan.
 * Default = layanan 5% + PB1 10% (sama dengan pengaturan bawaan warung).
 */
export type BillOptions = {
  enableService?: boolean;
  serviceRate?: number;
  enableTax?: boolean;
  taxRate?: number;
  roundingRule?: 'none' | '100' | '500' | '1000';
};

export const serviceRateOf = (o: BillOptions = {}) =>
  (o.enableService ?? true) ? (o.serviceRate ?? 5) / 100 : 0;
export const taxRateOf = (o: BillOptions = {}) =>
  (o.enableTax ?? true) ? (o.taxRate ?? 10) / 100 : 0;

/** Layanan 5% dari subtotal, PB1 10% dari (subtotal + layanan). */
export const bill = (subtotal: number, opts: BillOptions = {}) => {
  const service = Math.round(subtotal * serviceRateOf(opts));
  const tax = Math.round((subtotal + service) * taxRateOf(opts));
  let total = subtotal + service + tax;
  if (opts.roundingRule === '100') total = Math.ceil(total / 100) * 100;
  else if (opts.roundingRule === '500') total = Math.round(total / 500) * 500;
  else if (opts.roundingRule === '1000') total = Math.ceil(total / 1000) * 1000;
  return { subtotal, service, tax, total };
};
/**
 * Pecah sisa pembayaran (biaya) menjadi layanan + pajak.
 * Dipakai untuk menyusun ulang struk riwayat: tabel `payments` hanya menyimpan
 * total, jadi sisanya (total - subtotal item) dipecah pakai tarif pajak yang berlaku.
 */
export const splitFees = (total: number, subtotal: number, opts: BillOptions = {}) => {
  const fees = Math.max(0, total - subtotal);
  if (fees === 0) return { service: 0, tax: 0 };
  const tRate = taxRateOf(opts);
  const service = Math.min(fees, Math.max(0, Math.round((fees - subtotal * tRate) / (1 + tRate))));
  return { service, tax: Math.max(0, total - subtotal - service) };
};

export const changeDue = (received: number, total: number) => Math.max(0, received - total);

export const NON_LIVE_ORDER_STATUSES = new Set(['draft', 'cancelled', 'pending', 'pending_confirmation']);
export const isLiveOrderStatus = (status?: string | null) => !NON_LIVE_ORDER_STATUSES.has(String(status ?? ''));

export const validateCashPayment = (
  received: number | undefined,
  total: number,
): { ok: true; change: number } | { ok: false; shortfall: number } => {
  if (typeof received !== 'number' || !Number.isFinite(received) || !Number.isFinite(total) || total <= 0) {
    return { ok: false, shortfall: Math.max(0, total || 0) };
  }
  if (received < total) {
    return { ok: false, shortfall: total - received };
  }
  return { ok: true, change: received - total };
};

export const padTableNumber = (n: number | string) => {
  const num = typeof n === 'number' ? n : parseInt(String(n), 10);
  if (isNaN(num) || num < 0) return '--';
  if (num === 0) return '00';
  return String(num).padStart(2, '0');
};

/**
 * Label antrean bawa pulang berikutnya dari semua label yang sudah terpakai.
 * Angka diambil dari digit pada label (mis. "Antrean 07" -> 7), lalu +1.
 * Dipakai bersama sesi aktif dan pembayaran hari ini agar nomor tidak terulang.
 */
export const nextTakeawayQueueLabel = (usedLabels: (string | null | undefined)[]) => {
  const maxNum = usedLabels.reduce((max, raw) => {
    const n = parseInt(String(raw ?? '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 0);
  return `Antrean ${String(maxNum + 1).padStart(2, '0')}`;
};

export const escapeCsvCell = (value: unknown): string => {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const canSendReceiptViaWhatsApp = (role?: string | null): boolean => role === 'owner';

export const buildWhatsAppShareUrl = (text: string): string =>
  `https://wa.me/?text=${encodeURIComponent(text)}`;

export const isWhatsAppReceiptPending = (
  paymentId: number | undefined,
  sentIds: ReadonlySet<number>,
): boolean => typeof paymentId === 'number' && Number.isFinite(paymentId) && !sentIds.has(paymentId);

export const normalizeVoidReason = (value: unknown): string | null => {
  const reason = typeof value === 'string' ? value.trim() : '';
  return reason.length >= 3 && reason.length <= 200 ? reason : null;
};

export const NEXT: Record<string, string> = { submitted: 'preparing', preparing: 'ready', ready: 'served' };
export const LABEL: Record<string, string> = { submitted: 'Terkirim', preparing: 'Diproses', ready: 'Siap diantar', served: 'Disajikan' };
export const itemsSubtotal = (items: { unit_price: number; quantity: number }[]) => sum(items.map((i) => i.unit_price * i.quantity));

export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
export const subtotalOf = (total: number, opts: BillOptions = {}) =>
  Math.round(total / ((1 + serviceRateOf(opts)) * (1 + taxRateOf(opts)))); // balikan dari layanan + PB1
export const toCsv = (rows: any[]) =>
  ['Pesanan,Waktu,Meja,Sumber,Metode,Subtotal,Layanan+PB1,Total',
    ...rows.map((r) => [r.no, r.at, r.table, r.src, r.method, r.subtotal, r.total - r.subtotal, r.total].map(escapeCsvCell).join(','))].join('\n');

const SAFE_RASTER_DATA_URI = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const SAFE_RELATIVE_IMAGE_PATH = /^\/(?!\/)[^\s"'<>]+$/;

export const sanitizeImageUrl = (raw?: string | null): string => {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (SAFE_RELATIVE_IMAGE_PATH.test(trimmed)) return trimmed;
  if (SAFE_RASTER_DATA_URI.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
};

const RAW_ERROR_PATTERN =
  /relation\s+"|column\s+"|violates\s+|PGRST\d+|syntax error|duplicate key|jwt|permission denied for|stack:/i;

export const safeErrorMessage = (
  raw: unknown,
  fallback = 'Terjadi kendala. Coba lagi beberapa saat.',
): string => {
  const msg =
    typeof raw === 'string'
      ? raw
      : raw instanceof Error
        ? raw.message
        : raw && typeof raw === 'object' && 'message' in raw && typeof (raw as { message?: unknown }).message === 'string'
          ? (raw as { message: string }).message
          : '';
  const trimmed = msg.trim();
  if (!trimmed || trimmed.length > 180 || RAW_ERROR_PATTERN.test(trimmed)) {
    return fallback;
  }
  return trimmed;
};
