import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { calculateTotals } from '../core/calculateTotals';
import { createExampleInvoice, createLineItem } from '../core/defaults';
import type { TemplateId } from '../core/invoice';
import { buildInvoicePdfBytes } from './generatePdf';

const regularFont = new Uint8Array(
  readFileSync(resolve(process.cwd(), 'public/fonts/NotoSans-Regular.ttf'))
);
const boldFont = new Uint8Array(
  readFileSync(resolve(process.cwd(), 'public/fonts/NotoSans-Bold.ttf'))
);
const fonts = { regular: regularFont, bold: boldFont };

// 1x1 transparent PNG
const SAMPLE_PNG_LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('PDF generation', () => {
  it('generates valid PDFs for all four templates with logo and INR symbol', async () => {
    const templates: TemplateId[] = ['classic', 'modern', 'minimal', 'gst'];

    for (const template of templates) {
      const invoice = createExampleInvoice();
      invoice.config.template = template;
      invoice.business.logoDataUrl = SAMPLE_PNG_LOGO;
      const totals = calculateTotals(invoice);

      const bytes = await buildInvoicePdfBytes(invoice, totals, fonts);
      expect(bytes.length).toBeGreaterThan(5000);

      const loaded = await PDFDocument.load(bytes);
      expect(loaded.getPageCount()).toBe(1);
      const { width, height } = loaded.getPage(0).getSize();
      expect(Math.round(width)).toBe(595); // A4 width
      expect(Math.round(height)).toBe(842); // A4 height
    }
  }, 15000);

  it('supports Letter page size and multi-page pagination for long invoices', async () => {
    const invoice = createExampleInvoice();
    invoice.config.pageSize = 'Letter';
    invoice.items = Array.from({ length: 40 }, (_, idx) =>
      createLineItem({
        description: `Line item #${idx + 1} — Extended consulting & engineering deliverable description for multi-page wrapping check`,
        quantity: 2,
        rateMinor: 150000,
        taxPercent: 18,
      })
    );
    const totals = calculateTotals(invoice);

    const bytes = await buildInvoicePdfBytes(invoice, totals, fonts);
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThan(1);
    const { width, height } = loaded.getPage(0).getSize();
    expect(Math.round(width)).toBe(612); // Letter width
    expect(Math.round(height)).toBe(792); // Letter height
  });
});
