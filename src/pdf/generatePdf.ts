import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import type { Invoice, InvoiceTotals } from '../core/invoice';
import { formatMoney } from '../core/money';
import { numberToWords } from '../core/numberToWords';
import { loadNotoSansFonts } from './fonts';

const PAGE_DIMENSIONS = {
  A4: { width: 595.28, height: 841.89 },
  Letter: { width: 612, height: 792 },
} as const;

const MARGIN = 40;
const BOTTOM_MARGIN = 48;

const COLOR_TEXT = rgb(0.07, 0.09, 0.15);
const COLOR_MUTED = rgb(0.42, 0.45, 0.5);
const COLOR_BORDER = rgb(0.82, 0.84, 0.86);
const COLOR_BG_SUBTLE = rgb(0.96, 0.97, 0.98);
const COLOR_WHITE = rgb(1, 1, 1);

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return rgb(0.12, 0.25, 0.69);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = text.split(/\r?\n/);

  for (const para of paragraphs) {
    if (para.trim() === '') {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Break single very long word if it exceeds maxWidth.
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

function dataUrlToUint8Array(dataUrl: string): {
  bytes: Uint8Array;
  isPng: boolean;
} | null {
  const match = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;
  const isPng = match[1].toLowerCase() === 'png';
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, isPng };
}

function drawRightAligned(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size: number,
  color = COLOR_TEXT
) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: rightX - width, y, size, font, color });
}

export interface FontBuffers {
  regular: Uint8Array;
  bold: Uint8Array;
}

export async function buildInvoicePdfBytes(
  invoice: Invoice,
  totals: InvoiceTotals,
  customFonts?: FontBuffers
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const fontBuffers = customFonts ?? (await loadNotoSansFonts());
  const fontRegular = await pdfDoc.embedFont(fontBuffers.regular);
  const fontBold = await pdfDoc.embedFont(fontBuffers.bold);

  let logoImage: PDFImage | null = null;
  if (invoice.business.logoDataUrl) {
    const parsed = dataUrlToUint8Array(invoice.business.logoDataUrl);
    if (parsed) {
      logoImage = parsed.isPng
        ? await pdfDoc.embedPng(parsed.bytes)
        : await pdfDoc.embedJpg(parsed.bytes);
    }
  }

  const pageSize = PAGE_DIMENSIONS[invoice.config.pageSize] ?? PAGE_DIMENSIONS.A4;
  const pageWidth = pageSize.width;
  const pageHeight = pageSize.height;
  const contentWidth = pageWidth - MARGIN * 2;
  const accent = hexToRgb(invoice.config.accentColor);
  const template = invoice.config.template;
  const currency = invoice.details.currency;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - MARGIN;

  const ensureSpace = (neededHeight: number, onNewPage?: () => void) => {
    if (y - neededHeight < BOTTOM_MARGIN) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - MARGIN;
      if (onNewPage) onNewPage();
    }
  };

  // --- HEADER SECTION (template-specific) ---
  if (template === 'modern') {
    page.drawRectangle({
      x: MARGIN,
      y: y - 6,
      width: contentWidth,
      height: 6,
      color: accent,
    });
    y -= 20;
  }

  const headerTopY = y;
  let leftY = headerTopY;

  if (logoImage) {
    const maxLogoW = 110;
    const maxLogoH = 44;
    const scale = Math.min(
      1,
      maxLogoW / logoImage.width,
      maxLogoH / logoImage.height
    );
    const w = logoImage.width * scale;
    const h = logoImage.height * scale;
    page.drawImage(logoImage, { x: MARGIN, y: leftY - h, width: w, height: h });
    leftY -= h + 8;
  }

  const bizName = invoice.business.name || 'Your Business Name';
  if (template === 'gst') {
    page.drawText('TAX INVOICE', {
      x: MARGIN,
      y: leftY - 14,
      size: 16,
      font: fontBold,
      color: accent,
    });
    const gstLabel =
      totals.gstMode === 'intra'
        ? 'Intra-State Supply (CGST + SGST)'
        : totals.gstMode === 'inter'
          ? 'Inter-State Supply (IGST)'
          : 'Non-GST';
    drawRightAligned(
      page,
      gstLabel,
      pageWidth - MARGIN,
      leftY - 12,
      fontBold,
      9,
      COLOR_MUTED
    );
    leftY -= 24;
    page.drawLine({
      start: { x: MARGIN, y: leftY },
      end: { x: pageWidth - MARGIN, y: leftY },
      thickness: 1.5,
      color: accent,
    });
    leftY -= 14;
  }

  page.drawText(bizName, {
    x: MARGIN,
    y: leftY - 12,
    size: 13,
    font: fontBold,
    color: template === 'classic' ? accent : COLOR_TEXT,
  });
  leftY -= 18;

  const bizLines: string[] = [];
  if (invoice.business.address) {
    bizLines.push(...wrapText(invoice.business.address, fontRegular, 9, 270));
  }
  const contactLine = [invoice.business.email, invoice.business.phone]
    .filter(Boolean)
    .join(' · ');
  if (contactLine) bizLines.push(contactLine);
  if (invoice.business.taxId) {
    bizLines.push(
      `${template === 'gst' ? 'GSTIN' : 'Tax ID'}: ${invoice.business.taxId}`
    );
  }

  for (const line of bizLines) {
    page.drawText(line, {
      x: MARGIN,
      y: leftY - 9,
      size: 9,
      font: fontRegular,
      color: COLOR_MUTED,
    });
    leftY -= 12.5;
  }

  // Right header: Document title & metadata
  let rightY = template === 'gst' ? headerTopY - 38 : headerTopY;
  if (template !== 'gst') {
    const title = template === 'minimal' ? 'Invoice' : 'INVOICE';
    drawRightAligned(
      page,
      title,
      pageWidth - MARGIN,
      rightY - 16,
      template === 'minimal' ? fontRegular : fontBold,
      template === 'minimal' ? 20 : 18,
      accent
    );
    rightY -= 26;
  }

  const metaRows: [string, string][] = [
    ['Invoice #:', invoice.details.invoiceNumber || '—'],
    ['Issue Date:', invoice.details.issueDate || '—'],
    ['Due Date:', invoice.details.dueDate || '—'],
  ];
  if (invoice.details.poNumber) {
    metaRows.push(['PO #:', invoice.details.poNumber]);
  }

  for (const [k, v] of metaRows) {
    drawRightAligned(
      page,
      `${k} ${v}`,
      pageWidth - MARGIN,
      rightY - 9,
      fontRegular,
      9.5,
      COLOR_TEXT
    );
    rightY -= 13;
  }

  y = Math.min(leftY, rightY) - 12;

  if (template === 'classic' || template === 'minimal') {
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: pageWidth - MARGIN, y },
      thickness: template === 'classic' ? 1.5 : 0.75,
      color: template === 'classic' ? accent : COLOR_BORDER,
    });
    y -= 14;
  }

  // --- BILL TO ---
  page.drawText(template === 'gst' ? 'RECIPIENT (BILL TO)' : 'BILL TO', {
    x: MARGIN,
    y: y - 8,
    size: 8.5,
    font: fontBold,
    color: template === 'modern' ? accent : COLOR_MUTED,
  });
  y -= 14;

  page.drawText(invoice.client.name || 'Client Name', {
    x: MARGIN,
    y: y - 10,
    size: 11,
    font: fontBold,
    color: COLOR_TEXT,
  });
  y -= 15;

  const clientLines: string[] = [];
  if (invoice.client.address) {
    clientLines.push(...wrapText(invoice.client.address, fontRegular, 9, 320));
  }
  if (invoice.client.email) clientLines.push(invoice.client.email);
  if (invoice.client.taxId) {
    clientLines.push(
      `${template === 'gst' ? 'GSTIN' : 'Tax ID'}: ${invoice.client.taxId}`
    );
  }

  for (const line of clientLines) {
    page.drawText(line, {
      x: MARGIN,
      y: y - 9,
      size: 9,
      font: fontRegular,
      color: COLOR_MUTED,
    });
    y -= 12.5;
  }

  y -= 14;

  // --- LINE ITEMS TABLE ---
  const showHsnCol = template === 'gst';
  const colX = showHsnCol
    ? {
        num: MARGIN + 4,
        desc: MARGIN + 26,
        hsn: MARGIN + 230,
        qty: MARGIN + 280,
        rate: MARGIN + 345,
        tax: MARGIN + 415,
        total: pageWidth - MARGIN - 4,
      }
    : {
        num: MARGIN + 4,
        desc: MARGIN + 26,
        hsn: 0,
        qty: MARGIN + 265,
        rate: MARGIN + 345,
        tax: MARGIN + 415,
        total: pageWidth - MARGIN - 4,
      };
  const descMaxWidth = (showHsnCol ? colX.hsn - 45 : colX.qty - 25) - colX.desc;

  const drawTableHeader = () => {
    const headerH = 22;
    const isSolidHeader = template === 'classic' || template === 'gst';
    if (isSolidHeader) {
      page.drawRectangle({
        x: MARGIN,
        y: y - headerH,
        width: contentWidth,
        height: headerH,
        color: accent,
      });
    } else {
      page.drawLine({
        start: { x: MARGIN, y: y - headerH },
        end: { x: pageWidth - MARGIN, y: y - headerH },
        thickness: 1.2,
        color: template === 'modern' ? accent : COLOR_TEXT,
      });
    }

    const headerColor = isSolidHeader ? COLOR_WHITE : COLOR_TEXT;
    const textY = y - 14.5;

    page.drawText('#', { x: colX.num, y: textY, size: 8.5, font: fontBold, color: headerColor });
    page.drawText('Description', { x: colX.desc, y: textY, size: 8.5, font: fontBold, color: headerColor });
    if (showHsnCol) {
      drawRightAligned(page, 'HSN/SAC', colX.hsn, textY, fontBold, 8.5, headerColor);
    }
    drawRightAligned(page, 'Qty', colX.qty, textY, fontBold, 8.5, headerColor);
    drawRightAligned(page, 'Rate', colX.rate, textY, fontBold, 8.5, headerColor);
    drawRightAligned(page, 'Tax', colX.tax, textY, fontBold, 8.5, headerColor);
    drawRightAligned(page, 'Total', colX.total, textY, fontBold, 8.5, headerColor);

    y -= headerH + 4;
  };

  drawTableHeader();

  invoice.items.forEach((item, idx) => {
    const lineTotal = totals.lineItems[idx];
    const descLines = wrapText(item.description || '—', fontRegular, 9, descMaxWidth);
    const hasHsnNote = !showHsnCol && Boolean(item.hsnSac);
    const rowHeight = Math.max(
      22,
      descLines.length * 12 + (hasHsnNote ? 11 : 0) + 8
    );

    ensureSpace(rowHeight, drawTableHeader);

    const rowTop = y;
    const firstLineY = rowTop - 12;

    page.drawText(String(idx + 1), {
      x: colX.num,
      y: firstLineY,
      size: 9,
      font: fontRegular,
      color: COLOR_MUTED,
    });

    let descY = firstLineY;
    for (const dLine of descLines) {
      page.drawText(dLine, {
        x: colX.desc,
        y: descY,
        size: 9,
        font: fontRegular,
        color: COLOR_TEXT,
      });
      descY -= 12;
    }

    if (hasHsnNote && item.hsnSac) {
      page.drawText(`HSN/SAC: ${item.hsnSac}`, {
        x: colX.desc,
        y: descY,
        size: 7.5,
        font: fontRegular,
        color: COLOR_MUTED,
      });
    }

    if (showHsnCol) {
      drawRightAligned(
        page,
        item.hsnSac || '—',
        colX.hsn,
        firstLineY,
        fontRegular,
        8.5,
        COLOR_MUTED
      );
    }

    drawRightAligned(
      page,
      String(item.quantity),
      colX.qty,
      firstLineY,
      fontRegular,
      9,
      COLOR_TEXT
    );
    drawRightAligned(
      page,
      formatMoney(item.rateMinor, currency),
      colX.rate,
      firstLineY,
      fontRegular,
      9,
      COLOR_TEXT
    );
    drawRightAligned(
      page,
      `${item.taxPercent}%`,
      colX.tax,
      firstLineY,
      fontRegular,
      9,
      COLOR_TEXT
    );
    drawRightAligned(
      page,
      formatMoney(lineTotal?.lineTotalMinor ?? 0, currency),
      colX.total,
      firstLineY,
      fontBold,
      9,
      COLOR_TEXT
    );

    y -= rowHeight;
    page.drawLine({
      start: { x: MARGIN, y: y + 2 },
      end: { x: pageWidth - MARGIN, y: y + 2 },
      thickness: 0.5,
      color: COLOR_BORDER,
    });
  });

  y -= 12;

  // --- GST BREAKDOWN TABLE (if GST template and taxBreakdown non-empty) ---
  if (template === 'gst' && totals.taxBreakdown.length > 0) {
    const breakdownHeight = 36 + totals.taxBreakdown.length * 16;
    ensureSpace(breakdownHeight);

    page.drawText('GST TAX BREAKDOWN', {
      x: MARGIN,
      y: y - 8,
      size: 8.5,
      font: fontBold,
      color: COLOR_MUTED,
    });
    y -= 16;

    const bCols = {
      rate: MARGIN + 4,
      taxable: MARGIN + 150,
      c: MARGIN + 250,
      s: MARGIN + 340,
      total: pageWidth - MARGIN - 4,
    };

    page.drawRectangle({
      x: MARGIN,
      y: y - 16,
      width: contentWidth,
      height: 16,
      color: COLOR_BG_SUBTLE,
    });
    const hy = y - 11;
    page.drawText('Rate', { x: bCols.rate, y: hy, size: 8, font: fontBold, color: COLOR_TEXT });
    drawRightAligned(page, 'Taxable Value', bCols.taxable, hy, fontBold, 8, COLOR_TEXT);
    if (totals.gstMode === 'intra') {
      drawRightAligned(page, 'CGST', bCols.c, hy, fontBold, 8, COLOR_TEXT);
      drawRightAligned(page, 'SGST', bCols.s, hy, fontBold, 8, COLOR_TEXT);
    } else if (totals.gstMode === 'inter') {
      drawRightAligned(page, 'IGST', bCols.s, hy, fontBold, 8, COLOR_TEXT);
    }
    drawRightAligned(page, 'Total Tax', bCols.total, hy, fontBold, 8, COLOR_TEXT);
    y -= 18;

    for (const row of totals.taxBreakdown) {
      const ry = y - 10;
      page.drawText(`${row.taxPercent}%`, { x: bCols.rate, y: ry, size: 8.5, font: fontRegular, color: COLOR_TEXT });
      drawRightAligned(page, formatMoney(row.taxableMinor, currency), bCols.taxable, ry, fontRegular, 8.5, COLOR_TEXT);
      if (totals.gstMode === 'intra') {
        drawRightAligned(page, formatMoney(row.cgstMinor, currency), bCols.c, ry, fontRegular, 8.5, COLOR_TEXT);
        drawRightAligned(page, formatMoney(row.sgstMinor, currency), bCols.s, ry, fontRegular, 8.5, COLOR_TEXT);
      } else if (totals.gstMode === 'inter') {
        drawRightAligned(page, formatMoney(row.igstMinor, currency), bCols.s, ry, fontRegular, 8.5, COLOR_TEXT);
      }
      drawRightAligned(page, formatMoney(row.taxMinor, currency), bCols.total, ry, fontBold, 8.5, COLOR_TEXT);
      y -= 15;
    }
    y -= 10;
  }

  // --- SUMMARY & NOTES BLOCK (kept together on final page) ---
  const wordsText = numberToWords(totals.grandTotalMinor, currency);
  const wordsLines = wrapText(wordsText, fontRegular, 9, 270);
  const paymentLines = invoice.paymentDetails
    ? wrapText(invoice.paymentDetails, fontRegular, 8.5, 270)
    : [];
  const notesLines = invoice.notes
    ? wrapText(invoice.notes, fontRegular, 8.5, 270)
    : [];
  const termsLines = invoice.terms
    ? wrapText(invoice.terms, fontRegular, 8.5, 270)
    : [];

  const leftBlockHeight =
    24 +
    wordsLines.length * 12 +
    (paymentLines.length ? 20 + paymentLines.length * 11.5 : 0) +
    (notesLines.length ? 20 + notesLines.length * 11.5 : 0) +
    (termsLines.length ? 20 + termsLines.length * 11.5 : 0);

  const summaryRows: [string, string][] = [
    ['Subtotal', formatMoney(totals.subtotalMinor, currency)],
  ];
  if (totals.discountMinor > 0) {
    summaryRows.push(['Discount', `-${formatMoney(totals.discountMinor, currency)}`]);
  }
  if (totals.gstMode === 'intra') {
    summaryRows.push(['CGST', formatMoney(totals.cgstMinor, currency)]);
    summaryRows.push(['SGST', formatMoney(totals.sgstMinor, currency)]);
  } else if (totals.gstMode === 'inter') {
    summaryRows.push(['IGST', formatMoney(totals.igstMinor, currency)]);
  } else {
    summaryRows.push(['Tax', formatMoney(totals.taxMinor, currency)]);
  }
  if (totals.shippingMinor > 0) {
    summaryRows.push(['Shipping', formatMoney(totals.shippingMinor, currency)]);
  }

  const rightBlockHeight = summaryRows.length * 16 + 34;
  const neededBottomHeight = Math.max(leftBlockHeight, rightBlockHeight);
  ensureSpace(neededBottomHeight);

  const bottomStartY = y;
  let notesY = bottomStartY;

  // Left column: Amount in words + payment + notes + terms
  page.drawText('AMOUNT IN WORDS', {
    x: MARGIN,
    y: notesY - 8,
    size: 8,
    font: fontBold,
    color: COLOR_MUTED,
  });
  notesY -= 14;
  for (const wLine of wordsLines) {
    page.drawText(wLine, {
      x: MARGIN,
      y: notesY - 8,
      size: 9,
      font: fontBold,
      color: COLOR_TEXT,
    });
    notesY -= 12;
  }

  const drawNoteSection = (label: string, lines: string[]) => {
    if (lines.length === 0) return;
    notesY -= 8;
    page.drawText(label, {
      x: MARGIN,
      y: notesY - 8,
      size: 8,
      font: fontBold,
      color: COLOR_MUTED,
    });
    notesY -= 13;
    for (const line of lines) {
      page.drawText(line, {
        x: MARGIN,
        y: notesY - 8,
        size: 8.5,
        font: fontRegular,
        color: COLOR_TEXT,
      });
      notesY -= 11.5;
    }
  };

  drawNoteSection('PAYMENT DETAILS', paymentLines);
  drawNoteSection('NOTES', notesLines);
  drawNoteSection('TERMS & CONDITIONS', termsLines);

  // Right column: Totals summary
  let totalsY = bottomStartY;
  const totalsLeftX = pageWidth - MARGIN - 190;
  const totalsRightX = pageWidth - MARGIN;

  for (const [label, val] of summaryRows) {
    page.drawText(label, {
      x: totalsLeftX,
      y: totalsY - 9,
      size: 9.5,
      font: fontRegular,
      color: COLOR_MUTED,
    });
    drawRightAligned(page, val, totalsRightX, totalsY - 9, fontBold, 9.5, COLOR_TEXT);
    totalsY -= 16;
  }

  totalsY -= 4;
  if (template === 'modern') {
    page.drawRectangle({
      x: totalsLeftX - 8,
      y: totalsY - 22,
      width: 198,
      height: 24,
      color: accent,
    });
    page.drawText('Grand Total', {
      x: totalsLeftX,
      y: totalsY - 14,
      size: 10.5,
      font: fontBold,
      color: COLOR_WHITE,
    });
    drawRightAligned(
      page,
      formatMoney(totals.grandTotalMinor, currency),
      totalsRightX - 4,
      totalsY - 14,
      fontBold,
      10.5,
      COLOR_WHITE
    );
  } else {
    page.drawLine({
      start: { x: totalsLeftX, y: totalsY },
      end: { x: totalsRightX, y: totalsY },
      thickness: 1.5,
      color: accent,
    });
    totalsY -= 15;
    page.drawText('Grand Total', {
      x: totalsLeftX,
      y: totalsY,
      size: 11,
      font: fontBold,
      color: accent,
    });
    drawRightAligned(
      page,
      formatMoney(totals.grandTotalMinor, currency),
      totalsRightX,
      totalsY,
      fontBold,
      11,
      accent
    );
  }

  // --- PAGE NUMBERS ON ALL PAGES ---
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    const footerText = `Page ${idx + 1} of ${totalPages}`;
    drawRightAligned(
      p,
      footerText,
      pageWidth - MARGIN,
      22,
      fontRegular,
      8,
      COLOR_MUTED
    );
  });

  return pdfDoc.save();
}

export async function downloadInvoicePdf(
  invoice: Invoice,
  totals: InvoiceTotals
): Promise<void> {
  const bytes = await buildInvoicePdfBytes(invoice, totals);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);

  const safeNumber = (invoice.details.invoiceNumber || 'draft')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `invoice-${safeNumber}.pdf`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
