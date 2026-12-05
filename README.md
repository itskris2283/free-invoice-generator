# Free Invoice Generator

A fast, private, browser-based invoice generator built with Preact, TypeScript, Vite, `pdf-lib`, and Cloudflare Workers.

---

## 1. Project Overview
This application lets freelancers and small businesses create, preview, and download professional PDF invoices directly in the browser without creating an account or sending invoice data to a server.

## 2. Features
- **No-signup, private workflow**: All invoice data, business details, and logos stay in `localStorage`.
- **Integer minor-unit calculation engine**: Avoids floating-point drift by storing all monetary amounts in whole minor units (e.g., paise for INR, cents for USD).
- **GST & multi-currency support**: Supports Intra-state GST (CGST + SGST), Inter-state GST (IGST), Non-GST tax, and 10 currencies (`INR`, `USD`, `EUR`, `GBP`, `JPY`, `KWD`, `AUD`, `CAD`, `SGD`, `AED`) with currency-specific decimal precision.
- **Four distinct invoice templates**: Classic, Modern, Minimal, and GST Tax Invoice, with customizable accent colour and A4 / Letter page sizes.
- **Client-side PDF generation**: Generates real PDFs with selectable text, embedded Noto Sans font (supporting `₹`), resized PNG/JPG logos, and automatic multi-page pagination.
- **Responsive UI**: Two-column desktop layout and a 360px-compatible mobile layout with a Form / Preview toggle.

## 3. Technology Stack
- **UI**: Preact + TypeScript + plain CSS
- **Build**: Vite (`@preact/preset-vite`)
- **Testing**: Vitest
- **PDF**: `pdf-lib` + `@pdf-lib/fontkit` + local `NotoSans-Regular.ttf` & `NotoSans-Bold.ttf`
- **Hosting / Edge**: Cloudflare Workers + Wrangler (static asset serving + Stage 1 `/api/ai` stub)

## 4. Why These Tools Were Chosen
- **Preact**: Provides a familiar React-like component model at ~3–4 KB gzipped, keeping the first-load JS bundle well under the 150 KB gzipped budget.
- **Plain CSS**: Eliminates CSS-in-JS runtime overhead and keeps styling predictable and easy to inspect.
- **`pdf-lib` + `@pdf-lib/fontkit`**: Generates true vector PDFs with selectable text directly in the browser (unlike `html2canvas` screenshots) and is lazy-loaded only when the user clicks **Download PDF**.
- **Cloudflare Workers**: Serves static assets globally at the edge with zero-config routing for future API endpoints.

## 5. Installation
```bash
npm install
```

## 6. Local Development
Start the Vite development server:
```bash
npm run dev
```

Or run the Cloudflare Worker + built static assets locally:
```bash
npm run build
npx wrangler dev --port 8787
```

## 7. Running Tests
```bash
npm test
```

## 8. Production Build
```bash
npm run typecheck
npm run build
```

## 9. Cloudflare Deployment
1. Authenticate Wrangler with your Cloudflare account:
   ```bash
   npx wrangler login
   ```
2. Build and deploy:
   ```bash
   npm run deploy
   ```
3. Verify the deployed `workers.dev` URL and `POST /api/ai` (returns HTTP `501`).

## 10. Calculation and Rounding Rules
- **Minor-unit storage**: Every rate, shipping charge, and fixed discount is stored as an integer in the currency's smallest unit (e.g., `₹100.50` = `10050` paise; `¥1500` = `1500` yen; `KD 12.345` = `12345` fils).
- **Round-half-up**: Line subtotals and line taxes are rounded using exact `BigInt` half-up division (`(2n * num + den) / (2n * den)`).
- **Per-line tax rounding**: Tax is calculated and rounded per line item after discount allocation. Invoice totals are the exact sum of the rounded line amounts plus shipping.

## 11. Discount Policy
- Supports **percentage** (`0–100%`) and **fixed** monetary discounts.
- Discounts are clamped so they never exceed the invoice subtotal (preventing negative totals).
- **Proportional pre-tax allocation**: The total discount is allocated across line items proportionally to their subtotals using the largest-remainder (Hamilton) method with deterministic index tie-breaking. Tax is then computed on each line's post-discount taxable amount.

## 12. GST Behaviour
- **Intra-state (`intra`)**: Line tax is split 50/50 into CGST and SGST. If an odd minor unit occurs, CGST receives `floor(tax / 2)` and SGST receives `tax - cgst` so `CGST + SGST === totalTax`.
- **Inter-state (`inter`)**: Full line tax is assigned to IGST.
- **No GST (`none`)**: Tax is displayed as generic Tax without CGST/SGST/IGST splitting.
- **HSN/SAC**: Optional per-line HSN/SAC codes are displayed in all templates and in a dedicated column in the GST Tax Invoice template.

## 13. PDF Implementation
- `src/pdf/generatePdf.ts` and `pdf-lib` are dynamically imported only when **Download PDF** is clicked.
- `public/fonts/NotoSans-Regular.ttf` and `public/fonts/NotoSans-Bold.ttf` are fetched from the same origin and cached in memory.
- Supports A4 (`595.28 × 841.89` pt) and Letter (`612 × 792` pt), PNG/JPG logos, word-wrapped descriptions, repeated table headers on page breaks, and `Page X of Y` footers.

## 14. Privacy Approach
- No cookies, no analytics, no third-party runtime scripts, and no CDN font/script requests.
- Invoice data is stored exclusively in browser `localStorage` (`invoice_gen_draft_v1`) and is never sent to the Cloudflare Worker.
- **Clear My Data** removes all saved application data after user confirmation.

## 15. Known Limitations
- Line-item quantities and tax percentages are scaled to 4 decimal places (`10,000`) during `BigInt` arithmetic.
- `POST /api/ai` is a Stage 1 stub returning HTTP `501`.
- Live Cloudflare deployment requires manual `npx wrangler login` authentication.

## 16. Stage 2 Roadmap
- AI-assisted invoice drafting via `POST /api/ai`.
- Optional client/product quick-fill presets stored locally.
- Export/import of invoice JSON backups.
