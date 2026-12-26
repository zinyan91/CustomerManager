import {spacingCss,type DocsSpacing} from './docsSpacing';
import { docsFontStyle, type DocsFont } from './docsFont';
import { escapeHtml } from './escapeHtml';

export function buildDocumentPdfHtml(filename: string, docHtml: string, font: DocsFont, spacing:DocsSpacing={}): string {
  const isVhtt = docHtml.includes('vhtt-doc');
  const isBm04 = docHtml.includes('bm04');

  return `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(filename)}</title>
      <style>
        @page {
          size: A4 portrait;
          margin: ${isBm04 ? '20mm 20mm 20mm 25mm' : isVhtt ? '15mm 15mm 18mm 20mm' : '20mm 15mm 20mm 25mm'};
        }
        @media print {
          html, body {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
        * {
          box-sizing: border-box;
        }
        body {
          font-family: 'Times New Roman', Times, serif;
          font-size: ${isVhtt ? '11pt' : '13pt'};
          line-height: ${isVhtt ? '1.25' : '1.3'};
          color: #000000;
          margin: 0;
          padding: 0;
          background: #ffffff;
          text-align: justify;
        }
        h1 { 
          text-align: center; 
          font-size: 15pt; 
          font-weight: bold; 
          text-transform: uppercase; 
          margin-top: 10pt; 
          margin-bottom: 8pt; 
          page-break-after: avoid;
        }
        h2 { 
          text-align: left; 
          font-size: 13pt; 
          font-weight: bold; 
          text-transform: uppercase; 
          margin-top: 10pt; 
          margin-bottom: 4pt; 
          page-break-after: avoid;
        }
        h3 { 
          font-size: 13pt; 
          font-weight: bold; 
          margin-top: 8pt; 
          margin-bottom: 4pt; 
          page-break-after: avoid;
        }
        p { 
          margin-top: 2pt; 
          margin-bottom: 3.5pt; 
          text-align: justify; 
          line-height: 1.3; 
        }
        p.clause-p { 
          margin-top: 2pt; 
          margin-bottom: 3.5pt; 
          text-align: justify; 
          text-indent: 0; 
          line-height: 1.3; 
        }
        .no-indent,
        p.no-indent,
        p.clause-p.no-indent,
        div.no-indent {
          text-indent: 0 !important;
        }
        p.item-p { 
          text-indent: 0; 
          margin: 2pt 0; 
          text-align: justify; 
          line-height: 1.3; 
        }
        .text-center, .text-center p, .text-center div { text-align: center !important; }
        .text-right, p.text-right, p.clause-p.text-right, div.text-right { text-align: right !important; text-indent: 0 !important; }
        .text-left { text-align: left; }
        .font-bold { font-weight: bold; }
        .italic { font-style: italic; }
        .table-doc { 
          border-collapse: collapse; 
          width: 100%; 
          margin-top: 8pt; 
          margin-bottom: 8pt; 
          page-break-inside: auto;
        }
        .table-doc th, .table-doc td,
        .table-bordered th, .table-bordered td {
          border: 1px solid #000000;
          padding: 4pt 6pt;
          font-size: 11pt;
          vertical-align: top;
        }
        .table-borderless {
          border-collapse: collapse;
          width: 100%;
          border: none;
          margin-top: 4pt;
          margin-bottom: 4pt;
        }
        .table-borderless th, .table-borderless td {
          border: none;
          padding: 2.5pt 4pt;
          vertical-align: top;
        }
        .sig-table {
          width: 100%;
          table-layout: fixed;
          margin-top: 20pt;
          border-collapse: collapse;
          border: none;
          page-break-inside: avoid;
        }
        .sig-table td {
          line-height: 1.25;
          text-align: center;
          vertical-align: top;
          border: none;
          padding: 4px 6px;
        }
        .sig-space {
          height: 90px;
          line-height: 1.25;
        }
        .contract-meta-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 6pt;
          margin-bottom: 8pt;
        }
        .contract-meta-table td {
          padding: 2pt 4pt;
          font-size: 12pt;
          vertical-align: top;
          border: none;
        }
        .bm04-sheet {
          font-family: 'Arial Unicode MS', 'Arial', sans-serif;
          font-size: 11pt;
          line-height: 1.45;
          color: #000000;
          display: flex;
          flex-direction: column;
          min-height: calc(297mm - 45mm);
          box-sizing: border-box;
        }
        .bm04-header {
          display: flex;
          justify-content: flex-start;
          align-items: center;
          margin-bottom: 8pt;
        }
        .bm04-header img,
        .bm04-logo {
          max-height: 40pt;
          width: auto;
          object-fit: contain;
        }
        .bm04-date {
          font-style: italic;
          font-size: 11pt;
          margin-bottom: 10pt;
        }
        .bm04-title {
          text-align: center;
          font-size: 14pt;
          font-weight: bold;
          margin: 8pt 0 12pt 0;
          letter-spacing: 0.5pt;
        }
        .bm04-section-title {
          font-size: 11pt;
          font-weight: bold;
          margin-bottom: 6pt;
        }
        .bm04-sheet p {
          margin: 0 0 5pt 0;
          text-indent: 0;
          line-height: 1.4;
        }
        .bm04-sheet .bm04-name { margin-bottom: 6pt; }
        .bm04-fill { margin-bottom: 6pt; }
        .bm04-fill .doc-tab {
          display: inline-block;
          min-width: 30pt;
          margin: 0 4pt;
        }
        .bm04-bullet {
          padding-left: 24pt;
          text-indent: -14pt;
          margin-bottom: 5pt;
        }
        .bm04-bullet::before {
          content: '- ';
          padding-right: 4pt;
          font-weight: bold;
        }
        .bm04-sig {
          width: 100%;
          margin-top: 16pt;
          border-collapse: collapse;
          border: none;
          page-break-inside: avoid;
        }
        .bm04-sig td {
          width: 50%;
          vertical-align: top;
          border: none;
          padding: 0;
        }
        .bm04-footer {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          border-top: 0.5pt solid #000000;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-top: 3pt;
          font-size: 9pt;
          font-style: italic;
          background: #ffffff;
        }
        .vhtt-footer {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          border-top: 0.5pt solid #000000;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 8.5pt;
          font-style: italic;
          padding-top: 2.5pt;
          background: #ffffff;
        }
        ${docsFontStyle(font, 'body')}
        ${spacingCss(spacing, 'body')}
      </style>
    </head>
    <body>
      ${docHtml}
    </body>
    </html>
  `;
}
