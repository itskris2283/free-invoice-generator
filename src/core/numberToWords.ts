import type { CurrencyCode } from './invoice';
import { getCurrencyConfig } from './money';

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one === 0 ? TENS[ten] : `${TENS[ten]}-${ONES[one]}`;
}

function threeDigitsToWords(n: number): string {
  if (n === 0) return '';
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundred > 0) {
    parts.push(`${ONES[hundred]} Hundred`);
  }
  if (rest > 0) {
    parts.push(twoDigitsToWords(rest));
  }
  return parts.join(' ');
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';

  const parts: string[] = [];
  let remaining = num;

  const crore = Math.floor(remaining / 10_000_000);
  remaining %= 10_000_000;
  if (crore > 0) {
    // Recursively handle values >= 100 Crore cleanly.
    parts.push(`${crore >= 100 ? integerToIndianWords(crore) : twoDigitsToWords(crore)} Crore`);
  }

  const lakh = Math.floor(remaining / 100_000);
  remaining %= 100_000;
  if (lakh > 0) {
    parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  }

  const thousand = Math.floor(remaining / 1_000);
  remaining %= 1_000;
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  }

  if (remaining > 0) {
    parts.push(threeDigitsToWords(remaining));
  }

  return parts.join(' ');
}

const INTERNATIONAL_SCALES = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];

function integerToInternationalWords(num: number): string {
  if (num === 0) return 'Zero';

  const parts: string[] = [];
  let remaining = num;
  let scaleIndex = 0;

  while (remaining > 0 && scaleIndex < INTERNATIONAL_SCALES.length) {
    const chunk = remaining % 1_000;
    if (chunk > 0) {
      const chunkWords = threeDigitsToWords(chunk);
      const scale = INTERNATIONAL_SCALES[scaleIndex];
      parts.unshift(scale ? `${chunkWords} ${scale}` : chunkWords);
    }
    remaining = Math.floor(remaining / 1_000);
    scaleIndex += 1;
  }

  return parts.join(' ');
}

/**
 * Converts a minor-unit monetary amount into words.
 * Uses the Indian numbering system (Lakh, Crore, Rupees, Paise) for INR
 * and the International numbering system for all other currencies.
 */
export function numberToWords(minorUnits: number, currency: CurrencyCode): string {
  const config = getCurrencyConfig(currency);
  const safeMinor = Number.isFinite(minorUnits) ? Math.max(0, Math.trunc(minorUnits)) : 0;
  const factor = 10 ** config.decimals;

  const major = Math.trunc(safeMinor / factor);
  const minor = safeMinor % factor;

  const convertInt =
    currency === 'INR' ? integerToIndianWords : integerToInternationalWords;

  const majorWord = convertInt(major);
  const majorUnit = major === 1 ? config.name : config.pluralName;

  if (config.decimals === 0 || minor === 0) {
    return `${majorWord} ${majorUnit} Only`;
  }

  const minorWord = convertInt(minor);
  const minorUnit = minor === 1 ? config.subunitName : config.subunitPluralName;
  return `${majorWord} ${majorUnit} and ${minorWord} ${minorUnit} Only`;
}
