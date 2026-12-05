import { useState } from 'preact/hooks';
import type { BusinessInfo } from '../core/invoice';
import { processLogoFile } from '../utils/logo';

interface BusinessFormProps {
  business: BusinessInfo;
  errors: Record<string, string>;
  onChange: (next: BusinessInfo) => void;
}

export function BusinessForm({ business, errors, onChange }: BusinessFormProps) {
  const [logoError, setLogoError] = useState<string | null>(null);

  function updateField<K extends keyof BusinessInfo>(
    field: K,
    value: BusinessInfo[K]
  ) {
    onChange({ ...business, [field]: value });
  }

  async function handleLogoUpload(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    setLogoError(null);
    const result = await processLogoFile(file);
    if (!result.ok) {
      setLogoError(result.error);
      return;
    }
    updateField('logoDataUrl', result.dataUrl);
  }

  return (
    <section class="editor-section" aria-labelledby="heading-business">
      <h2 id="heading-business" class="section-title">
        From (Your Business)
      </h2>

      <div class="form-grid">
        <div class="field full-width">
          <label for="biz-name">Business Name *</label>
          <input
            id="biz-name"
            type="text"
            value={business.name}
            placeholder="e.g. Kaveri Digital Works Pvt. Ltd."
            onInput={(e) =>
              updateField('name', (e.currentTarget as HTMLInputElement).value)
            }
          />
          {errors['business.name'] && (
            <span class="field-error">{errors['business.name']}</span>
          )}
        </div>

        <div class="field full-width">
          <label for="biz-address">Address</label>
          <textarea
            id="biz-address"
            rows={2}
            value={business.address}
            placeholder="Street, City, State, Postal Code"
            onInput={(e) =>
              updateField(
                'address',
                (e.currentTarget as HTMLTextAreaElement).value
              )
            }
          />
        </div>

        <div class="field">
          <label for="biz-email">Email</label>
          <input
            id="biz-email"
            type="email"
            value={business.email}
            placeholder="accounts@company.com"
            onInput={(e) =>
              updateField('email', (e.currentTarget as HTMLInputElement).value)
            }
          />
          {errors['business.email'] && (
            <span class="field-error">{errors['business.email']}</span>
          )}
        </div>

        <div class="field">
          <label for="biz-phone">Phone</label>
          <input
            id="biz-phone"
            type="tel"
            value={business.phone}
            placeholder="+91 98765 43210"
            onInput={(e) =>
              updateField('phone', (e.currentTarget as HTMLInputElement).value)
            }
          />
        </div>

        <div class="field">
          <label for="biz-taxid">GSTIN / VAT / Tax ID</label>
          <input
            id="biz-taxid"
            type="text"
            value={business.taxId}
            placeholder="e.g. 29AABCK1234F1Z5"
            onInput={(e) =>
              updateField('taxId', (e.currentTarget as HTMLInputElement).value)
            }
          />
        </div>

        <div class="field full-width">
          <label for="biz-logo">Business Logo (Optional — PNG/JPG, max 1 MB, processed locally)</label>
          <div class="logo-upload-box">
            <label for="biz-logo" class="btn btn-secondary btn-sm logo-upload-btn">
              {business.logoDataUrl ? 'Change Logo' : 'Upload Logo'}
            </label>
            <input
              id="biz-logo"
              type="file"
              accept="image/png,image/jpeg"
              class="sr-only-file"
              onChange={handleLogoUpload}
            />
            <span class="logo-hint">
              Resized in your browser and never uploaded to any server.
            </span>
            {business.logoDataUrl && (
              <div class="logo-preview-row">
                <img
                  src={business.logoDataUrl}
                  alt="Business logo preview"
                  class="logo-thumb"
                />
                <button
                  type="button"
                  class="btn btn-danger btn-xs"
                  onClick={() => updateField('logoDataUrl', undefined)}
                >
                  Remove Logo
                </button>
              </div>
            )}
          </div>
          {logoError && <span class="field-error">{logoError}</span>}
        </div>
      </div>
    </section>
  );
}
