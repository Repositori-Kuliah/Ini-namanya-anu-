// Pemeriksaan alur uang Rawon Gusti (POS).
// Jalankan: npm test
//
// Modul yang diuji: src/lib/domain.ts (dipakai src/lib/report.ts,
// src/pos/context/AppContext.tsx, src/pos/components/PesananBaruView.tsx).
//
// Test yang GAGAL = bug nyata yang belum diperbaiki (lihat komentar di tiap test).
// Test yang LOLOS = aturan uang yang harus tetap dijaga.
//
// Setiap test yang menyalin angkarum dari komponen React mengutip file:baris
// asalnya. Kalau logika di sana berubah, perbarui angkarum di sini.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bill,
  buildWhatsAppShareUrl,
  canSendReceiptViaWhatsApp,
  escapeCsvCell,
  isLiveOrderStatus,
  isWhatsAppReceiptPending,
  normalizeVoidReason,
  itemsSubtotal,
  nextTakeawayQueueLabel,
  padTableNumber,
  sanitizeImageUrl,
  splitFees,
  subtotalOf,
  toCsv,
  validateCashPayment,
} from '../src/lib/domain.ts';
import { placeholderImage } from '../src/lib/placeholder.ts';
import { buildReceiptPdfBytes } from '../src/lib/pdf.ts';
import {
  calculateCashDifference,
  calculateExpectedDrawer,
  formatIdrInput,
  isClosingHourReached,
  parseClosingHour,
  parseIdrInput,
  sanitizeIdrInput,
} from '../src/lib/cashDrawer.ts';

// --- Aturan dasar yang harus tetap berlaku (LILOS) ---

test('bill(): layanan 5% + PB1 10% dari (subtotal + layanan)', () => {
  assert.deepEqual(bill(100000), { subtotal: 100000, service: 5000, tax: 10500, total: 115500 });
});

test('itemsSubtotal(): jumlahkan unit_price * quantity dari order_items', () => {
  assert.equal(itemsSubtotal([{ unit_price: 15000, quantity: 2 }, { unit_price: 7000, quantity: 1 }]), 37000);
});

test('bill(): layanan dimatikan -> tidak ada biaya layanan sama sekali', () => {
  // Pengaturan -> Biaya Layanan dimatikan (store_settings.enable_service_charge = false)
  const opts = { enableService: false, serviceRate: 5, enableTax: true, taxRate: 10 };
  assert.deepEqual(bill(100000, opts), { subtotal: 100000, service: 0, tax: 10000, total: 110000 });
});

test('subtotalOf(): ikut tarif yang dipakai, bukan hardcode 1.155', () => {
  // src/lib/report.ts memakai subtotalOf() untuk kolom Subtotal laporan.
  const opts = { enableService: false, serviceRate: 5, enableTax: true, taxRate: 10 };
  const total = bill(10000, opts).total;
  assert.equal(total, 11000);
  assert.equal(subtotalOf(total, opts), 10000);
});

test('splitFees(): sisa pembayaran dibagi jadi layanan + pajak', () => {
  // Dipakai untuk menyusun ulang struk riwayat (src/pos/context/AppContext.tsx):
  // tabel payments hanya menyimpan total, sisanya dipecah dengan tarif pajak.
  assert.deepEqual(splitFees(115500, 100000), { service: 5000, tax: 10500 });
  assert.deepEqual(splitFees(110000, 100000, { enableService: false, taxRate: 10 }), { service: 0, tax: 10000 });
  assert.deepEqual(splitFees(100000, 100000), { service: 0, tax: 0 });
});

test('laporan & struk: subtotal sesi dihitung dari item SELURUH sesi', () => {
  // payments.order_id hanya menunjuk order pertama, tapi pembayarannya menutup
  // seluruh sesi -> struk & laporan harus memakai semua order sesi.
  //   Laporan : src/lib/report.ts
  //   Struk   : src/pos/context/AppContext.tsx (transactions)
  const orderA = 100000, orderB = 50000;
  const sessionItems = itemsSubtotal([
    { unit_price: orderA, quantity: 1 },
    { unit_price: orderB, quantity: 1 },
  ]);
  const anchorOnly = itemsSubtotal([{ unit_price: orderA, quantity: 1 }]);
  assert.equal(sessionItems, 150000);
  assert.notEqual(anchorOnly, sessionItems); // order pertama saja = 100.000 (struk rusak versi lama)
  assert.equal(subtotalOf(bill(sessionItems).total), sessionItems);
});

test('validateCashPayment(): menolak kurang bayar, 0, dan NaN; hitung kembalian akurat', () => {
  assert.deepEqual(validateCashPayment(0, 115500), { ok: false, shortfall: 115500 });
  assert.deepEqual(validateCashPayment(50000, 115500), { ok: false, shortfall: 65500 });
  assert.deepEqual(validateCashPayment(undefined, 115500), { ok: false, shortfall: 115500 });
  assert.deepEqual(validateCashPayment(Number.NaN, 115500), { ok: false, shortfall: 115500 });
  assert.deepEqual(validateCashPayment(120000, 115500), { ok: true, change: 4500 });
  assert.deepEqual(validateCashPayment(115500, 115500), { ok: true, change: 0 });
});

test('isLiveOrderStatus(): kecualikan draft, cancelled, pending, dan pending_confirmation', () => {
  assert.equal(isLiveOrderStatus('draft'), false);
  assert.equal(isLiveOrderStatus('cancelled'), false);
  assert.equal(isLiveOrderStatus('pending'), false);
  assert.equal(isLiveOrderStatus('pending_confirmation'), false);
  assert.equal(isLiveOrderStatus('submitted'), true);
  assert.equal(isLiveOrderStatus('preparing'), true);
  assert.equal(isLiveOrderStatus('ready'), true);
  assert.equal(isLiveOrderStatus('served'), true);
});

test('padTableNumber(): meja 00 (takeaway) tidak bertabrakan dengan Meja 01', () => {
  assert.equal(padTableNumber(0), '00');
  assert.equal(padTableNumber('0'), '00');
  assert.equal(padTableNumber(1), '01');
  assert.equal(padTableNumber(-1), '--');
  assert.equal(padTableNumber('?'), '--');
});

test('nextTakeawayQueueLabel(): tidak mengulang nomor antrean yang sudah terpakai', () => {
  assert.equal(nextTakeawayQueueLabel([]), 'Antrean 01');
  assert.equal(nextTakeawayQueueLabel(['Antrean 01']), 'Antrean 02');
  assert.equal(nextTakeawayQueueLabel(['Antrean 01', 'Antrean 07']), 'Antrean 08');
  assert.equal(nextTakeawayQueueLabel(['03', null, undefined, 'bukan angka']), 'Antrean 04');
});

test('escapeCsvCell() & toCsv(): aman untuk kode # dan koma/kutip', () => {
  assert.equal(escapeCsvCell('#DIN-001'), '#DIN-001');
  assert.equal(escapeCsvCell('Meja 01, VIP'), '"Meja 01, VIP"');
  assert.equal(escapeCsvCell('=SUM(A1)'), "'=SUM(A1)");
  const csv = toCsv([
    { no: '#DIN-001', at: '2026-12-01', table: '01', src: 'Manual', method: 'Tunai', subtotal: 100000, total: 115500 },
  ]);
  assert.equal(csv.split('\n').length, 2);
});

test('sanitizeImageUrl(): hanya izinkan https/http, path relatif aman, dan data raster base64', () => {
  assert.equal(sanitizeImageUrl('https://example.com/rawon.jpg'), 'https://example.com/rawon.jpg');
  assert.equal(sanitizeImageUrl('http://localhost:3000/img.png'), 'http://localhost:3000/img.png');
  assert.equal(sanitizeImageUrl('/images/rawon.png'), '/images/rawon.png');
  assert.equal(sanitizeImageUrl('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('data:image/svg+xml;base64,AAAA'), '');
  assert.equal(sanitizeImageUrl('data:text/html,<h1>x</h1>'), '');
  assert.equal(sanitizeImageUrl('//evil.com/a.png'), '');
});

test('placeholderImage(): sanitasi karakter berbahaya pada inisial SVG', () => {
  const uri = placeholderImage('<script> & test');
  assert.equal(uri.startsWith('data:image/svg+xml;utf8,'), true);
  assert.equal(decodeURIComponent(uri).includes('<script'), false);
  assert.equal(decodeURIComponent(uri).includes('&'), false);
});

test('canSendReceiptViaWhatsApp(): hanya owner yang boleh mengirim struk', () => {
  assert.equal(canSendReceiptViaWhatsApp('owner'), true);
  assert.equal(canSendReceiptViaWhatsApp('admin'), false);
  assert.equal(canSendReceiptViaWhatsApp('kasir'), false);
  assert.equal(canSendReceiptViaWhatsApp('kitchen'), false);
  assert.equal(canSendReceiptViaWhatsApp(null), false);
  assert.equal(canSendReceiptViaWhatsApp(undefined), false);
});

test('buildWhatsAppShareUrl(): menyusun tautan wa.me dengan struk terenkode', () => {
  const text = 'RAWON GUSTI\nTOTAL 115.500\nTerima kasih!';
  const url = buildWhatsAppShareUrl(text);
  assert.equal(url.startsWith('https://wa.me/?text='), true);
  assert.equal(decodeURIComponent(url.split('?text=')[1]), text);
});

test('isWhatsAppReceiptPending(): sembunyikan pembayaran yang sudah pernah dikirim', () => {
  const sent = new Set([101, 205]);
  assert.equal(isWhatsAppReceiptPending(101, sent), false);
  assert.equal(isWhatsAppReceiptPending(205, sent), false);
  assert.equal(isWhatsAppReceiptPending(303, sent), true);
  assert.equal(isWhatsAppReceiptPending(undefined, sent), false);
  assert.equal(isWhatsAppReceiptPending(Number.NaN, sent), false);
});

test('cash drawer: hitung uang seharusnya di laci saat jam tutup 20.00 WIB', () => {
  assert.equal(parseClosingHour('20:00'), 1200);
  assert.equal(parseClosingHour('25:00'), null);
  assert.equal(isClosingHourReached('20:00', new Date('2026-12-18T12:59:00Z')), false); // 19:59 WIB
  assert.equal(isClosingHourReached('20:00', new Date('2026-12-18T13:00:00Z')), true); // 20:00 WIB
  assert.equal(calculateExpectedDrawer(200000, 350000), 550000);
  assert.equal(calculateExpectedDrawer(Number.NaN, 350000), 350000);
  assert.equal(calculateCashDifference(540000, 550000), -10000);
  assert.equal(calculateCashDifference(560000, 550000), 10000);
});

test('IDR input: format ribuan otomatis saat mengetik', () => {
  assert.equal(formatIdrInput('50000'), '50.000');
  assert.equal(formatIdrInput('1000000'), '1.000.000');
  assert.equal(formatIdrInput('1.000.000'), '1.000.000');
  assert.equal(formatIdrInput('abc'), '');
  assert.equal(sanitizeIdrInput('00'), '0');
  assert.equal(sanitizeIdrInput('001250000'), '1250000');
  assert.equal(parseIdrInput('1.250.000'), 1250000);
  assert.equal(parseIdrInput(''), Number.NaN);
});

test('normalizeVoidReason(): alasan pembatalan wajib 3-200 karakter', () => {
  assert.equal(normalizeVoidReason('  salah input  '), 'salah input');
  assert.equal(normalizeVoidReason('Pelanggan membatalkan'), 'Pelanggan membatalkan');
  assert.equal(normalizeVoidReason('ab'), null);
  assert.equal(normalizeVoidReason('   '), null);
  assert.equal(normalizeVoidReason(null), null);
  assert.equal(normalizeVoidReason('x'.repeat(201)), null);
});

test('buildReceiptPdfBytes(): menyusun PDF struk 58mm dan 80mm dengan teks yang aman', () => {
  const lines = [
    { text: 'RAWON GUSTI', bold: true },
    { text: 'TOTAL 115.500' },
    { text: 'Catatan (pedas)' },
  ];
  const pdf58 = new TextDecoder().decode(buildReceiptPdfBytes(lines, { width: 32 }));
  assert.equal(pdf58.startsWith('%PDF-1.4'), true);
  assert.match(pdf58, /\/MediaBox \[0 0 164\.41 /);
  assert.match(pdf58, /Courier-Bold/);
  assert.match(pdf58, /RAWON GUSTI/);
  assert.match(pdf58, /\\\(pedas\\\)/);
  assert.equal(pdf58.includes('startxref'), true);
  assert.equal(pdf58.trimEnd().endsWith('%%EOF'), true);

  const pdf80 = new TextDecoder().decode(buildReceiptPdfBytes(lines, { width: 48 }));
  assert.match(pdf80, /\/MediaBox \[0 0 226\.77 /);
});

test('buildReceiptPdfBytes(): menanam logo 1-bit dan tetap jauh di bawah 2,14 MiB', () => {
  const lines = [{ text: 'RAWON GUSTI', bold: true }, { text: 'TOTAL 115.500' }];
  const logo = { width: 16, height: 4, data: new Uint8Array(8).fill(0xaa) };
  const bytes = buildReceiptPdfBytes(lines, { width: 32, logo });
  const pdf = new TextDecoder().decode(bytes);
  assert.match(pdf, /\/Subtype \/Image/);
  assert.match(pdf, /\/Width 16 \/Height 4/);
  assert.match(pdf, /\/Im1 Do/);
  assert.equal(bytes.length < 2.14 * 1024 * 1024, true);
  assert.equal(bytes.length < 10 * 1024, true);
});
