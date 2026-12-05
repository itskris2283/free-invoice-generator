import { addDaysIsoDate, generateInvoiceNumber } from '../core/defaults';
import type { CurrencyCode, GstMode, InvoiceDetails as DetailsType } from '../core/invoice';
import { CURRENCY_LIST } from '../core/money';

interface InvoiceDetailsProps {
  details: DetailsType;
  gstMode: GstMode;
  errors: Record<string, string>;
  onChangeDetails: (next: DetailsType) => void;
  onChangeGstMode: (mode: GstMode) => void;
}

export function InvoiceDetails({
  details,
  gstMode,
  errors,
  onChangeDetails,
  onChangeGstMode,
}: InvoiceDetailsProps) {
  function updateField<K extends keyof DetailsType>(
    field: K,
    value: DetailsType[K]
  ) {
    onChangeDetails({ ...details, [field]: value });
  }

  function applyNetDays(days: number) {
    const due = addDaysIsoDate(details.issueDate, days);
    updateField('dueDate', due);
  }

  return (
    <section class="editor-section" aria-labelledby="heading-details">
      <h2 id="heading-details" class="section-title">
        Invoice Details
      </h2>

      <div class="form-grid">
        <div class="field">
          <label for="inv-number">Invoice Number *</label>
          <div class="input-with-btn">
            <input
              id="inv-number"
              type="text"
              value={details.invoiceNumber}
              onInput={(e) =>
                updateField(
                  'invoiceNumber',
                  (e.currentTarget as HTMLInputElement).value
                )
              }
            />
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              title="Generate a new invoice number"
              onClick={() => updateField('invoiceNumber', generateInvoiceNumber())}
            >
              New #
            </button>
          </div>
          {errors['details.invoiceNumber'] && (
            <span class="field-error">{errors['details.invoiceNumber']}</span>
          )}
        </div>

        <div class="field">
          <label for="inv-po">PO Number (Optional)</label>
          <input
            id="inv-po"
            type="text"
            value={details.poNumber ?? ''}
            placeholder="e.g. PO-2026-084"
            onInput={(e) =>
              updateField(
                'poNumber',
                (e.currentTarget as HTMLInputElement).value
              )
            }
          />
        </div>

        <div class="field">
          <label for="inv-issue-date">Issue Date *</label>
          <input
            id="inv-issue-date"
            type="date"
            value={details.issueDate}
            onInput={(e) =>
              updateField(
                'issueDate',
                (e.currentTarget as HTMLInputElement).value
              )
            }
          />
          {errors['details.issueDate'] && (
            <span class="field-error">{errors['details.issueDate']}</span>
          )}
        </div>

        <div class="field">
          <label for="inv-due-date">Due Date</label>
          <div class="input-with-btn">
            <input
              id="inv-due-date"
              type="date"
              value={details.dueDate}
              onInput={(e) =>
                updateField(
                  'dueDate',
                  (e.currentTarget as HTMLInputElement).value
                )
              }
            />
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick={() => applyNetDays(15)}
            >
              Net 15
            </button>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick={() => applyNetDays(30)}
            >
              Net 30
            </button>
          </div>
          {errors['details.dueDate'] && (
            <span class="field-error">{errors['details.dueDate']}</span>
          )}
        </div>

        <div class="field">
          <label for="inv-currency">Currency</label>
          <select
            id="inv-currency"
            value={details.currency}
            onChange={(e) =>
              updateField(
                'currency',
                (e.currentTarget as HTMLSelectElement).value as CurrencyCode
              )
            }
          >
            {CURRENCY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol.trim()}) — {c.name}
              </option>
            ))}
          </select>
        </div>

        <div class="field">
          <label for="inv-gst-mode">GST / Tax Mode</label>
          <select
            id="inv-gst-mode"
            value={gstMode}
            onChange={(e) =>
              onChangeGstMode(
                (e.currentTarget as HTMLSelectElement).value as GstMode
              )
            }
          >
            <option value="intra">Intra-state GST (CGST + SGST)</option>
            <option value="inter">Inter-state GST (IGST)</option>
            <option value="none">No GST (Standard Tax / None)</option>
          </select>
        </div>
      </div>
    </section>
  );
}
