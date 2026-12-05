import type { Invoice, LineItem } from './invoice';

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIsoDate(baseIso: string, days: number): string {
  const parsed = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return todayIsoDate();
  }
  parsed.setDate(parsed.getDate() + days);
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateInvoiceNumber(): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const suffix = String(Math.floor(100 + Math.random() * 900));
  return `INV-${ym}-${suffix}`;
}

export function createLineItem(partial: Partial<LineItem> = {}): LineItem {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    id,
    description: '',
    quantity: 1,
    rateMinor: 0,
    taxPercent: 18,
    hsnSac: '',
    ...partial,
  };
}

export function createBlankInvoice(): Invoice {
  const issueDate = todayIsoDate();
  return {
    business: {
      name: '',
      address: '',
      email: '',
      phone: '',
      taxId: '',
    },
    client: {
      name: '',
      address: '',
      email: '',
      taxId: '',
    },
    details: {
      invoiceNumber: generateInvoiceNumber(),
      issueDate,
      dueDate: addDaysIsoDate(issueDate, 15),
      currency: 'INR',
      poNumber: '',
    },
    items: [createLineItem()],
    discountType: 'percentage',
    discountValue: 0,
    shippingMinor: 0,
    notes: '',
    terms: 'Payment due within 15 days of invoice date.',
    paymentDetails: '',
    config: {
      gstMode: 'intra',
      template: 'classic',
      accentColor: '#1e40af',
      pageSize: 'A4',
    },
  };
}

export function createExampleInvoice(): Invoice {
  const issueDate = todayIsoDate();
  return {
    business: {
      name: 'Kaveri Digital Works Pvt. Ltd.',
      address: '42 Indiranagar 100 Feet Road\nBengaluru, Karnataka 560038',
      email: 'accounts@kaveridigital.in',
      phone: '+91 80 4123 5678',
      taxId: '29AABCK1234F1Z5',
    },
    client: {
      name: 'Narmada Retail Systems',
      address: '18 Residency Road, Ashok Nagar\nBengaluru, Karnataka 560025',
      email: 'finance@narmadaretail.in',
      taxId: '29AAACN9876M1Z2',
    },
    details: {
      invoiceNumber: generateInvoiceNumber(),
      issueDate,
      dueDate: addDaysIsoDate(issueDate, 30),
      currency: 'INR',
      poNumber: 'PO-2026-084',
    },
    items: [
      createLineItem({
        description: 'Web Application Architecture & Frontend Development',
        quantity: 1,
        rateMinor: 8500000, // ₹85,000.00
        taxPercent: 18,
        hsnSac: '998314',
      }),
      createLineItem({
        description: 'UI/UX Design System & Responsive Templates',
        quantity: 20,
        rateMinor: 250000, // ₹2,500.00 / hr
        taxPercent: 18,
        hsnSac: '998313',
      }),
      createLineItem({
        description: 'Cloudflare Workers Deployment & Documentation',
        quantity: 1,
        rateMinor: 1500000, // ₹15,000.00
        taxPercent: 18,
        hsnSac: '998315',
      }),
    ],
    discountType: 'percentage',
    discountValue: 5,
    shippingMinor: 0,
    notes: 'Thank you for your business. Please quote the invoice number on remittance.',
    terms: '1. Payment is due within 30 days.\n2. Late payments may incur 1.5% monthly interest.',
    paymentDetails:
      'Bank: HDFC Bank, Indiranagar\nA/C No: 50200012345678\nIFSC: HDFC0000184\nUPI: kaveridigital@hdfcbank',
    config: {
      gstMode: 'intra',
      template: 'gst',
      accentColor: '#1e40af',
      pageSize: 'A4',
    },
  };
}
