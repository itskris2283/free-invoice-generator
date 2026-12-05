import type { Invoice, InvoiceTotals } from '../core/invoice';
import { formatMoney } from '../core/money';
import { numberToWords } from '../core/numberToWords';

export interface TemplateProps {
  invoice: Invoice;
  totals: InvoiceTotals;
}

export function ClassicTemplate({ invoice, totals }: TemplateProps) {
  const { business, client, details, items, config } = invoice;
  const currency = details.currency;
  const accent = config.accentColor;

  return (
    <div class="tpl tpl-classic" style={{ '--accent': accent } as Record<string, string>}>
      <header class="tpl-classic-header" style={{ borderBottomColor: accent }}>
        <div class="tpl-biz-block">
          {business.logoDataUrl && (
            <img src={business.logoDataUrl} alt="Business logo" class="tpl-logo" />
          )}
          <div class="tpl-biz-name" style={{ color: accent }}>
            {business.name || 'Your Business Name'}
          </div>
          {business.address && <div class="tpl-pre">{business.address}</div>}
          <div class="tpl-meta-line">
            {[business.email, business.phone].filter(Boolean).join(' · ')}
          </div>
          {business.taxId && (
            <div class="tpl-meta-line">Tax ID / GSTIN: {business.taxId}</div>
          )}
        </div>

        <div class="tpl-doc-block">
          <h1 class="tpl-doc-title" style={{ color: accent }}>
            INVOICE
          </h1>
          <table class="tpl-kv-table">
            <tbody>
              <tr>
                <th>Invoice #</th>
                <td>{details.invoiceNumber || '—'}</td>
              </tr>
              <tr>
                <th>Issue Date</th>
                <td>{details.issueDate || '—'}</td>
              </tr>
              <tr>
                <th>Due Date</th>
                <td>{details.dueDate || '—'}</td>
              </tr>
              {details.poNumber && (
                <tr>
                  <th>PO #</th>
                  <td>{details.poNumber}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </header>

      <section class="tpl-bill-to">
        <div class="tpl-label">Bill To</div>
        <div class="tpl-client-name">{client.name || 'Client Name'}</div>
        {client.address && <div class="tpl-pre">{client.address}</div>}
        {client.email && <div class="tpl-meta-line">{client.email}</div>}
        {client.taxId && (
          <div class="tpl-meta-line">Tax ID / GSTIN: {client.taxId}</div>
        )}
      </section>

      <table class="tpl-items-table">
        <thead>
          <tr style={{ backgroundColor: accent, color: '#ffffff' }}>
            <th class="col-num">#</th>
            <th class="col-desc">Description</th>
            <th class="col-right">Qty</th>
            <th class="col-right">Rate</th>
            <th class="col-right">Tax</th>
            <th class="col-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const line = totals.lineItems[idx];
            return (
              <tr key={item.id}>
                <td class="col-num">{idx + 1}</td>
                <td class="col-desc">
                  <div>{item.description || '—'}</div>
                  {item.hsnSac && (
                    <div class="tpl-subtext">HSN/SAC: {item.hsnSac}</div>
                  )}
                </td>
                <td class="col-right">{item.quantity}</td>
                <td class="col-right">{formatMoney(item.rateMinor, currency)}</td>
                <td class="col-right">
                  {item.taxPercent}%
                  <div class="tpl-subtext">
                    {formatMoney(line?.taxMinor ?? 0, currency)}
                  </div>
                </td>
                <td class="col-right">
                  {formatMoney(line?.lineTotalMinor ?? 0, currency)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div class="tpl-bottom-grid">
        <div class="tpl-notes-col">
          <div class="tpl-words-box">
            <div class="tpl-label">Amount in Words</div>
            <div>{numberToWords(totals.grandTotalMinor, currency)}</div>
          </div>

          {invoice.paymentDetails && (
            <div class="tpl-text-block">
              <div class="tpl-label">Payment Details</div>
              <div class="tpl-pre">{invoice.paymentDetails}</div>
            </div>
          )}

          {invoice.notes && (
            <div class="tpl-text-block">
              <div class="tpl-label">Notes</div>
              <div class="tpl-pre">{invoice.notes}</div>
            </div>
          )}

          {invoice.terms && (
            <div class="tpl-text-block">
              <div class="tpl-label">Terms &amp; Conditions</div>
              <div class="tpl-pre">{invoice.terms}</div>
            </div>
          )}
        </div>

        <div class="tpl-totals-col">
          <table class="tpl-totals-table">
            <tbody>
              <tr>
                <th>Subtotal</th>
                <td>{formatMoney(totals.subtotalMinor, currency)}</td>
              </tr>
              {totals.discountMinor > 0 && (
                <tr>
                  <th>
                    Discount
                    {invoice.discountType === 'percentage'
                      ? ` (${invoice.discountValue}%)`
                      : ''}
                  </th>
                  <td>-{formatMoney(totals.discountMinor, currency)}</td>
                </tr>
              )}
              {totals.gstMode === 'intra' ? (
                <>
                  <tr>
                    <th>CGST</th>
                    <td>{formatMoney(totals.cgstMinor, currency)}</td>
                  </tr>
                  <tr>
                    <th>SGST</th>
                    <td>{formatMoney(totals.sgstMinor, currency)}</td>
                  </tr>
                </>
              ) : totals.gstMode === 'inter' ? (
                <tr>
                  <th>IGST</th>
                  <td>{formatMoney(totals.igstMinor, currency)}</td>
                </tr>
              ) : (
                <tr>
                  <th>Tax</th>
                  <td>{formatMoney(totals.taxMinor, currency)}</td>
                </tr>
              )}
              {totals.shippingMinor > 0 && (
                <tr>
                  <th>Shipping</th>
                  <td>{formatMoney(totals.shippingMinor, currency)}</td>
                </tr>
              )}
              <tr
                class="tpl-grand-row"
                style={{ borderTopColor: accent, color: accent }}
              >
                <th>Grand Total</th>
                <td>{formatMoney(totals.grandTotalMinor, currency)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
