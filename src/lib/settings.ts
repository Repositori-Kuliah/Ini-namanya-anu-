import type { StoreSettings } from '../pos/types';

export const DEFAULT_TAX_NAME = 'PB1 (Pajak Restoran)';
export const DEFAULT_SERVICE_NAME = 'Biaya Layanan';
export const DEFAULT_WIFI_SSID = 'RawonGusti_VIP';
export const DEFAULT_WIFI_PASSWORD = 'rawonenak08';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

const roundToTwoDecimals = (value: number): number => Math.round(value * 100) / 100;

export function clampRate(value: number | string, fallback = 0): number {
  const trimmed = typeof value === 'string' ? value.trim() : value;
  const parsed = typeof trimmed === 'string' ? (trimmed === '' ? NaN : Number(trimmed)) : trimmed;
  const safeFallback = Number.isFinite(fallback) ? fallback : 0;
  const base = Number.isFinite(parsed) ? parsed : safeFallback;
  const clamped = Math.min(100, Math.max(0, base));
  return roundToTwoDecimals(clamped);
}

export function normalizeFinancialSettings(input: {
  enableTax: boolean;
  taxName: string;
  taxRate: number | string;
  enableServiceCharge: boolean;
  serviceChargeName: string;
  serviceChargeRate: number | string;
  roundingRule?: 'none' | '100' | '500' | '1000';
}): Pick<
  StoreSettings,
  | 'enableTax'
  | 'taxName'
  | 'taxRate'
  | 'enableServiceCharge'
  | 'serviceChargeName'
  | 'serviceChargeRate'
  | 'roundingRule'
> {
  const taxName = input.taxName.trim() || DEFAULT_TAX_NAME;
  const serviceChargeName = input.serviceChargeName.trim() || DEFAULT_SERVICE_NAME;

  return {
    enableTax: input.enableTax,
    taxName,
    taxRate: clampRate(input.taxRate, 10),
    enableServiceCharge: input.enableServiceCharge,
    serviceChargeName,
    serviceChargeRate: clampRate(input.serviceChargeRate, 5),
    roundingRule: input.roundingRule ?? 'none',
  };
}

export function normalizeWifiSettings(input: {
  enableGuestWifi: boolean;
  wifiSsid: string;
  wifiPassword: string;
}): Pick<StoreSettings, 'enableGuestWifi' | 'wifiSsid' | 'wifiPassword'> {
  return {
    enableGuestWifi: input.enableGuestWifi,
    wifiSsid: input.wifiSsid.trim() || DEFAULT_WIFI_SSID,
    wifiPassword: input.wifiPassword.trim() || DEFAULT_WIFI_PASSWORD,
  };
}

export function normalizeOperatingHours(
  openHour: string,
  closeHour: string,
): { openHour: string; closeHour: string; valid: boolean } {
  const open = openHour.trim();
  const close = closeHour.trim();
  const formatValid = TIME_PATTERN.test(open) && TIME_PATTERN.test(close);
  const valid = formatValid && open < close;
  return { openHour: open, closeHour: close, valid };
}