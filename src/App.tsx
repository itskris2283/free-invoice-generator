import { useEffect, useMemo, useState } from 'preact/hooks';
import { calculateTotals } from './core/calculateTotals';
import { createBlankInvoice, createExampleInvoice } from './core/defaults';
import type { Invoice } from './core/invoice';
import { validateInvoice } from './core/schema';
import { InvoiceEditor } from './ui/InvoiceEditor';
import { LivePreview } from './ui/LivePreview';
import {
  clearSavedInvoice,
  loadSavedInvoice,
  saveInvoiceDraft,
} from './utils/storage';

type MobileTab = 'form' | 'preview';

export function App() {
  const [invoice, setInvoice] = useState<Invoice>(() => loadSavedInvoice());
  const [mobileTab, setMobileTab] = useState<MobileTab>('form');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);

  const totals = useMemo(() => calculateTotals(invoice), [invoice]);
  const validation = useMemo(() => validateInvoice(invoice), [invoice]);

  useEffect(() => {
    saveInvoiceDraft(invoice);
  }, [invoice]);

  function handleLoadExample() {
    setInvoice(createExampleInvoice());
    setShowValidation(false);
    setPdfError(null);
  }

  function handleClearData() {
    const confirmed = window.confirm(
      'Clear all saved business details, logo, and current invoice draft?'
    );
    if (!confirmed) return;
    clearSavedInvoice();
    setInvoice(createBlankInvoice());
    setShowValidation(false);
    setPdfError(null);
  }

  async function handleDownloadPdf() {
    setPdfError(null);
    if (!validation.valid) {
      setShowValidation(true);
    }
    setIsGeneratingPdf(true);
    try {
      // Lazy-load pdf-lib, fontkit, and Noto Sans only when requested.
      const { downloadInvoicePdf } = await import('./pdf/generatePdf');
      await downloadInvoicePdf(invoice, totals);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to generate PDF.';
      setPdfError(msg);
    } finally {
      setIsGeneratingPdf(false);
    }
  }

  return (
    <div class="app-shell">
      <header class="app-header">
        <div class="header-brand">
          <h1 class="app-title">Free Invoice Generator</h1>
          <span class="app-subtitle">
            Private &amp; browser-only — data stays on your device
          </span>
        </div>

        <div class="header-actions">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            onClick={handleLoadExample}
          >
            Load Example
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            onClick={handleClearData}
          >
            Clear My Data
          </button>
          <button
            type="button"
            class="btn btn-primary btn-sm mobile-only-download"
            disabled={isGeneratingPdf}
            onClick={handleDownloadPdf}
          >
            {isGeneratingPdf ? 'Generating...' : 'Download PDF'}
          </button>
        </div>
      </header>

      <section class="intro-bar" aria-label="Introduction">
        <div class="intro-inner">
          <div class="intro-copy">
            <h2 class="intro-heading">Create GST &amp; Multi-Currency Invoices in Seconds</h2>
            <p class="intro-text">
              Fill in your details, preview live across four templates, and download a
              selectable-text PDF. Everything runs locally in your browser — no signup, no
              tracking, and no server storage.
            </p>
          </div>
          <div class="intro-highlights">
            <span class="intro-chip">100% Browser-Only</span>
            <span class="intro-chip">CGST / SGST / IGST</span>
            <span class="intro-chip">4 PDF Templates</span>
          </div>
        </div>
      </section>

      <div class="mobile-tabs" role="tablist" aria-label="View mode">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'form'}
          class={`mobile-tab-btn ${mobileTab === 'form' ? 'active' : ''}`}
          onClick={() => setMobileTab('form')}
        >
          Edit Invoice
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'preview'}
          class={`mobile-tab-btn ${mobileTab === 'preview' ? 'active' : ''}`}
          onClick={() => setMobileTab('preview')}
        >
          Live Preview
        </button>
      </div>

      {pdfError && (
        <div class="banner-error" role="alert">
          PDF Error: {pdfError}
        </div>
      )}

      <main class="workspace">
        <div
          class={`pane pane-editor ${mobileTab === 'form' ? 'mobile-active' : 'mobile-hidden'}`}
        >
          <InvoiceEditor
            invoice={invoice}
            totals={totals}
            errors={showValidation ? validation.errors : {}}
            onChange={setInvoice}
          />
        </div>

        <div
          class={`pane pane-preview ${mobileTab === 'preview' ? 'mobile-active' : 'mobile-hidden'}`}
        >
          <LivePreview
            invoice={invoice}
            totals={totals}
            onChangeTemplate={(template) =>
              setInvoice((prev) => ({
                ...prev,
                config: { ...prev.config, template },
              }))
            }
            onChangeAccentColor={(accentColor) =>
              setInvoice((prev) => ({
                ...prev,
                config: { ...prev.config, accentColor },
              }))
            }
            onChangePageSize={(pageSize) =>
              setInvoice((prev) => ({
                ...prev,
                config: { ...prev.config, pageSize },
              }))
            }
            onDownloadPdf={handleDownloadPdf}
            isGeneratingPdf={isGeneratingPdf}
          />
        </div>
      </main>
    </div>
  );
}
