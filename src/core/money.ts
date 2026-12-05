import type { CurrencyCode } from './invoice';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  /** ASCII-safe fallback symbol for environments without full Unicode font support. */
  pdfSymbol: string;
  name: string;
  pluralName: string;
  subunitName: string;
  subunitPluralName: string;
  decimals: number;
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  INR: {
    code: 'INR',
    symbol: '₹',
    pdfSymbol: '₹',
    name: 'Rupee',
    pluralName: 'Rupees',
    subunitName: 'Paisa',
    subunitPluralName: 'Paise',
    decimals: 2,
    locale: 'en-IN',
  },
  USD: {
    code: 'USD',
    symbol: '$',
    pdfSymbol: '$',
    name: 'Dollar',
    pluralName: 'Dollars',
    subunitName: 'Cent',
    subunitPluralName: 'Cents',
    decimals: 2,
    locale: 'en-US',
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    pdfSymbol: '€',
    name: 'Euro',
    pluralName: 'Euros',
    subunitName: 'Cent',
    subunitPluralName: 'Cents',
    decimals: 2,
    locale: 'en-IE',
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    pdfSymbol: '£',
    name: 'Pound',
    pluralName: 'Pounds',
    subunitName: 'Penny',
    subunitPluralName: 'Pence',
    decimals: 2,
    locale: 'en-GB',
  },
  JPY: {
    code: 'JPY',
    symbol: '¥',
    pdfSymbol: '¥',
    name: 'Yen',
    pluralName: 'Yen',
    subunitName: '',
    subunitPluralName: '',
    decimals: 0,
    locale: 'ja-JP',
  },
  KWD: {
    code: 'KWD',
    symbol: 'KD ',
    pdfSymbol: 'KD ',
    name: 'Dinar',
    pluralName: 'Dinars',
    subunitName: 'Fil',
    subunitPluralName: 'Fils',
    decimals: 3,
    locale: 'en-US',
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    pdfSymbol: 'A$',
    name: 'Australian Dollar',
    pluralName: 'Australian Dollars',
    subunitName: 'Cent',
    subunitPluralName: 'Cents',
    decimals: 2,
    locale: 'en-AU',
  },
  CAD: {
    code: 'CAD',
    symbol: 'C$',
    pdfSymbol: 'C$',
    name: 'Canadian Dollar',
    pluralName: 'Canadian Dollars',
    subunitName: 'Cent',
    subunitPluralName: 'Cents',
    decimals: 2,
    locale: 'en-CA',
  },
  SGD: {
    code: 'SGD',
    symbol: 'S$',
    pdfSymbol: 'S$',
    name: 'Singapore Dollar',
    pluralName: 'Singapore Dollars',
    subunitName: 'Cent',
    subunitPluralName: 'Cents',
    decimals: 2,
    locale: 'en-SG',
  },
  AED: {
    code: 'AED',
    symbol: 'AED ',
    pdfSymbol: 'AED ',
    name: 'Dirham',
    pluralName: 'Dirhams',
    subunitName: 'Fil',
    subunitPluralName: 'Fils',
    decimals: 2,
    locale: 'en-AE',
  },
};

export const CURRENCY_LIST: CurrencyConfig[] = Object.values(CURRENCIES);

export function getCurrencyConfig(currency: CurrencyCode): CurrencyConfig {
  return CURRENCIES[currency] ?? CURRENCIES.INR;
}

export function getMinorUnitFactor(currency: CurrencyCode): number {
  const { decimals } = getCurrencyConfig(currency);
  return 10 ** decimals;
}

/**
 * Exact integer round-half-up for non-negative numerator / positive denominator.
 * Uses BigInt to avoid IEEE-754 precision loss on large financial values.
 */
export function roundHalfUp(numerator: bigint, denominator: bigint): number {
  if (denominator <= 0n) {
    throw new Error('Denominator must be positive');
  }
  if (numerator < 0n) {
    const absRounded = (2n * -numerator + denominator) / (2n * denominator);
    return -Number(absRounded);
  }
  return Number((2n * numerator + denominator) / (2n * denominator));
}

/**
 * Parses a user-entered decimal string into whole minor currency units
 * without using floating-point multiplication.
 * Returns null if the input is not a valid non-negative number.
 */
export function parseMoneyInput(raw: string, currency: CurrencyCode): number | null {
  const cleaned = raw.trim().replace(/[,\s]/g, '');
  if (cleaned === '') return 0;
  if (!/^\d+(\.\d*)?$/.test(cleaned) && !/^\.\d+$/.test(cleaned)) {
    return null;
  }

  const { decimals } = getCurrencyConfig(currency);
  const [intPartRaw, fracPartRaw = ''] = cleaned.split('.');
  const intPart = intPartRaw === '' ? '0' : intPartRaw;

  if (decimals === 0) {
    let intVal = BigInt(intPart);
    if (fracPartRaw.length > 0 && fracPartRaw[0] >= '5') {
      intVal += 1n;
    }
    return Number(intVal);
  }

  const paddedFrac = fracPartRaw.padEnd(decimals + 1, '0');
  const keptFrac = paddedFrac.slice(0, decimals);
  const nextDigit = paddedFrac[decimals];

  let minorVal = BigInt(intPart) * BigInt(10 ** decimals) + BigInt(keptFrac);
  if (nextDigit >= '5') {
    minorVal += 1n;
  }
  return Number(minorVal);
}

/**
 * Formats minor currency units into a human-readable currency string
 * using integer arithmetic for the fractional part (zero float drift).
 */
export function formatMoney(minorUnits: number, currency: CurrencyCode): string {
  const config = getCurrencyConfig(currency);
  const safeMinor = Number.isFinite(minorUnits) ? Math.trunc(minorUnits) : 0;
  const isNegative = safeMinor < 0;
  const absMinor = Math.abs(safeMinor);
  const factor = 10 ** config.decimals;

  const majorPart = Math.trunc(absMinor / factor);
  const minorPart = absMinor % factor;

  const formattedMajor = new Intl.NumberFormat(config.locale, {
    maximumFractionDigits: 0,
  }).format(majorPart);

  const sign = isNegative ? '-' : '';
  if (config.decimals === 0) {
    return `${sign}${config.symbol}${formattedMajor}`;
  }

  const paddedMinor = String(minorPart).padStart(config.decimals, '0');
  return `${sign}${config.symbol}${formattedMajor}.${paddedMinor}`;
}

/**
 * Formats minor currency units as a plain decimal string (no symbol or commas)
 * suitable for editing inside numeric form inputs.
 */
export function formatMoneyEditable(minorUnits: number, currency: CurrencyCode): string {
  const { decimals } = getCurrencyConfig(currency);
  const safeMinor = Number.isFinite(minorUnits) ? Math.trunc(minorUnits) : 0;
  if (decimals === 0) {
    return String(safeMinor);
  }
  const factor = 10 ** decimals;
  const absMinor = Math.abs(safeMinor);
  const majorPart = Math.trunc(absMinor / factor);
  const minorPart = String(absMinor % factor).padStart(decimals, '0');
  return `${safeMinor < 0 ? '-' : ''}${majorPart}.${minorPart}`;
}
