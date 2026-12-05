import type { Invoice, InvoiceTotals } from '../core/invoice';
import { ClassicTemplate } from './Classic';
import { GSTTemplate } from './GSTTemplate';
import { MinimalTemplate } from './Minimal';
import { ModernTemplate } from './Modern';

interface TemplateRendererProps {
  invoice: Invoice;
  totals: InvoiceTotals;
}

export function TemplateRenderer({ invoice, totals }: TemplateRendererProps) {
  switch (invoice.config.template) {
    case 'modern':
      return <ModernTemplate invoice={invoice} totals={totals} />;
    case 'minimal':
      return <MinimalTemplate invoice={invoice} totals={totals} />;
    case 'gst':
      return <GSTTemplate invoice={invoice} totals={totals} />;
    case 'classic':
    default:
      return <ClassicTemplate invoice={invoice} totals={totals} />;
  }
}
