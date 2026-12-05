import type { GstMode } from './invoice';

export interface GstSplit {
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
}

/**
 * Splits a rounded line-item tax amount into CGST/SGST (intra-state)
 * or IGST (inter-state), or zeros all GST components when gstMode === 'none'.
 *
 * When splitting an odd minor-unit amount in intra-state mode, CGST receives
 * the floor half and SGST receives the remainder so cgst + sgst === taxMinor.
 */
export function splitGstTax(taxMinor: number, gstMode: GstMode): GstSplit {
  const safeTax = Math.max(0, Math.trunc(taxMinor));
  if (gstMode === 'intra') {
    const cgstMinor = Math.floor(safeTax / 2);
    const sgstMinor = safeTax - cgstMinor;
    return { cgstMinor, sgstMinor, igstMinor: 0 };
  }
  if (gstMode === 'inter') {
    return { cgstMinor: 0, sgstMinor: 0, igstMinor: safeTax };
  }
  return { cgstMinor: 0, sgstMinor: 0, igstMinor: 0 };
}
