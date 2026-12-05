import type {
  CurrencyCode,
  DiscountType,
  GstMode,
  Invoice,
  LineItem,
  PageSize,
  TemplateId,
} from './invoice';
import { CURRENCIES } from './money';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const VALID_CURRENCIES = new Set<string>(Object.keys(CURRENCIES));
const VALID_DISCOUNT_TYPES = new Set<string>(['percentage', 'fixed']);
const VALID_GST_MODES = new Set<string>(['none', 'intra', 'inter']);
const VALID_TEMPLATES = new Set<string>(['classic', 'modern', 'minimal', 'gst']);
const VALID_PAGE_SIZES = new Set<string>(['A4', 'Letter']);

function isValidEmail(email: string): boolean {
  if (email.trim() === '') return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateInvoice(invoice: Invoice): ValidationResult {
  const errors: Record<string, string> = {};

  if (!invoice.business.name.trim()) {
    errors['business.name'] = 'Business name is required.';
  }
  if (!isValidEmail(invoice.business.email)) {
    errors['business.email'] = 'Enter a valid business email.';
  }
  if (!invoice.client.name.trim()) {
    errors['client.name'] = 'Client name is required.';
  }
  if (!isValidEmail(invoice.client.email)) {
    errors['client.email'] = 'Enter a valid client email.';
  }
  if (!invoice.details.invoiceNumber.trim()) {
    errors['details.invoiceNumber'] = 'Invoice number is required.';
  }
  if (!invoice.details.issueDate) {
    errors['details.issueDate'] = 'Issue date is required.';
  }
  if (
    invoice.details.issueDate &&
    invoice.details.dueDate &&
    invoice.details.dueDate < invoice.details.issueDate
  ) {
    errors['details.dueDate'] = 'Due date cannot be earlier than issue date.';
  }

  if (invoice.items.length === 0) {
    errors['items'] = 'Add at least one line item.';
  }

  invoice.items.forEach((item, index) => {
    if (!item.description.trim()) {
      errors[`items.${index}.description`] = 'Description is required.';
    }
    if (!Number.isFinite(item.quantity) || item.quantity < 0) {
      errors[`items.${index}.quantity`] = 'Quantity must be 0 or greater.';
    }
    if (!Number.isFinite(item.rateMinor) || item.rateMinor < 0) {
      errors[`items.${index}.rateMinor`] = 'Rate must be 0 or greater.';
    }
    if (
      !Number.isFinite(item.taxPercent) ||
      item.taxPercent < 0 ||
      item.taxPercent > 100
    ) {
      errors[`items.${index}.taxPercent`] = 'Tax must be between 0% and 100%.';
    }
  });

  if (invoice.discountType === 'percentage') {
    if (
      !Number.isFinite(invoice.discountValue) ||
      invoice.discountValue < 0 ||
      invoice.discountValue > 100
    ) {
      errors['discountValue'] = 'Discount percentage must be between 0% and 100%.';
    }
  } else if (!Number.isFinite(invoice.discountValue) || invoice.discountValue < 0) {
    errors['discountValue'] = 'Discount amount must be 0 or greater.';
  }

  if (!Number.isFinite(invoice.shippingMinor) || invoice.shippingMinor < 0) {
    errors['shippingMinor'] = 'Shipping charges must be 0 or greater.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNonNegNumber(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0
    ? val
    : fallback;
}

function asNonNegInt(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0
    ? Math.trunc(val)
    : fallback;
}

/**
 * Safely parses unknown JSON data (e.g. from localStorage) into a valid Invoice,
 * falling back to `defaultInvoice` fields for any missing or malformed values.
 */
export function sanitizeInvoice(
  raw: unknown,
  defaultInvoice: Invoice
): Invoice | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const businessRaw = (obj.business ?? {}) as Record<string, unknown>;
  const clientRaw = (obj.client ?? {}) as Record<string, unknown>;
  const detailsRaw = (obj.details ?? {}) as Record<string, unknown>;
  const configRaw = (obj.config ?? {}) as Record<string, unknown>;

  const currency = VALID_CURRENCIES.has(asString(detailsRaw.currency))
    ? (detailsRaw.currency as CurrencyCode)
    : defaultInvoice.details.currency;

  const discountType = VALID_DISCOUNT_TYPES.has(asString(obj.discountType))
    ? (obj.discountType as DiscountType)
    : defaultInvoice.discountType;

  const gstMode = VALID_GST_MODES.has(asString(configRaw.gstMode))
    ? (configRaw.gstMode as GstMode)
    : defaultInvoice.config.gstMode;

  const template = VALID_TEMPLATES.has(asString(configRaw.template))
    ? (configRaw.template as TemplateId)
    : defaultInvoice.config.template;

  const pageSize = VALID_PAGE_SIZES.has(asString(configRaw.pageSize))
    ? (configRaw.pageSize as PageSize)
    : defaultInvoice.config.pageSize;

  const rawItems = Array.isArray(obj.items) ? obj.items : defaultInvoice.items;
  const items: LineItem[] = rawItems.map((entry, idx) => {
    const item = (entry && typeof entry === 'object' ? entry : {}) as Record<
      string,
      unknown
    >;
    return {
      id: asString(item.id) || `item-${idx + 1}`,
      description: asString(item.description),
      quantity: asNonNegNumber(item.quantity, 1),
      rateMinor: asNonNegInt(item.rateMinor, 0),
      taxPercent: Math.min(100, asNonNegNumber(item.taxPercent, 0)),
      hsnSac: asString(item.hsnSac),
    };
  });

  const accentRaw = asString(configRaw.accentColor, defaultInvoice.config.accentColor);
  const accentColor = /^#[0-9a-fA-F]{6}$/.test(accentRaw)
    ? accentRaw
    : defaultInvoice.config.accentColor;

  const logoRaw = businessRaw.logoDataUrl;
  const logoDataUrl =
    typeof logoRaw === 'string' && logoRaw.startsWith('data:image/')
      ? logoRaw
      : undefined;

  return {
    business: {
      name: asString(businessRaw.name, defaultInvoice.business.name),
      address: asString(businessRaw.address, defaultInvoice.business.address),
      email: asString(businessRaw.email, defaultInvoice.business.email),
      phone: asString(businessRaw.phone, defaultInvoice.business.phone),
      taxId: asString(businessRaw.taxId, defaultInvoice.business.taxId),
      logoDataUrl,
    },
    client: {
      name: asString(clientRaw.name, defaultInvoice.client.name),
      address: asString(clientRaw.address, defaultInvoice.client.address),
      email: asString(clientRaw.email, defaultInvoice.client.email),
      taxId: asString(clientRaw.taxId, defaultInvoice.client.taxId),
    },
    details: {
      invoiceNumber: asString(
        detailsRaw.invoiceNumber,
        defaultInvoice.details.invoiceNumber
      ),
      issueDate: asString(detailsRaw.issueDate, defaultInvoice.details.issueDate),
      dueDate: asString(detailsRaw.dueDate, defaultInvoice.details.dueDate),
      currency,
      poNumber: asString(detailsRaw.poNumber, defaultInvoice.details.poNumber ?? ''),
    },
    items: items.length > 0 ? items : defaultInvoice.items,
    discountType,
    discountValue:
      discountType === 'percentage'
        ? Math.min(100, asNonNegNumber(obj.discountValue, 0))
        : asNonNegInt(obj.discountValue, 0),
    shippingMinor: asNonNegInt(obj.shippingMinor, 0),
    notes: asString(obj.notes, defaultInvoice.notes),
    terms: asString(obj.terms, defaultInvoice.terms),
    paymentDetails: asString(obj.paymentDetails, defaultInvoice.paymentDetails),
    config: {
      gstMode,
      template,
      accentColor,
      pageSize,
    },
  };
}
