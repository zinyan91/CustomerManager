import { downloadTextFile } from './download';

export { downloadTextFile, downloadBytes } from './download';
export const MIME_XLS = 'application/vnd.ms-excel;charset=utf-8';

export function downloadXls(html: string, fileName: string): void {
  downloadTextFile(html, fileName, MIME_XLS);
}

export function xlsShell(title: string, subtitle: string, tableHtml: string, note?: string): string {
  return `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8"/>
      <style>
        td, th { border: 1px solid #cbd5e1; padding: 6px; font-family: Arial, sans-serif; font-size: 11pt; }
      </style>
    </head>
    <body>
      <h2>${title}</h2>
      <p>${subtitle}</p>
      ${tableHtml}
      <p style="font-size:10pt;color:#475569;">
        ${note || 'Tiền giảm lãi = Số dư × (LSCV theo quy định − LS đề xuất) × Số ngày / 365 (Actual/365).'}
      </p>
    </body>
    </html>
  `;
}
