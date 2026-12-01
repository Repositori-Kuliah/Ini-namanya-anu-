import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampRate,
  normalizeFinancialSettings,
  normalizeOperatingHours,
  normalizeWifiSettings,
} from '../src/lib/settings.ts';

test('clampRate(): membatasi ke [0, 100] dan mempertahankan desimal', () => {
  assert.equal(clampRate(-5), 0);
  assert.equal(clampRate(150), 100);
  assert.equal(clampRate(10.5), 10.5);
  assert.equal(clampRate('10.5'), 10.5);
  assert.equal(clampRate('10.555'), 10.56);
});

test('clampRate(): NaN dan string kosong memakai fallback', () => {
  assert.equal(clampRate(Number.NaN, 7), 7);
  assert.equal(clampRate('', 7), 7);
  assert.equal(clampRate('   ', 7), 7);
  assert.equal(clampRate('abc', 7), 7);
  assert.equal(clampRate(Number.NaN), 0);
});

test('normalizeFinancialSettings(): trim label, default saat kosong, dan simpan roundingRule', () => {
  const result = normalizeFinancialSettings({
    enableTax: true,
    taxName: '  PB1  ',
    taxRate: '10.5',
    enableServiceCharge: false,
    serviceChargeName: '  Service  ',
    serviceChargeRate: 200,
    roundingRule: '500',
  });

  assert.deepEqual(result, {
    enableTax: true,
    taxName: 'PB1',
    taxRate: 10.5,
    enableServiceCharge: false,
    serviceChargeName: 'Service',
    serviceChargeRate: 100,
    roundingRule: '500',
  });
});

test('normalizeFinancialSettings(): label kosong memakai default dan roundingRule default none', () => {
  const result = normalizeFinancialSettings({
    enableTax: false,
    taxName: '   ',
    taxRate: '',
    enableServiceCharge: true,
    serviceChargeName: '',
    serviceChargeRate: '',
  });

  assert.equal(result.taxName, 'PB1 (Pajak Restoran)');
  assert.equal(result.serviceChargeName, 'Biaya Layanan');
  assert.equal(result.taxRate, 10);
  assert.equal(result.serviceChargeRate, 5);
  assert.equal(result.roundingRule, 'none');
});

test('normalizeWifiSettings(): trim SSID/password dan default saat kosong', () => {
  assert.deepEqual(
    normalizeWifiSettings({
      enableGuestWifi: false,
      wifiSsid: '  Rawon VIP  ',
      wifiPassword: '  rahasia  ',
    }),
    { enableGuestWifi: false, wifiSsid: 'Rawon VIP', wifiPassword: 'rahasia' },
  );

  assert.deepEqual(
    normalizeWifiSettings({ enableGuestWifi: true, wifiSsid: '  ', wifiPassword: '' }),
    { enableGuestWifi: true, wifiSsid: 'RawonGusti_VIP', wifiPassword: 'rawonenak08' },
  );
});

test('normalizeOperatingHours(): menerima HH:MM yang valid dan berurutan', () => {
  assert.deepEqual(normalizeOperatingHours('08:00', '22:00'), {
    openHour: '08:00',
    closeHour: '22:00',
    valid: true,
  });
  assert.deepEqual(normalizeOperatingHours(' 00:00 ', ' 23:59 '), {
    openHour: '00:00',
    closeHour: '23:59',
    valid: true,
  });
});

test('normalizeOperatingHours(): menolak format salah, sama, atau terbalik', () => {
  assert.equal(normalizeOperatingHours('8:00', '22:00').valid, false);
  assert.equal(normalizeOperatingHours('08:00', '25:00').valid, false);
  assert.equal(normalizeOperatingHours('abc', '22:00').valid, false);
  assert.equal(normalizeOperatingHours('', '').valid, false);
  assert.equal(normalizeOperatingHours('10:00', '10:00').valid, false);
  assert.equal(normalizeOperatingHours('22:00', '08:00').valid, false);
});