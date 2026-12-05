import { formatMoney } from '../core/money';
import { numberToWords } from '../core/numberToWords';
import type { TemplateProps } from './Classic';

export function MinimalTemplate({ invoice, totals }: TemplateProps) {
  const { business, client, details, items, config } = invoice;
  const currency = details.currency;
  const accent = config.accentColor;

  return (
    <div class="tpl tpl-minimal">
      <header class="tpl-minimal-header">
        <div>
          {business.logoDataUrl && (
            <img src={business.logoDataUrl} alt="Business logo" class="tpl-logo" />
          )}
          <div class="tpl-minimal-title">Invoice</div>
          <div class="tpl-minimal-number" style={{ color: accent }}>
            {details.invoiceNumber || '—'}
          </div>
        </div>

        <div class="tpl-minimal-dates">
          <div>
            <span class="tpl-label">Issue Date</span>
            <div>{details.issueDate || '—'}</div>
          </div>
          <div>
            <span class="tpl-label">Due Date</span>
            <div>{details.dueDate || '—'}</div>
          </div>
          {details.poNumber && (
            <div>
              <span class="tpl-label">PO Number</span>
              <div>{details.poNumber}</div>
            </div>
          )}
        </div>
      </header>

      <div class="tpl-minimal-parties">
        <div>
          <div class="tpl-label">From</div>
          <div class="tpl-client-name">{business.name || 'Your Business Name'}</div>
          {business.address && <div class="tpl-pre tpl-meta-line">{business.address}</div>}
          <div class="tpl-meta-line">
            {[business.email, business.phone].filter(Boolean).join(' · ')}
          </div>
          {business.taxId && (
            <div class="tpl-meta-line">Tax ID: {business.taxId}</div>
          )}
        </div>

        <div>
          <div class="tpl-label">To</div>
          <div class="tpl-client-name">{client.name || 'Client Name'}</div>
          {client.address && <div class="tpl-pre tpl-meta-line">{client.address}</div>}
          {client.email && <div class="tpl-meta-line">{client.email}</div>}
          {client.taxId && <div class="tpl-meta-line">Tax ID: {client.taxId}</div>}
        </div>
      </div>

      <table class="tpl-items-table tpl-minimal-table">
        <thead>
          <tr>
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
                <td class="col-desc">
                  <div>{item.description || '—'}</div>
                  {item.hsnSac && (
                    <div class="tpl-subtext">HSN/SAC {item.hsnSac}</div>
                  )}
                </td>
                <td class="col-right">{item.quantity}</td>
                <td class="col-right">{formatMoney(item.rateMinor, currency)}</td>
                <td class="col-right">{item.taxPercent}%</td>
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
          <div>
            <div class="tpl-label">Amount in Words</div>
            <div>{numberToWords(totals.grandTotalMinor, currency)}</div>
          </div>
          {invoice.paymentDetails && (
            <div>
              <div class="tpl-label">Payment</div>
              <div class="tpl-pre">{invoice.paymentDetails}</div>
            </div>
          )}
          {invoice.notes && (
            <div>
              <div class="tpl-label">Notes</div>
              <div class="tpl-pre">{invoice.notes}</div>
            </div>
          )}
          {invoice.terms && (
            <div>
              <div class="tpl-label">Terms</div>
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
                  <th>Discount</th>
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
              <tr class="tpl-grand-row" style={{ borderTopColor: accent, color: accent }}>
                <th>Total</th>
                <td>{formatMoney(totals.grandTotalMinor, currency)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
