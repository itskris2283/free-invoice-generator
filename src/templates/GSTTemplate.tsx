import { formatMoney } from '../core/money';
import { numberToWords } from '../core/numberToWords';
import type { TemplateProps } from './Classic';

export function GSTTemplate({ invoice, totals }: TemplateProps) {
  const { business, client, details, items, config } = invoice;
  const currency = details.currency;
  const accent = config.accentColor;

  const gstSupplyLabel =
    totals.gstMode === 'intra'
      ? 'Intra-State Supply (CGST + SGST)'
      : totals.gstMode === 'inter'
        ? 'Inter-State Supply (IGST)'
        : 'Non-GST / Standard Tax';

  return (
    <div class="tpl tpl-gst">
      <div class="tpl-gst-banner" style={{ borderBottomColor: accent }}>
        <div class="tpl-gst-heading" style={{ color: accent }}>
          TAX INVOICE
        </div>
        <div class="tpl-gst-mode-pill">{gstSupplyLabel}</div>
      </div>

      <div class="tpl-gst-box-grid">
        <div class="tpl-gst-box">
          <div class="tpl-label">Supplier Details</div>
          {business.logoDataUrl && (
            <img src={business.logoDataUrl} alt="Business logo" class="tpl-logo" />
          )}
          <div class="tpl-client-name">{business.name || 'Your Business Name'}</div>
          {business.address && <div class="tpl-pre tpl-meta-line">{business.address}</div>}
          <div class="tpl-meta-line">
            {[business.email, business.phone].filter(Boolean).join(' · ')}
          </div>
          <div class="tpl-meta-line">
            <strong>GSTIN:</strong> {business.taxId || '—'}
          </div>
        </div>

        <div class="tpl-gst-box">
          <table class="tpl-kv-table tpl-gst-kv">
            <tbody>
              <tr>
                <th>Invoice No.</th>
                <td>{details.invoiceNumber || '—'}</td>
              </tr>
              <tr>
                <th>Invoice Date</th>
                <td>{details.issueDate || '—'}</td>
              </tr>
              <tr>
                <th>Due Date</th>
                <td>{details.dueDate || '—'}</td>
              </tr>
              {details.poNumber && (
                <tr>
                  <th>PO Reference</th>
                  <td>{details.poNumber}</td>
                </tr>
              )}
            </tbody>
          </table>

          <div class="tpl-gst-recipient">
            <div class="tpl-label">Recipient (Bill To)</div>
            <div class="tpl-client-name">{client.name || 'Client Name'}</div>
            {client.address && <div class="tpl-pre tpl-meta-line">{client.address}</div>}
            {client.email && <div class="tpl-meta-line">{client.email}</div>}
            <div class="tpl-meta-line">
              <strong>GSTIN:</strong> {client.taxId || 'Unregistered'}
            </div>
          </div>
        </div>
      </div>

      <table class="tpl-items-table tpl-gst-table">
        <thead>
          <tr style={{ backgroundColor: accent, color: '#ffffff' }}>
            <th class="col-num">#</th>
            <th class="col-desc">Description</th>
            <th class="col-right">HSN/SAC</th>
            <th class="col-right">Qty</th>
            <th class="col-right">Rate</th>
            <th class="col-right">Taxable</th>
            <th class="col-right">GST</th>
            <th class="col-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const line = totals.lineItems[idx];
            return (
              <tr key={item.id}>
                <td class="col-num">{idx + 1}</td>
                <td class="col-desc">{item.description || '—'}</td>
                <td class="col-right">{item.hsnSac || '—'}</td>
                <td class="col-right">{item.quantity}</td>
                <td class="col-right">{formatMoney(item.rateMinor, currency)}</td>
                <td class="col-right">
                  {formatMoney(line?.taxableMinor ?? 0, currency)}
                </td>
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

      {totals.taxBreakdown.length > 0 && (
        <div class="tpl-gst-summary">
          <div class="tpl-label">GST Tax Breakdown</div>
          <table class="tpl-gst-breakdown-table">
            <thead>
              <tr>
                <th>Tax Rate</th>
                <th class="col-right">Taxable Value</th>
                {totals.gstMode === 'intra' ? (
                  <>
                    <th class="col-right">CGST</th>
                    <th class="col-right">SGST</th>
                  </>
                ) : totals.gstMode === 'inter' ? (
                  <th class="col-right">IGST</th>
                ) : (
                  <th class="col-right">Tax</th>
                )}
                <th class="col-right">Total Tax</th>
              </tr>
            </thead>
            <tbody>
              {totals.taxBreakdown.map((row) => (
                <tr key={row.taxPercent}>
                  <td>{row.taxPercent}%</td>
                  <td class="col-right">
                    {formatMoney(row.taxableMinor, currency)}
                  </td>
                  {totals.gstMode === 'intra' ? (
                    <>
                      <td class="col-right">
                        {formatMoney(row.cgstMinor, currency)}
                      </td>
                      <td class="col-right">
                        {formatMoney(row.sgstMinor, currency)}
                      </td>
                    </>
                  ) : totals.gstMode === 'inter' ? (
                    <td class="col-right">
                      {formatMoney(row.igstMinor, currency)}
                    </td>
                  ) : (
                    <td class="col-right">
                      {formatMoney(row.taxMinor, currency)}
                    </td>
                  )}
                  <td class="col-right">{formatMoney(row.taxMinor, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div class="tpl-bottom-grid">
        <div class="tpl-notes-col">
          <div class="tpl-words-box">
            <div class="tpl-label">Total Invoice Value (In Words)</div>
            <div>{numberToWords(totals.grandTotalMinor, currency)}</div>
          </div>
          {invoice.paymentDetails && (
            <div>
              <div class="tpl-label">Bank / Payment Details</div>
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
              <div class="tpl-label">Terms &amp; Conditions</div>
              <div class="tpl-pre">{invoice.terms}</div>
            </div>
          )}
        </div>

        <div class="tpl-totals-col">
          <table class="tpl-totals-table">
            <tbody>
              <tr>
                <th>Total Before Discount</th>
                <td>{formatMoney(totals.subtotalMinor, currency)}</td>
              </tr>
              {totals.discountMinor > 0 && (
                <tr>
                  <th>Discount</th>
                  <td>-{formatMoney(totals.discountMinor, currency)}</td>
                </tr>
              )}
              <tr>
                <th>Taxable Value</th>
                <td>{formatMoney(totals.taxableSubtotalMinor, currency)}</td>
              </tr>
              {totals.gstMode === 'intra' ? (
                <>
                  <tr>
                    <th>Total CGST</th>
                    <td>{formatMoney(totals.cgstMinor, currency)}</td>
                  </tr>
                  <tr>
                    <th>Total SGST</th>
                    <td>{formatMoney(totals.sgstMinor, currency)}</td>
                  </tr>
                </>
              ) : totals.gstMode === 'inter' ? (
                <tr>
                  <th>Total IGST</th>
                  <td>{formatMoney(totals.igstMinor, currency)}</td>
                </tr>
              ) : (
                <tr>
                  <th>Total Tax</th>
                  <td>{formatMoney(totals.taxMinor, currency)}</td>
                </tr>
              )}
              {totals.shippingMinor > 0 && (
                <tr>
                  <th>Shipping / Other</th>
                  <td>{formatMoney(totals.shippingMinor, currency)}</td>
                </tr>
              )}
              <tr
                class="tpl-grand-row"
                style={{ borderTopColor: accent, color: accent }}
              >
                <th>Invoice Total</th>
                <td>{formatMoney(totals.grandTotalMinor, currency)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
