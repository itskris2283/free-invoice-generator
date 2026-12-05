import { createBlankInvoice } from '../core/defaults';
import type { Invoice } from '../core/invoice';
import { sanitizeInvoice } from '../core/schema';

const STORAGE_KEY = 'invoice_gen_draft_v1';

export function loadSavedInvoice(): Invoice {
  const fallback = createBlankInvoice();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return sanitizeInvoice(parsed, fallback) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveInvoiceDraft(invoice: Invoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(invoice));
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}

export function clearSavedInvoice(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
