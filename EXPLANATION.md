# Technical Explanation & Interview Guide

This document explains how the Free Invoice Generator works internally, based directly on the implemented source code.

---

## 1. Overall Architecture & Data Flow
The application is split into four focused layers:
1. **`src/core/`** (Pure TypeScript, zero UI/DOM dependencies): Defines the `Invoice` data model, minor-unit money parsing/formatting, `calculateTotals()`, GST splitting, number-to-words conversion, and validation/sanitization.
2. **`src/ui/`** (Preact components): Renders the editor forms (`BusinessForm`, `ClientForm`, `InvoiceDetails`, `LineItemsEditor`, `InvoiceEditor`) and `LivePreview`.
3. **`src/templates/`** (Pure presentational components): `Classic`, `Modern`, `Minimal`, and `GSTTemplate` receive `invoice` and `totals` and render HTML without performing any financial math.
4. **`src/pdf/`** (Lazy-loaded): `generatePdf.ts` and `fonts.ts` are dynamically imported only when the user clicks **Download PDF**.
5. **`worker/index.ts`**: Cloudflare Worker serving static `dist/` assets and returning HTTP `501` for `POST /api/ai`.

**Data flow**: `App.tsx` holds a single `invoice` state object. Every form edit updates `invoice`, which immediately triggers `useMemo(() => calculateTotals(invoice), [invoice])` and persists to `localStorage`. Both `LivePreview` and `downloadInvoicePdf` consume the exact same `invoice` and `totals` objects.

---

## 2. Core Design Decisions

### Minor-Unit Money Representation (`src/core/money.ts`)
JavaScript `number` uses IEEE-754 binary floating point, where `0.1 + 0.2 !== 0.3` and `19.99 * 100` can drift. Storing all money as whole integers in minor units (e.g., `₹100.50` = `10050` paise) eliminates representation errors. `parseMoneyInput()` splits the user's string on `.` and pads/truncates digits using `BigInt` instead of `parseFloat(str) * 100`.

### Round-Half-Up (`roundHalfUp` in `src/core/money.ts`)
Uses exact integer `BigInt` math: `(2n * numerator + denominator) / (2n * denominator)`. Tax is rounded per line item (not after summing all lines), ensuring that the displayed line totals always add up to the invoice grand total.

### Discount Allocation (`allocateDiscountProportionally` in `src/core/calculateTotals.ts`)
Discounts (percentage or fixed) are clamped to `[0, subtotal]` and distributed across line items proportionally to their subtotals before tax using the largest-remainder (Hamilton) method. Any leftover minor units from integer division are assigned 1 unit at a time to the lines with the largest remainders (tie-breaking by index), guaranteeing `sum(lineDiscounts) === discountMinor` deterministically.

### GST Logic (`splitGstTax` in `src/core/gst.ts`)
- `intra`: Splits line tax into `cgstMinor = Math.floor(tax / 2)` and `sgstMinor = tax - cgstMinor` so `cgst + sgst === taxMinor` even for odd minor units.
- `inter`: Assigns full `taxMinor` to `igstMinor`.
- `none`: Leaves GST fields `0` and displays generic Tax.

### Browser PDF Generation (`src/pdf/generatePdf.ts`)
PDFs are generated in the browser with `pdf-lib` rather than on the Worker or via `html2canvas`:
- **Privacy**: Invoice data never leaves the user's device.
- **Selectable text**: `pdf-lib` draws real vector text and lines rather than rasterized screenshots.
- **Performance**: `pdf-lib`, `@pdf-lib/fontkit`, and `NotoSans-Regular.ttf` / `NotoSans-Bold.ttf` are lazy-loaded only on download, keeping the initial JS bundle ~18 KB gzipped.
- **Pagination**: `ensureSpace(neededHeight, onNewPage)` checks remaining vertical space before every line item and before the summary block, adding pages and repeating table headers automatically.

---

## 3. Key Functions Reference

| Function | File | Inputs | Returns | Purpose |
|---|---|---|---|---|
| `parseMoneyInput` | `src/core/money.ts` | `raw: string, currency: CurrencyCode` | `number \| null` | Parses decimal text into integer minor units without float math. |
| `formatMoney` | `src/core/money.ts` | `minorUnits: number, currency: CurrencyCode` | `string` | Formats minor units with locale grouping and currency symbol. |
| `roundHalfUp` | `src/core/money.ts` | `numerator: bigint, denominator: bigint` | `number` | Exact half-up integer division. |
| `calculateTotals` | `src/core/calculateTotals.ts` | `invoice: Invoice` | `InvoiceTotals` | Pure engine computing line totals, discounts, GST, and grand total. |
| `splitGstTax` | `src/core/gst.ts` | `taxMinor: number, gstMode: GstMode` | `GstSplit` | Splits line tax into CGST/SGST or IGST. |
| `numberToWords` | `src/core/numberToWords.ts` | `minorUnits: number, currency: CurrencyCode` | `string` | Converts amount to Indian (Lakh/Crore) or International words. |
| `validateInvoice` | `src/core/schema.ts` | `invoice: Invoice` | `ValidationResult` | Validates required fields, emails, dates, and numeric bounds. |
| `sanitizeInvoice` | `src/core/schema.ts` | `raw: unknown, defaultInvoice: Invoice` | `Invoice \| null` | Safely restores saved JSON from `localStorage`. |
| `processLogoFile` | `src/utils/logo.ts` | `file: File` | `Promise<LogoResult \| LogoError>` | Validates PNG/JPG (<=1 MB) and resizes via `<canvas>`. |
| `buildInvoicePdfBytes` | `src/pdf/generatePdf.ts` | `invoice, totals, customFonts?` | `Promise<Uint8Array>` | Builds multi-page PDF bytes with embedded Noto Sans and logo. |

---

## 4. Technical Interview Questions & Answers

1. **Why store money in minor units instead of floats?**
   Binary floating point cannot represent `0.1` or `19.99` exactly, causing rounding bugs. Integer minor units (paise/cents) make addition and subtraction exact.
2. **Why does `parseMoneyInput` avoid `parseFloat(val) * 100`?**
   Because `19.99 * 100` or `1.005 * 100` can suffer IEEE-754 representation error before rounding. Splitting the string on `.` and using `BigInt` is exact.
3. **How do you handle currencies with 0 or 3 decimal places like JPY or KWD?**
   `CURRENCIES` in `src/core/money.ts` defines `decimals` per currency (`0` for `JPY`, `3` for `KWD`, `2` for `INR`/`USD`), and all parsing/formatting/word-conversion reads from that config.
4. **Why round tax per line item instead of on the invoice subtotal?**
   Line-item rounding ensures every printed row's `Taxable + Tax = Line Total` and that the sum of printed rows equals the invoice total.
5. **How is a fixed discount distributed across items with different tax rates?**
   Using largest-remainder (Hamilton) allocation proportional to each line's subtotal, so the sum of line discounts equals the total discount to the exact minor unit.
6. **What happens if a user enters a discount larger than the subtotal?**
   `calculateTotals` clamps `discountMinor` to `subtotalMinor` and uses `Math.max(0, ...)` so totals never go negative.
7. **How do you split an odd minor-unit tax (e.g., 101 paise) in intra-state GST?**
   `CGST` gets `Math.floor(101 / 2) = 50` and `SGST` gets `101 - 50 = 51`, guaranteeing `CGST + SGST === 101`.
8. **Why is `calculateTotals` a pure function in `src/core/`?**
   Keeping it free of DOM/UI/storage dependencies makes it deterministic, easy to unit-test with Vitest, and reusable by both `LivePreview` and `generatePdf`.
9. **Why use Preact instead of React or a UI library?**
   Preact is ~3–4 KB gzipped, keeping the initial JS bundle (~18 KB gzipped) far below the 150 KB budget while preserving familiar JSX and hooks.
10. **How did you keep `pdf-lib` out of the initial page load?**
    `App.tsx` uses a dynamic `import('./pdf/generatePdf')` inside `handleDownloadPdf`, so Vite places `pdf-lib` and `@pdf-lib/fontkit` in a separate async chunk.
11. **Why embed Noto Sans instead of using PDF's built-in Helvetica?**
    Standard PDF Type1 fonts (WinAnsi) do not include the Indian Rupee glyph (`₹`, U+20B9). Embedding `NotoSans-Regular.ttf` and `NotoSans-Bold.ttf` via `fontkit` renders `₹` cleanly.
12. **Why not use `html2canvas` for PDF generation?**
    `html2canvas` produces a raster image (no selectable text, blurry zoom, large file size, awkward page-break slicing). `pdf-lib` creates crisp vector PDFs with selectable text.
13. **How does multi-page pagination work in `generatePdf.ts`?**
    `ensureSpace()` checks if `y - neededHeight < BOTTOM_MARGIN`. When space runs out, it adds a page, resets `y`, and invokes `drawTableHeader` to repeat column headers.
14. **How do you prevent typing `"100."` from jumping in a money input?**
    `MoneyInput.tsx` maintains local string state while focused, parses valid inputs into minor units on `onInput`, and normalizes formatting on `onBlur`.
15. **How is uploaded logo size kept small for `localStorage` and PDFs?**
    `processLogoFile()` validates PNG/JPG and `<= 1 MB`, then draws the image onto an offscreen `<canvas>` scaled proportionally within `360 × 140` px.
16. **How do you handle corrupted or outdated `localStorage` data?**
    `loadSavedInvoice()` wraps `JSON.parse` in `try/catch` and passes the result through `sanitizeInvoice()`, which validates every enum, number, and logo URL against safe defaults.
17. **Why generate the PDF in the browser instead of on the Cloudflare Worker?**
    Browser generation keeps sensitive client/financial data off the server, avoids Worker CPU/memory limits, and works offline once loaded.
18. **What does the Cloudflare Worker do in Stage 1?**
    `worker/index.ts` serves the static Vite build via `env.ASSETS.fetch(request)` and returns HTTP `501` JSON for `POST /api/ai` as a placeholder for Stage 2.
