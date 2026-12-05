export type CurrencyCode =
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'KWD'
  | 'AUD'
  | 'CAD'
  | 'SGD'
  | 'AED';

export type DiscountType = 'percentage' | 'fixed';

export type GstMode = 'none' | 'intra' | 'inter';

export type TemplateId = 'classic' | 'modern' | 'minimal' | 'gst';

export type PageSize = 'A4' | 'Letter';

export interface BusinessInfo {
  name: string;
  address: string;
  email: string;
  phone: string;
  taxId: string;
  logoDataUrl?: string;
}

export interface ClientInfo {
  name: string;
  address: string;
  email: string;
  taxId: string;
}

export interface InvoiceDetails {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: CurrencyCode;
  poNumber?: string;
}

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  /** Unit rate stored in whole minor currency units (e.g. paise for INR, cents for USD). */
  rateMinor: number;
  /** Tax percentage, e.g. 18 for 18%. */
  taxPercent: number;
  hsnSac?: string;
}

export interface InvoiceConfig {
  gstMode: GstMode;
  template: TemplateId;
  accentColor: string;
  pageSize: PageSize;
}

export interface Invoice {
  business: BusinessInfo;
  client: ClientInfo;
  details: InvoiceDetails;
  items: LineItem[];
  discountType: DiscountType;
  /**
   * Percentage (0-100) when discountType === 'percentage',
   * or whole minor currency units when discountType === 'fixed'.
   */
  discountValue: number;
  /** Shipping or additional charges in whole minor currency units. */
  shippingMinor: number;
  notes: string;
  terms: string;
  paymentDetails: string;
  config: InvoiceConfig;
}

export interface LineItemTotals {
  id: string;
  subtotalMinor: number;
  discountMinor: number;
  taxableMinor: number;
  taxMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  lineTotalMinor: number;
}

export interface TaxBreakdownEntry {
  taxPercent: number;
  taxableMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  taxMinor: number;
}

export interface InvoiceTotals {
  currency: CurrencyCode;
  gstMode: GstMode;
  subtotalMinor: number;
  discountMinor: number;
  taxableSubtotalMinor: number;
  taxMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  shippingMinor: number;
  grandTotalMinor: number;
  lineItems: LineItemTotals[];
  taxBreakdown: TaxBreakdownEntry[];
}
