import * as XLSX from 'xlsx';

function csvText(buffer: Uint8Array): string {
  if (buffer[0] === 0xff && buffer[1] === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
  if (buffer[0] === 0xfe && buffer[1] === 0xff) return new TextDecoder('utf-16be').decode(buffer);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1258').decode(buffer);
  }
}

export function readReportWorkbook(buffer: Uint8Array, name: string) {
  if (!/\.csv$/i.test(name)) return XLSX.read(buffer, { type: 'array' });
  const csv = csvText(buffer);
  const first = csv.split(/\r?\n/, 15).find(line => /[\t;,]/.test(line)) ?? '';
  const FS = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
  return XLSX.read(csv, { type: 'string', raw: true, FS });
}
