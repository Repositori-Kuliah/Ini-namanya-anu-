const WIB_TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export const parseClosingHour = (value?: string | null): number | null => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((value || '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

export const getWibMinutes = (now: Date): number => {
  const parts = WIB_TIME_FORMAT.formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
};

export const isClosingHourReached = (closeHour: string | undefined, now: Date): boolean => {
  const closeMinutes = parseClosingHour(closeHour ?? '20:00');
  if (closeMinutes === null) return false;
  return getWibMinutes(now) >= closeMinutes;
};

export const calculateExpectedDrawer = (openingCash: number, cashIn: number): number => {
  const opening = Number.isFinite(openingCash) ? openingCash : 0;
  const incoming = Number.isFinite(cashIn) ? cashIn : 0;
  return Math.max(0, Math.round(opening + incoming));
};

export const calculateCashDifference = (physicalCash: number, expectedCash: number): number => {
  const physical = Number.isFinite(physicalCash) ? physicalCash : 0;
  const expected = Number.isFinite(expectedCash) ? expectedCash : 0;
  return Math.round(physical - expected);
};

export const sanitizeIdrInput = (value: string): string =>
  String(value ?? '')
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '');

export const formatIdrInput = (value: string): string => {
  const digits = sanitizeIdrInput(value);
  if (!digits) return '';
  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount.toLocaleString('id-ID') : '';
};

export const parseIdrInput = (value: string): number => {
  const digits = sanitizeIdrInput(value);
  if (!digits) return Number.NaN;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount : Number.NaN;
};
