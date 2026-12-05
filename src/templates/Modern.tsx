import { formatMoney } from '../core/money';
import { numberToWords } from '../core/numberToWords';
import type { TemplateProps } from './Classic';

export function ModernTemplate({ invoice, totals }: TemplateProps) {
  const { business, client, details, items, config } = invoice;
  const currency = details.currency;
  const accent = config.accentColor;

  return (
    <div class="tpl tpl-modern">
      <div class="tpl-modern-bar" style={{ backgroundColor: accent }} />

      <header class="tpl-modern-header">
        <div>
          {business.logoDataUrl && (
            <img src={business.logoDataUrl} alt="Business logo" class="tpl-logo" />
          )}
          <div class="tpl-biz-name">{business.name || 'Your Business Name'}</div>
          {business.address && <div class="tpl-pre tpl-meta-line">{business.address}</div>}
          <div class="tpl-meta-line">
            {[business.email, business.phone].filter(Boolean).join(' · ')}
          </div>
          {business.taxId && (
            <div class="tpl-meta-line">Tax ID: {business.taxId}</div>
          )}
        </div>

        <div class="tpl-modern-meta-card">
          <div class="tpl-modern-title" style={{ color: accent }}>
            INVOICE
          </div>
          <div class="tpl-modern-invnum">#{details.invoiceNumber || '—'}</div>
          <div class="tpl-modern-dates">
            <div>
              <span class="tpl-label">Issued:</span> {details.issueDate || '—'}
            </div>
            <div>
              <span class="tpl-label">Due:</span> {details.dueDate || '—'}
            </div>
            {details.poNumber && (
              <div>
                <span class="tpl-label">PO #:</span> {details.poNumber}
              </div>
            )}
          </div>
        </div>
      </header>

      <section class="tpl-modern-billto">
        <div class="tpl-label" style={{ color: accent }}>
          Billed To
        </div>
        <div class="tpl-client-name">{client.name || 'Client Name'}</div>
        {client.address && <div class="tpl-pre tpl-meta-line">{client.address}</div>}
        <div class="tpl-meta-line">
          {[client.email, client.taxId ? `Tax ID: ${client.taxId}` : '']
            .filter(Boolean)
            .join(' · ')}
        </div>
      </section>

      <table class="tpl-items-table tpl-modern-table">
        <thead>
          <tr>
            <th class="col-desc" style={{ borderBottomColor: accent }}>
              Item Description
            </th>
            <th class="col-right" style={{ borderBottomColor: accent }}>
              Qty
            </th>
            <th class="col-right" style={{ borderBottomColor: accent }}>
              Rate
            </th>
            <th class="col-right" style={{ borderBottomColor: accent }}>
              Tax
            </th>
            <th class="col-right" style={{ borderBottomColor: accent }}>
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const line = totals.lineItems[idx];
            return (
              <tr key={item.id}>
                <td class="col-desc">
                  <div class="tpl-item-title">{item.description || '—'}</div>
                  {item.hsnSac && (
                    <div class="tpl-subtext">HSN/SAC: {item.hsnSac}</div>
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
          <div class="tpl-words-box">
            <div class="tpl-label">Amount in Words</div>
            <div>{numberToWords(totals.grandTotalMinor, currency)}</div>
          </div>
          {invoice.paymentDetails && (
            <div>
              <div class="tpl-label">Payment Instructions</div>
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
            </tbody>
          </table>
          <div
            class="tpl-modern-total-badge"
            style={{ backgroundColor: accent, color: '#ffffff' }}
          >
            <span>Total Due</span>
            <span>{formatMoney(totals.grandTotalMinor, currency)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
