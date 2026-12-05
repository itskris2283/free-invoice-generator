import type { Invoice, InvoiceTotals, PageSize, TemplateId } from '../core/invoice';
import { TemplateRenderer } from '../templates/TemplateRenderer';

interface LivePreviewProps {
  invoice: Invoice;
  totals: InvoiceTotals;
  onChangeTemplate: (template: TemplateId) => void;
  onChangeAccentColor: (color: string) => void;
  onChangePageSize: (pageSize: PageSize) => void;
  onDownloadPdf: () => void;
  isGeneratingPdf: boolean;
}

const TEMPLATE_OPTIONS: { id: TemplateId; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'modern', label: 'Modern' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'gst', label: 'GST Tax' },
];

const ACCENT_PRESETS = ['#1e40af', '#0f766e', '#374151', '#991b1b', '#6d28d9'];

export function LivePreview({
  invoice,
  totals,
  onChangeTemplate,
  onChangeAccentColor,
  onChangePageSize,
  onDownloadPdf,
  isGeneratingPdf,
}: LivePreviewProps) {
  const { template, accentColor, pageSize } = invoice.config;

  return (
    <div class="preview-panel">
      <div class="preview-toolbar">
        <div class="toolbar-group" role="group" aria-label="Invoice template">
          <span class="toolbar-label">Template</span>
          <div class="template-pills">
            {TEMPLATE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                class={`pill-btn ${template === opt.id ? 'active' : ''}`}
                aria-pressed={template === opt.id}
                onClick={() => onChangeTemplate(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div class="toolbar-row-secondary">
          <div class="toolbar-group">
            <label for="accent-picker" class="toolbar-label">
              Accent
            </label>
            <div class="accent-controls">
              {ACCENT_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  class={`color-dot ${accentColor.toLowerCase() === hex ? 'active' : ''}`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Select accent color ${hex}`}
                  onClick={() => onChangeAccentColor(hex)}
                />
              ))}
              <input
                id="accent-picker"
                type="color"
                value={accentColor}
                aria-label="Custom accent color"
                onInput={(e) =>
                  onChangeAccentColor(
                    (e.currentTarget as HTMLInputElement).value
                  )
                }
              />
            </div>
          </div>

          <div class="toolbar-group">
            <label for="page-size-select" class="toolbar-label">
              Page
            </label>
            <select
              id="page-size-select"
              value={pageSize}
              onChange={(e) =>
                onChangePageSize(
                  (e.currentTarget as HTMLSelectElement).value as PageSize
                )
              }
            >
              <option value="A4">A4</option>
              <option value="Letter">Letter</option>
            </select>
          </div>

          <button
            type="button"
            class="btn btn-primary"
            disabled={isGeneratingPdf}
            onClick={onDownloadPdf}
          >
            {isGeneratingPdf ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      <div class="preview-scroll">
        <div class={`paper-sheet paper-${pageSize.toLowerCase()}`}>
          <TemplateRenderer invoice={invoice} totals={totals} />
        </div>
      </div>
    </div>
  );
}
