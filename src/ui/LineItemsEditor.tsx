import { createLineItem } from '../core/defaults';
import type { CurrencyCode, LineItem, LineItemTotals } from '../core/invoice';
import { formatMoney } from '../core/money';
import { MoneyInput } from './MoneyInput';

interface LineItemsEditorProps {
  items: LineItem[];
  lineTotals: LineItemTotals[];
  currency: CurrencyCode;
  errors: Record<string, string>;
  onChange: (items: LineItem[]) => void;
}

export function LineItemsEditor({
  items,
  lineTotals,
  currency,
  errors,
  onChange,
}: LineItemsEditorProps) {
  function updateItem(index: number, patch: Partial<LineItem>) {
    const next = items.map((item, i) =>
      i === index ? { ...item, ...patch } : item
    );
    onChange(next);
  }

  function addItem() {
    onChange([...items, createLineItem()]);
  }

  function removeItem(index: number) {
    if (items.length <= 1) return;
    onChange(items.filter((_, i) => i !== index));
  }

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  }

  return (
    <section class="editor-section" aria-labelledby="heading-items">
      <div class="section-header-row">
        <h2 id="heading-items" class="section-title">
          Line Items
        </h2>
        <button type="button" class="btn btn-primary btn-sm" onClick={addItem}>
          + Add Item
        </button>
      </div>

      {errors['items'] && <p class="field-error">{errors['items']}</p>}

      <div class="items-list">
        {items.map((item, index) => {
          const computed = lineTotals[index];
          const descError = errors[`items.${index}.description`];
          const qtyError = errors[`items.${index}.quantity`];
          const taxError = errors[`items.${index}.taxPercent`];

          return (
            <div key={item.id} class="line-item-card">
              <div class="line-item-top">
                <span class="item-index">#{index + 1}</span>
                <div class="item-actions">
                  <button
                    type="button"
                    class="btn btn-secondary btn-xs"
                    disabled={index === 0}
                    aria-label={`Move item ${index + 1} up`}
                    onClick={() => moveItem(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    class="btn btn-secondary btn-xs"
                    disabled={index === items.length - 1}
                    aria-label={`Move item ${index + 1} down`}
                    onClick={() => moveItem(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger btn-xs"
                    disabled={items.length <= 1}
                    aria-label={`Remove item ${index + 1}`}
                    onClick={() => removeItem(index)}
                  >
                    Remove
                  </button>
                </div>
              </div>

              <div class="line-item-grid">
                <div class="field item-desc">
                  <label for={`item-desc-${item.id}`}>Description *</label>
                  <input
                    id={`item-desc-${item.id}`}
                    type="text"
                    value={item.description}
                    placeholder="Service or product description"
                    onInput={(e) =>
                      updateItem(index, {
                        description: (e.currentTarget as HTMLInputElement).value,
                      })
                    }
                  />
                  {descError && <span class="field-error">{descError}</span>}
                </div>

                <div class="field">
                  <label for={`item-hsn-${item.id}`}>HSN / SAC</label>
                  <input
                    id={`item-hsn-${item.id}`}
                    type="text"
                    value={item.hsnSac ?? ''}
                    placeholder="Optional"
                    onInput={(e) =>
                      updateItem(index, {
                        hsnSac: (e.currentTarget as HTMLInputElement).value,
                      })
                    }
                  />
                </div>

                <div class="field">
                  <label for={`item-qty-${item.id}`}>Qty</label>
                  <input
                    id={`item-qty-${item.id}`}
                    type="number"
                    min="0"
                    step="any"
                    value={item.quantity}
                    onInput={(e) => {
                      const val = parseFloat(
                        (e.currentTarget as HTMLInputElement).value
                      );
                      updateItem(index, {
                        quantity: Number.isFinite(val) && val >= 0 ? val : 0,
                      });
                    }}
                  />
                  {qtyError && <span class="field-error">{qtyError}</span>}
                </div>

                <div class="field">
                  <label for={`item-rate-${item.id}`}>Rate ({currency})</label>
                  <MoneyInput
                    id={`item-rate-${item.id}`}
                    valueMinor={item.rateMinor}
                    currency={currency}
                    onChangeMinor={(rateMinor) => updateItem(index, { rateMinor })}
                  />
                </div>

                <div class="field">
                  <label for={`item-tax-${item.id}`}>Tax %</label>
                  <input
                    id={`item-tax-${item.id}`}
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={item.taxPercent}
                    onInput={(e) => {
                      const val = parseFloat(
                        (e.currentTarget as HTMLInputElement).value
                      );
                      updateItem(index, {
                        taxPercent:
                          Number.isFinite(val) && val >= 0
                            ? Math.min(100, val)
                            : 0,
                      });
                    }}
                  />
                  {taxError && <span class="field-error">{taxError}</span>}
                </div>

                <div class="field item-amount">
                  <span class="field-label">Line Total</span>
                  <div class="computed-amount">
                    {formatMoney(computed?.lineTotalMinor ?? 0, currency)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
