import type { DiscountType, Invoice, InvoiceTotals } from '../core/invoice';
import { BusinessForm } from './BusinessForm';
import { ClientForm } from './ClientForm';
import { InvoiceDetails } from './InvoiceDetails';
import { LineItemsEditor } from './LineItemsEditor';
import { MoneyInput } from './MoneyInput';

interface InvoiceEditorProps {
  invoice: Invoice;
  totals: InvoiceTotals;
  errors: Record<string, string>;
  onChange: (next: Invoice) => void;
}

export function InvoiceEditor({
  invoice,
  totals,
  errors,
  onChange,
}: InvoiceEditorProps) {
  const currency = invoice.details.currency;

  function handleDiscountTypeChange(nextType: DiscountType) {
    onChange({
      ...invoice,
      discountType: nextType,
      discountValue: 0,
    });
  }

  return (
    <div class="invoice-editor">
      <BusinessForm
        business={invoice.business}
        errors={errors}
        onChange={(business) => onChange({ ...invoice, business })}
      />

      <ClientForm
        client={invoice.client}
        errors={errors}
        onChange={(client) => onChange({ ...invoice, client })}
      />

      <InvoiceDetails
        details={invoice.details}
        gstMode={invoice.config.gstMode}
        errors={errors}
        onChangeDetails={(details) => onChange({ ...invoice, details })}
        onChangeGstMode={(gstMode) =>
          onChange({ ...invoice, config: { ...invoice.config, gstMode } })
        }
      />

      <LineItemsEditor
        items={invoice.items}
        lineTotals={totals.lineItems}
        currency={currency}
        errors={errors}
        onChange={(items) => onChange({ ...invoice, items })}
      />

      <section class="editor-section" aria-labelledby="heading-charges">
        <h2 id="heading-charges" class="section-title">
          Discount &amp; Additional Charges
        </h2>
        <div class="form-grid">
          <div class="field">
            <label for="discount-type">Discount Type</label>
            <select
              id="discount-type"
              value={invoice.discountType}
              onChange={(e) =>
                handleDiscountTypeChange(
                  (e.currentTarget as HTMLSelectElement).value as DiscountType
                )
              }
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount ({currency})</option>
            </select>
          </div>

          <div class="field">
            <label for="discount-value">
              {invoice.discountType === 'percentage'
                ? 'Discount (%)'
                : `Discount (${currency})`}
            </label>
            {invoice.discountType === 'percentage' ? (
              <input
                id="discount-value"
                type="number"
                min="0"
                max="100"
                step="any"
                value={invoice.discountValue}
                onInput={(e) => {
                  const val = parseFloat(
                    (e.currentTarget as HTMLInputElement).value
                  );
                  onChange({
                    ...invoice,
                    discountValue:
                      Number.isFinite(val) && val >= 0
                        ? Math.min(100, val)
                        : 0,
                  });
                }}
              />
            ) : (
              <MoneyInput
                id="discount-value"
                valueMinor={invoice.discountValue}
                currency={currency}
                onChangeMinor={(discountValue) =>
                  onChange({ ...invoice, discountValue })
                }
              />
            )}
            {errors['discountValue'] && (
              <span class="field-error">{errors['discountValue']}</span>
            )}
          </div>

          <div class="field">
            <label for="shipping-charges">Shipping / Other Charges ({currency})</label>
            <MoneyInput
              id="shipping-charges"
              valueMinor={invoice.shippingMinor}
              currency={currency}
              onChangeMinor={(shippingMinor) =>
                onChange({ ...invoice, shippingMinor })
              }
            />
            {errors['shippingMinor'] && (
              <span class="field-error">{errors['shippingMinor']}</span>
            )}
          </div>
        </div>
      </section>

      <section class="editor-section" aria-labelledby="heading-notes">
        <h2 id="heading-notes" class="section-title">
          Notes, Terms &amp; Payment Details
        </h2>
        <div class="form-grid">
          <div class="field full-width">
            <label for="inv-payment">Payment Information</label>
            <textarea
              id="inv-payment"
              rows={3}
              value={invoice.paymentDetails}
              placeholder="Bank name, Account number, IFSC / SWIFT, UPI ID..."
              onInput={(e) =>
                onChange({
                  ...invoice,
                  paymentDetails: (e.currentTarget as HTMLTextAreaElement).value,
                })
              }
            />
          </div>

          <div class="field">
            <label for="inv-notes">Notes</label>
            <textarea
              id="inv-notes"
              rows={2}
              value={invoice.notes}
              placeholder="Thank you note or delivery instructions"
              onInput={(e) =>
                onChange({
                  ...invoice,
                  notes: (e.currentTarget as HTMLTextAreaElement).value,
                })
              }
            />
          </div>

          <div class="field">
            <label for="inv-terms">Terms &amp; Conditions</label>
            <textarea
              id="inv-terms"
              rows={2}
              value={invoice.terms}
              placeholder="Payment terms, late fee policy..."
              onInput={(e) =>
                onChange({
                  ...invoice,
                  terms: (e.currentTarget as HTMLTextAreaElement).value,
                })
              }
            />
          </div>
        </div>
      </section>
    </div>
  );
}
