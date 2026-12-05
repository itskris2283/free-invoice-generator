import { describe, expect, it } from 'vitest';
import { calculateTotals } from './calculateTotals';
import { splitGstTax } from './gst';
import type { Invoice, LineItem } from './invoice';
import {
  formatMoney,
  formatMoneyEditable,
  parseMoneyInput,
  roundHalfUp,
} from './money';
import { numberToWords } from './numberToWords';
import { sanitizeInvoice, validateInvoice } from './schema';

function makeBaseInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    business: {
      name: 'Acme Studio',
      address: '12 MG Road, Bengaluru',
      email: 'billing@acmestudio.in',
      phone: '+91 98765 43210',
      taxId: '29ABCDE1234F1Z5',
    },
    client: {
      name: 'Globex Corp',
      address: '44 Park Street, Kolkata',
      email: 'ap@globex.example',
      taxId: '19XYZAB5678C1Z2',
    },
    details: {
      invoiceNumber: 'INV-001',
      issueDate: '2026-01-10',
      dueDate: '2026-01-25',
      currency: 'INR',
    },
    items: [],
    discountType: 'percentage',
    discountValue: 0,
    shippingMinor: 0,
    notes: '',
    terms: '',
    paymentDetails: '',
    config: {
      gstMode: 'none',
      template: 'classic',
      accentColor: '#1d4ed8',
      pageSize: 'A4',
    },
    ...overrides,
  };
}

function makeItem(overrides: Partial<LineItem> = {}): LineItem {
  return {
    id: 'item-1',
    description: 'Consulting Services',
    quantity: 1,
    rateMinor: 10000, // ₹100.00
    taxPercent: 18,
    ...overrides,
  };
}

describe('money utilities', () => {
  it('parses INR decimal strings into exact paise without float drift', () => {
    expect(parseMoneyInput('100', 'INR')).toBe(10000);
    expect(parseMoneyInput('100.50', 'INR')).toBe(10050);
    expect(parseMoneyInput('100.5', 'INR')).toBe(10050);
    expect(parseMoneyInput('1,500.75', 'INR')).toBe(150075);
    expect(parseMoneyInput('19.99', 'USD')).toBe(1999);
    expect(parseMoneyInput('10.005', 'INR')).toBe(1001); // half-up
    expect(parseMoneyInput('10.004', 'INR')).toBe(1000);
    expect(parseMoneyInput('', 'INR')).toBe(0);
    expect(parseMoneyInput('-50', 'INR')).toBeNull();
    expect(parseMoneyInput('abc', 'INR')).toBeNull();
  });

  it('supports currency-specific minor-unit precision (JPY=0, KWD=3)', () => {
    expect(parseMoneyInput('1500', 'JPY')).toBe(1500);
    expect(parseMoneyInput('1500.6', 'JPY')).toBe(1501);
    expect(formatMoney(1500, 'JPY')).toBe('¥1,500');

    expect(parseMoneyInput('12.345', 'KWD')).toBe(12345);
    expect(formatMoney(12345, 'KWD')).toBe('KD 12.345');
    expect(formatMoneyEditable(12345, 'KWD')).toBe('12.345');
  });

  it('formats INR using Indian grouping', () => {
    expect(formatMoney(150075, 'INR')).toBe('₹1,500.75');
    expect(formatMoney(123456789, 'INR')).toBe('₹12,34,567.89');
  });

  it('rounds half-up accurately with BigInt', () => {
    expect(roundHalfUp(1n, 2n)).toBe(1);
    expect(roundHalfUp(5n, 10n)).toBe(1);
    expect(roundHalfUp(4n, 10n)).toBe(0);
    expect(roundHalfUp(25n, 10n)).toBe(3);
  });
});

describe('calculateTotals', () => {
  it('handles an empty invoice', () => {
    const totals = calculateTotals(makeBaseInvoice());
    expect(totals.subtotalMinor).toBe(0);
    expect(totals.discountMinor).toBe(0);
    expect(totals.taxMinor).toBe(0);
    expect(totals.grandTotalMinor).toBe(0);
    expect(totals.lineItems).toHaveLength(0);
    expect(totals.taxBreakdown).toHaveLength(0);
  });

  it('calculates a basic invoice with one item', () => {
    const invoice = makeBaseInvoice({
      items: [makeItem({ quantity: 2, rateMinor: 50000, taxPercent: 18 })],
    });
    const totals = calculateTotals(invoice);
    expect(totals.subtotalMinor).toBe(100000); // ₹1,000.00
    expect(totals.taxMinor).toBe(18000); // ₹180.00
    expect(totals.grandTotalMinor).toBe(118000); // ₹1,180.00
  });

  it('calculates multiple items with different tax rates and zero tax', () => {
    const invoice = makeBaseInvoice({
      items: [
        makeItem({ id: '1', quantity: 1, rateMinor: 10000, taxPercent: 18 }),
        makeItem({ id: '2', quantity: 2, rateMinor: 25000, taxPercent: 5 }),
        makeItem({ id: '3', quantity: 3, rateMinor: 5000, taxPercent: 0 }),
      ],
    });
    const totals = calculateTotals(invoice);
    expect(totals.subtotalMinor).toBe(75000); // 100 + 500 + 150 = 750.00
    expect(totals.lineItems[0].taxMinor).toBe(1800);
    expect(totals.lineItems[1].taxMinor).toBe(2500);
    expect(totals.lineItems[2].taxMinor).toBe(0);
    expect(totals.taxMinor).toBe(4300);
    expect(totals.grandTotalMinor).toBe(79300);
    expect(totals.taxBreakdown).toHaveLength(2);
  });

  it('applies percentage discount proportionally before tax', () => {
    const invoice = makeBaseInvoice({
      items: [
        makeItem({ id: '1', quantity: 1, rateMinor: 10000, taxPercent: 18 }),
        makeItem({ id: '2', quantity: 1, rateMinor: 20000, taxPercent: 12 }),
      ],
      discountType: 'percentage',
      discountValue: 10,
    });
    const totals = calculateTotals(invoice);
    expect(totals.subtotalMinor).toBe(30000);
    expect(totals.discountMinor).toBe(3000);
    expect(totals.lineItems[0].taxableMinor).toBe(9000);
    expect(totals.lineItems[1].taxableMinor).toBe(18000);
    expect(totals.lineItems[0].taxMinor).toBe(1620); // 18% of 90.00
    expect(totals.lineItems[1].taxMinor).toBe(2160); // 12% of 180.00
    expect(totals.taxMinor).toBe(3780);
    expect(totals.grandTotalMinor).toBe(30780);
  });

  it('allocates fixed discount proportionally with deterministic remainder handling', () => {
    const invoice = makeBaseInvoice({
      items: [
        makeItem({ id: '1', quantity: 1, rateMinor: 10000, taxPercent: 10 }),
        makeItem({ id: '2', quantity: 1, rateMinor: 10000, taxPercent: 10 }),
        makeItem({ id: '3', quantity: 1, rateMinor: 10000, taxPercent: 10 }),
      ],
      discountType: 'fixed',
      discountValue: 100, // ₹1.00 split across 3 equal lines => 34, 33, 33 paise
    });
    const totals = calculateTotals(invoice);
    expect(totals.discountMinor).toBe(100);
    expect(totals.lineItems.map((l) => l.discountMinor)).toEqual([34, 33, 33]);
    expect(
      totals.lineItems.reduce((sum, l) => sum + l.discountMinor, 0)
    ).toBe(totals.discountMinor);
  });

  it('clamps discount larger than invoice subtotal and prevents negative totals', () => {
    const invoice = makeBaseInvoice({
      items: [makeItem({ quantity: 1, rateMinor: 5000, taxPercent: 18 })],
      discountType: 'fixed',
      discountValue: 999999,
    });
    const totals = calculateTotals(invoice);
    expect(totals.discountMinor).toBe(5000);
    expect(totals.taxableSubtotalMinor).toBe(0);
    expect(totals.taxMinor).toBe(0);
    expect(totals.grandTotalMinor).toBe(0);
  });

  it('adds shipping charges without applying item tax to shipping', () => {
    const invoice = makeBaseInvoice({
      items: [makeItem({ quantity: 1, rateMinor: 10000, taxPercent: 18 })],
      shippingMinor: 2500,
    });
    const totals = calculateTotals(invoice);
    expect(totals.taxMinor).toBe(1800);
    expect(totals.shippingMinor).toBe(2500);
    expect(totals.grandTotalMinor).toBe(14300);
  });

  it('splits GST into CGST/SGST for intra-state and IGST for inter-state', () => {
    const intra = calculateTotals(
      makeBaseInvoice({
        items: [makeItem({ quantity: 1, rateMinor: 10000, taxPercent: 18 })],
        config: {
          gstMode: 'intra',
          template: 'gst',
          accentColor: '#1d4ed8',
          pageSize: 'A4',
        },
      })
    );
    expect(intra.cgstMinor).toBe(900);
    expect(intra.sgstMinor).toBe(900);
    expect(intra.igstMinor).toBe(0);

    const inter = calculateTotals(
      makeBaseInvoice({
        items: [makeItem({ quantity: 1, rateMinor: 10000, taxPercent: 18 })],
        config: {
          gstMode: 'inter',
          template: 'gst',
          accentColor: '#1d4ed8',
          pageSize: 'A4',
        },
      })
    );
    expect(inter.cgstMinor).toBe(0);
    expect(inter.sgstMinor).toBe(0);
    expect(inter.igstMinor).toBe(1800);
  });

  it('handles odd minor-unit intra-state GST split so cgst + sgst equals taxMinor', () => {
    const split = splitGstTax(101, 'intra');
    expect(split.cgstMinor + split.sgstMinor).toBe(101);
  });

  it('rounds tax per line item (half-up), not after summing', () => {
    // Each item: ₹1.05 * 10% = 10.5 paise -> rounds half-up to 11 paise per line.
    // Two lines => 22 paise total (whereas 10% of 210 = 21 paise if summed first).
    const invoice = makeBaseInvoice({
      items: [
        makeItem({ id: '1', quantity: 1, rateMinor: 105, taxPercent: 10 }),
        makeItem({ id: '2', quantity: 1, rateMinor: 105, taxPercent: 10 }),
      ],
    });
    const totals = calculateTotals(invoice);
    expect(totals.lineItems[0].taxMinor).toBe(11);
    expect(totals.lineItems[1].taxMinor).toBe(11);
    expect(totals.taxMinor).toBe(22);
    expect(totals.grandTotalMinor).toBe(232);
  });

  it('supports fractional quantities, zero quantities, and zero rates', () => {
    const invoice = makeBaseInvoice({
      items: [
        makeItem({ id: '1', quantity: 1.5, rateMinor: 10000, taxPercent: 18 }),
        makeItem({ id: '2', quantity: 0, rateMinor: 50000, taxPercent: 18 }),
        makeItem({ id: '3', quantity: 5, rateMinor: 0, taxPercent: 18 }),
      ],
    });
    const totals = calculateTotals(invoice);
    expect(totals.lineItems[0].subtotalMinor).toBe(15000);
    expect(totals.lineItems[1].subtotalMinor).toBe(0);
    expect(totals.lineItems[2].subtotalMinor).toBe(0);
    expect(totals.taxMinor).toBe(2700);
    expect(totals.grandTotalMinor).toBe(17700);
  });

  it('handles large amounts and negative/invalid inputs safely', () => {
    const largeInvoice = makeBaseInvoice({
      items: [
        makeItem({ quantity: 1000, rateMinor: 100_000_000, taxPercent: 18 }),
      ],
    });
    const largeTotals = calculateTotals(largeInvoice);
    expect(largeTotals.subtotalMinor).toBe(100_000_000_000);
    expect(largeTotals.taxMinor).toBe(18_000_000_000);
    expect(largeTotals.grandTotalMinor).toBe(118_000_000_000);

    const invalidInvoice = makeBaseInvoice({
      items: [
        makeItem({ quantity: -5, rateMinor: -100, taxPercent: -10 }),
      ],
      discountType: 'percentage',
      discountValue: -20,
      shippingMinor: -500,
    });
    const safeTotals = calculateTotals(invalidInvoice);
    expect(safeTotals.subtotalMinor).toBe(0);
    expect(safeTotals.discountMinor).toBe(0);
    expect(safeTotals.taxMinor).toBe(0);
    expect(safeTotals.shippingMinor).toBe(0);
    expect(safeTotals.grandTotalMinor).toBe(0);
  });

  it('maintains strict totals consistency across all line items', () => {
    const invoice = makeBaseInvoice({
      items: [
        makeItem({ id: '1', quantity: 2.25, rateMinor: 12345, taxPercent: 18 }),
        makeItem({ id: '2', quantity: 3, rateMinor: 6789, taxPercent: 12 }),
        makeItem({ id: '3', quantity: 1.5, rateMinor: 999, taxPercent: 5 }),
      ],
      discountType: 'fixed',
      discountValue: 777,
      shippingMinor: 1500,
      config: {
        gstMode: 'intra',
        template: 'gst',
        accentColor: '#1d4ed8',
        pageSize: 'A4',
      },
    });
    const totals = calculateTotals(invoice);
    const sumLineTotals = totals.lineItems.reduce(
      (sum, li) => sum + li.lineTotalMinor,
      0
    );
    expect(sumLineTotals + totals.shippingMinor).toBe(totals.grandTotalMinor);
    expect(totals.cgstMinor + totals.sgstMinor + totals.igstMinor).toBe(
      totals.taxMinor
    );
  });
});

describe('numberToWords', () => {
  it('converts INR amounts using Lakh, Crore, Rupees, and Paise', () => {
    expect(numberToWords(0, 'INR')).toBe('Zero Rupees Only');
    expect(numberToWords(100, 'INR')).toBe('One Rupee Only');
    expect(numberToWords(12345678, 'INR')).toBe(
      'One Lakh Twenty-Three Thousand Four Hundred Fifty-Six Rupees and Seventy-Eight Paise Only'
    );
    expect(numberToWords(1000000000, 'INR')).toBe('One Crore Rupees Only');
  });

  it('converts USD and JPY amounts using international system', () => {
    expect(numberToWords(123456, 'USD')).toBe(
      'One Thousand Two Hundred Thirty-Four Dollars and Fifty-Six Cents Only'
    );
    expect(numberToWords(1500000, 'JPY')).toBe(
      'One Million Five Hundred Thousand Yen Only'
    );
  });
});

describe('validation and sanitization', () => {
  it('validates required invoice fields and catches invalid dates/items', () => {
    const invalid = makeBaseInvoice({
      business: { name: '', address: '', email: 'bad-email', phone: '', taxId: '' },
      client: { name: '', address: '', email: '', taxId: '' },
      details: {
        invoiceNumber: '',
        issueDate: '2026-02-10',
        dueDate: '2026-02-01',
        currency: 'INR',
      },
      items: [],
    });
    const res = validateInvoice(invalid);
    expect(res.valid).toBe(false);
    expect(res.errors['business.name']).toBeTruthy();
    expect(res.errors['business.email']).toBeTruthy();
    expect(res.errors['client.name']).toBeTruthy();
    expect(res.errors['details.invoiceNumber']).toBeTruthy();
    expect(res.errors['details.dueDate']).toBeTruthy();
    expect(res.errors['items']).toBeTruthy();
  });

  it('sanitizes malformed stored data safely', () => {
    const def = makeBaseInvoice({ items: [makeItem()] });
    expect(sanitizeInvoice(null, def)).toBeNull();
    const sanitized = sanitizeInvoice(
      {
        business: { name: 'Saved Co', logoDataUrl: 'javascript:alert(1)' },
        details: { currency: 'INVALID_CURR' },
        config: { template: 'unknown', accentColor: 'red' },
      },
      def
    );
    expect(sanitized).not.toBeNull();
    expect(sanitized?.business.name).toBe('Saved Co');
    expect(sanitized?.business.logoDataUrl).toBeUndefined();
    expect(sanitized?.details.currency).toBe('INR');
    expect(sanitized?.config.template).toBe('classic');
    expect(sanitized?.config.accentColor).toBe('#1d4ed8');
  });
});
