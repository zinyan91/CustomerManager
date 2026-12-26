export function vhttParty(fields: Record<string, unknown>) {
  return {
    name: String(fields.name1 || fields.customerName || fields.repName || fields.companyName || ''),
    cif: String(fields.cif1 || fields.cif || ''),
  };
}
