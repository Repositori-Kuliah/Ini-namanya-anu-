import type { BillItem, StoreSettings, TransactionRecord } from '../pos/types';
import type { ReceiptCharge, ReceiptData, ReceiptRow } from './escpos/types';
import { formatReceiptDate } from './escpos/format';

export const STORE_NAME = 'RAWON GUSTI';
export const STORE_ADDRESS = [
  'Ruko Sentra',
  'Jl. Taman Internasional No. A5',
  'Sambikerep, Surabaya',
  'Telp: +62 812-4890-7556',
];
const PAYMENT_LABEL: Record<string, string> = {
  tunai: 'TUNAI',
  qris: 'QRIS',
  debit: 'DEBIT',
  split: 'SPLIT',
};

export function buildReceiptData(
  bill: BillItem,
  storeSettings?: Partial<StoreSettings>,
): ReceiptData {
  const tableDigits = String(bill.tableNumber).replace(/[^0-9]/g, '');
  const infoRows: ReceiptRow[] = [
    { label: 'Waktu', value: bill.paidAtTime || formatReceiptDate(new Date()) },
    { label: 'No. Bill', value: bill.billNumber },
  ];
  if (bill.isTakeaway) {
    infoRows.push(
      { label: 'Layanan', value: 'BAWA PULANG' },
      { label: 'No. Antrean', value: String(bill.takeawayQueue || bill.tableNumber) },
    );
  } else {
    infoRows.push({ label: 'Meja', value: tableDigits ? tableDigits.padStart(2, '0') : String(bill.tableNumber) });
  }
  infoRows.push({ label: 'Pelanggan', value: bill.customerName || 'Tamu' });

  const charges: ReceiptCharge[] = [];
  if (bill.serviceFee > 0) {
    charges.push({
      label: `${storeSettings?.serviceChargeName || 'Layanan'} ${storeSettings?.serviceChargeRate ?? 5}%`,
      amount: bill.serviceFee,
    });
  }
  if (bill.tax > 0) {
    charges.push({
      label: `${storeSettings?.taxName || 'PB1'} ${storeSettings?.taxRate ?? 10}%`,
      amount: bill.tax,
    });
  }

  return {
    storeName: STORE_NAME,
    addressLines: STORE_ADDRESS,
    infoRows,
    items: bill.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.price,
      subtotal: item.price * item.quantity,
      notes: item.notes || undefined,
    })),
    subtotal: bill.subtotal,
    charges,
    total: bill.total,
    paymentLabel: PAYMENT_LABEL[bill.paymentMethod || 'tunai'] || 'TUNAI',
    amountPaid: bill.cashTendered || bill.total,
    changeAmount: bill.changeAmount || 0,
    footerLines: ['Terima kasih!', 'Atas kunjungan Anda'],
  };
}

/**
 * Rebuilds a bill-shaped receipt payload from report rows. Today's live
 * transactions already carry billData; report rows are reconstructed from the
 * compact transaction record so owners can still preview and share the receipt.
 */
export function billFromTransaction(trx: TransactionRecord): BillItem {
  if (trx.billData) return trx.billData;

  const methodMap: Record<string, BillItem['paymentMethod']> = {
    Tunai: 'tunai',
    QRIS: 'qris',
    'Kartu Debit': 'debit',
    'Split Payment': 'split',
  };
  const isTakeaway = trx.typeMeja === 'Bawa Pulang';
  const paymentMethod = methodMap[trx.method] || 'tunai';
  const items = trx.items?.length
    ? trx.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price,
      }))
    : [{ name: 'Pesanan Meja Restoran', quantity: 1, price: trx.subtotal }];
  const serviceFee =
    trx.total > trx.subtotal + trx.tax ? trx.total - trx.subtotal - trx.tax : 0;
  const paidDate = trx.at
    ? new Date(trx.at).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : '';

  return {
    id: trx.id,
    billNumber: trx.code.replace(/^#/, ''),
    tableNumber: isTakeaway ? 'Bawa Pulang' : trx.typeMeja.replace(/^Meja\s+/, ''),
    customerName: 'Pelanggan',
    guestCount: 1,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    items,
    subtotal: trx.subtotal,
    serviceFee,
    tax: trx.tax,
    total: trx.total,
    requestedAt: trx.time,
    elapsedMinutesAgo: 0,
    waiterName: trx.source,
    openedAtTime: `${trx.time} WIB`,
    status: 'lunas',
    paymentMethod,
    cashTendered: trx.total,
    changeAmount: 0,
    paidAtTime: `${paidDate} ${trx.time} WIB`.trim(),
    isTakeaway,
    takeawayQueue: isTakeaway ? 'Bawa Pulang' : undefined,
    orderType: isTakeaway ? 'takeaway' : 'dine_in',
  };
}
