import { splitGstTax } from './gst';
import type {
  Invoice,
  InvoiceTotals,
  LineItemTotals,
  TaxBreakdownEntry,
} from './invoice';
import { roundHalfUp } from './money';

const SCALE_4 = 10_000n;

function toScaled4(value: number): bigint {
  if (!Number.isFinite(value) || value <= 0) return 0n;
  return BigInt(Math.round(value * 10_000));
}

/**
 * Allocates `totalDiscount` proportionally across `lineSubtotals` using
 * largest-remainder (Hamilton) method so that:
 * 1. Sum of allocated discounts equals `totalDiscount` exactly.
 * 2. No line receives more discount than its subtotal.
 * 3. Deterministic tie-breaking by line index.
 */
function allocateDiscountProportionally(
  lineSubtotals: number[],
  subtotal: number,
  totalDiscount: number
): number[] {
  if (totalDiscount <= 0 || subtotal <= 0) {
    return lineSubtotals.map(() => 0);
  }

  const clampedDiscount = Math.min(totalDiscount, subtotal);
  const totalSubBig = BigInt(subtotal);
  const totalDiscBig = BigInt(clampedDiscount);

  const shares = lineSubtotals.map((lineSub, index) => {
    if (lineSub <= 0) {
      return { index, floor: 0, remainder: 0n };
    }
    const numerator = totalDiscBig * BigInt(lineSub);
    const floor = Number(numerator / totalSubBig);
    const remainder = numerator % totalSubBig;
    return { index, floor, remainder };
  });

  const allocatedSum = shares.reduce((sum, s) => sum + s.floor, 0);
  let leftover = clampedDiscount - allocatedSum;

  if (leftover > 0) {
    const sortedIndices = [...shares]
      .filter((s, i) => s.floor < lineSubtotals[i])
      .sort((a, b) => {
        if (b.remainder !== a.remainder) {
          return b.remainder > a.remainder ? 1 : -1;
        }
        return a.index - b.index;
      });

    for (let i = 0; i < sortedIndices.length && leftover > 0; i += 1) {
      shares[sortedIndices[i].index].floor += 1;
      leftover -= 1;
    }
  }

  return shares.map((s) => s.floor);
}

/**
 * Pure calculation engine for an Invoice.
 * - Computes line subtotals using exact BigInt half-up rounding.
 * - Allocates discounts proportionally across taxable line amounts before tax.
 * - Computes and rounds tax per line item (half-up).
 * - Splits tax into CGST/SGST or IGST according to `invoice.config.gstMode`.
 * - Ensures totals equal the exact sum of rounded line amounts.
 */
export function calculateTotals(invoice: Invoice): InvoiceTotals {
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const gstMode = invoice.config?.gstMode ?? 'none';

  const lineSubtotals = items.map((item) => {
    const qtyScaled = toScaled4(item.quantity);
    const safeRate =
      Number.isFinite(item.rateMinor) && item.rateMinor > 0
        ? BigInt(Math.trunc(item.rateMinor))
        : 0n;
    return roundHalfUp(qtyScaled * safeRate, SCALE_4);
  });

  const subtotalMinor = lineSubtotals.reduce((sum, val) => sum + val, 0);

  let rawDiscount = 0;
  if (invoice.discountType === 'percentage') {
    const pct = Number.isFinite(invoice.discountValue)
      ? Math.min(100, Math.max(0, invoice.discountValue))
      : 0;
    const pctScaled = toScaled4(pct);
    rawDiscount = roundHalfUp(BigInt(subtotalMinor) * pctScaled, 100n * SCALE_4);
  } else {
    rawDiscount = Number.isFinite(invoice.discountValue)
      ? Math.max(0, Math.trunc(invoice.discountValue))
      : 0;
  }

  const discountMinor = Math.min(rawDiscount, subtotalMinor);
  const lineDiscounts = allocateDiscountProportionally(
    lineSubtotals,
    subtotalMinor,
    discountMinor
  );

  const breakdownMap = new Map<number, TaxBreakdownEntry>();

  const lineItems: LineItemTotals[] = items.map((item, idx) => {
    const sub = lineSubtotals[idx];
    const disc = lineDiscounts[idx];
    const taxableMinor = Math.max(0, sub - disc);

    const taxPct =
      Number.isFinite(item.taxPercent) && item.taxPercent > 0
        ? item.taxPercent
        : 0;
    const taxPctScaled = toScaled4(taxPct);
    const taxMinor = roundHalfUp(
      BigInt(taxableMinor) * taxPctScaled,
      100n * SCALE_4
    );

    const { cgstMinor, sgstMinor, igstMinor } = splitGstTax(taxMinor, gstMode);
    const lineTotalMinor = taxableMinor + taxMinor;

    if (taxPct > 0 || taxMinor > 0) {
      const existing = breakdownMap.get(taxPct);
      if (existing) {
        existing.taxableMinor += taxableMinor;
        existing.cgstMinor += cgstMinor;
        existing.sgstMinor += sgstMinor;
        existing.igstMinor += igstMinor;
        existing.taxMinor += taxMinor;
      } else {
        breakdownMap.set(taxPct, {
          taxPercent: taxPct,
          taxableMinor,
          cgstMinor,
          sgstMinor,
          igstMinor,
          taxMinor,
        });
      }
    }

    return {
      id: item.id,
      subtotalMinor: sub,
      discountMinor: disc,
      taxableMinor,
      taxMinor,
      cgstMinor,
      sgstMinor,
      igstMinor,
      lineTotalMinor,
    };
  });

  const taxableSubtotalMinor = lineItems.reduce(
    (sum, li) => sum + li.taxableMinor,
    0
  );
  const taxMinor = lineItems.reduce((sum, li) => sum + li.taxMinor, 0);
  const cgstMinor = lineItems.reduce((sum, li) => sum + li.cgstMinor, 0);
  const sgstMinor = lineItems.reduce((sum, li) => sum + li.sgstMinor, 0);
  const igstMinor = lineItems.reduce((sum, li) => sum + li.igstMinor, 0);
  const shippingMinor =
    Number.isFinite(invoice.shippingMinor) && invoice.shippingMinor > 0
      ? Math.trunc(invoice.shippingMinor)
      : 0;

  const grandTotalMinor = Math.max(
    0,
    taxableSubtotalMinor + taxMinor + shippingMinor
  );

  const taxBreakdown = Array.from(breakdownMap.values()).sort(
    (a, b) => a.taxPercent - b.taxPercent
  );

  return {
    currency: invoice.details.currency,
    gstMode,
    subtotalMinor,
    discountMinor,
    taxableSubtotalMinor,
    taxMinor,
    cgstMinor,
    sgstMinor,
    igstMinor,
    shippingMinor,
    grandTotalMinor,
    lineItems,
    taxBreakdown,
  };
}
