import { readDocsFont, useDocsFont } from '../../hooks/useDocsFont';
import { docsFontStyle } from '../../lib/docsFont';
import { formatWordBytes } from '../../lib/docsWordFont';
import React from 'react';
import { Download, Printer } from 'lucide-react';
import type { UiClasses } from '../../lib/uiClasses';
import { printHtmlDoc } from '../../lib/printHtmlDoc';
import { downloadBytes } from '../../lib/xlsExport';
import { htmlToDocx, MIME_DOCX } from '../../lib/docxWriter';
import { Toast } from '../Toast';
import { useToast } from '../../hooks/useToast';

async function exportToWordDocx(filename: string, docHtml: string) {
  downloadBytes(await formatWordBytes(htmlToDocx(docHtml),readDocsFont()), `${filename}.docx`, MIME_DOCX);
}

function exportToPDFOnly(filename: string, docHtml: string): boolean {
  const isVhtt = docHtml.includes('vhtt-doc');
  const isBm04 = docHtml.includes('bm04');
  const pdfHtml = `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8" />
      <title>${filename}</title>
      <style>
        @page {
          size: A4 portrait;
          margin: ${isBm04 ? '20mm 20mm 20mm 25mm' : isVhtt ? '15mm 15mm 18mm 20mm' : '20mm 15mm 20mm 25mm'};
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
        ${docsFontStyle(readDocsFont(),'body')}
      </style>
    </head>
    <body>
      ${docHtml}
    </body>
    </html>
  `;

  return printHtmlDoc(pdfHtml, filename);
}

export interface DocumentAttachment {
  title: string;
  filename: string;
  html: string;
}

interface DocumentPreviewProps {
  styles: UiClasses;
  docTitle: string;
  docFilename: string;
  docHtml: string;
  attachment?: DocumentAttachment;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  styles: _styles,
  docTitle,
  docFilename,
  docHtml,
  attachment,
}) => {
  const font = useDocsFont();
  const { toast, show, dismiss } = useToast();

  return (
    <div className="flex flex-col h-full overflow-hidden font-app">
      <Toast toast={toast} onDismiss={dismiss} />

      <div className="p-3.5 sm:p-4 border-b border-line/60 bg-surface/50 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] uppercase font-bold text-ink-faint tracking-wider block mb-0.5">XEM TRƯỚC VĂN BẢN</span>
          <h2 className="font-bold text-sm sm:text-base text-accent tracking-tight">{docTitle}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportToWordDocx(docFilename, docHtml)}
            className="flex items-center space-x-1.5 bg-accent hover:opacity-90 text-accent-ink font-bold text-xs px-3.5 py-2 rounded-xl transition-all shadow-md shadow-accent/20 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Tải Word (.docx)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!exportToPDFOnly(docFilename, docHtml)) {
                show('error', 'Không mở được bản in. Tải lại trang rồi thử lại.');
              }
            }}
            className="flex items-center space-x-1.5 bg-neg hover:opacity-90 text-accent-ink font-bold text-xs px-3.5 py-2 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>In / Xuất PDF</span>
          </button>
          {attachment && (
            <div className="flex items-center gap-1.5 pl-2 border-l border-line/60">
              <span className="text-ink-faint text-[10px] uppercase font-bold tracking-wider mr-1">Kèm:</span>
              <button
                type="button"
                onClick={() => exportToWordDocx(attachment.filename, attachment.html)}
                className="flex items-center space-x-1.5 bg-surface border border-accent/60 text-accent font-bold text-xs px-3 py-2 rounded-xl transition-all hover:bg-accent-soft shadow-2xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{attachment.title} (.docx)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!exportToPDFOnly(attachment.filename, attachment.html)) {
                    show('error', 'Không mở được bản in. Tải lại trang rồi thử lại.');
                  }
                }}
                className="flex items-center space-x-1.5 bg-surface border border-line/70 text-ink-muted font-bold text-xs px-3 py-2 rounded-xl transition-all hover:border-accent hover:text-accent shadow-2xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto bg-surface/30 p-0 sm:p-2.5 flex justify-center">

        <style>{`
          .a4-sheet-container {
            font-family: 'Times New Roman', Times, serif !important;
            font-size: 13pt !important;
            line-height: 1.3 !important;
            color: #000000 !important;
            background-color: #ffffff !important;
            width: 100% !important;
            max-width: 100% !important;
            min-height: 297mm;
            padding: 20px 16px !important;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1) !important;
            box-sizing: border-box;
          }
          @media (min-width: 640px) {
            .a4-sheet-container {
              padding: 20mm 15mm 20mm 25mm !important;
            }
          }
          .a4-sheet-container h1 {
            text-align: center !important;
            font-size: 15pt !important;
            font-weight: bold !important;
            text-transform: uppercase !important;
            margin-top: 10pt !important;
            margin-bottom: 8pt !important;
            line-height: 1.3 !important;
            letter-spacing: normal !important;
          }
          .a4-sheet-container h2 {
            font-size: 13pt !important;
            font-weight: bold !important;
            text-transform: uppercase !important;
            margin-top: 10pt !important;
            margin-bottom: 4pt !important;
            text-align: left !important;
          }
          .a4-sheet-container p {
            margin-top: 2pt !important;
            margin-bottom: 3.5pt !important;
            text-align: justify !important;
            line-height: 1.3 !important;
          }
          .a4-sheet-container p.item-p {
            text-indent: 0 !important;
            margin: 2pt 0 !important;
            text-align: justify !important;
            line-height: 1.3 !important;
          }
          .a4-sheet-container p.clause-p {
            margin-top: 2pt !important;
            margin-bottom: 3.5pt !important;
            text-align: justify !important;
            text-indent: 0 !important;
            line-height: 1.3 !important;
          }
          .a4-sheet-container .bm04-sheet {
            font-family: 'Arial Unicode MS', 'Arial', sans-serif !important;
            font-size: 11pt !important;
            line-height: 1.45 !important;
            display: flex !important;
            flex-direction: column !important;
            min-height: calc(297mm - 45mm) !important;
            box-sizing: border-box !important;
          }
          .a4-sheet-container .bm04-header {
            display: flex !important;
            justify-content: flex-start !important;
            align-items: center !important;
            margin-bottom: 8pt !important;
          }
          .a4-sheet-container .bm04-header img,
          .a4-sheet-container .bm04-logo {
            max-height: 40pt !important;
            width: auto !important;
            object-fit: contain !important;
          }
          .a4-sheet-container .bm04-date {
            font-style: italic !important;
            font-size: 11pt !important;
            margin-bottom: 10pt !important;
          }
          .a4-sheet-container .bm04-title {
            text-align: center !important;
            font-size: 14pt !important;
            font-weight: bold !important;
            margin: 8pt 0 12pt 0 !important;
            letter-spacing: 0.5pt !important;
          }
          .a4-sheet-container .bm04-section-title {
            font-size: 11pt !important;
            font-weight: bold !important;
            margin-bottom: 6pt !important;
          }
          .a4-sheet-container .bm04-sheet p {
            margin: 0 0 5pt 0 !important;
            text-indent: 0 !important;
            line-height: 1.4 !important;
          }
          .a4-sheet-container .bm04-bullet {
            padding-left: 24pt !important;
            text-indent: -14pt !important;
            margin-bottom: 5pt !important;
          }
          .a4-sheet-container .bm04-bullet::before {
            content: '- ' !important;
            padding-right: 4pt !important;
            font-weight: bold !important;
          }
          .a4-sheet-container .bm04-footer {
            border-top: 0.5pt solid #000000 !important;
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            margin-top: auto !important;
            padding-top: 3pt !important;
            font-size: 9pt !important;
            font-style: italic !important;
            width: 100% !important;
          }
          .a4-sheet-container:has(.bm04-sheet) {
            padding: 20mm 20mm 20mm 25mm !important;
          }
          .a4-sheet-container:has(.vhtt-doc) {
            padding: 15mm 15mm 15mm 20mm !important;
          }
          .a4-sheet-container .vhtt-doc {
            font-family: 'Times New Roman', Times, serif !important;
            font-size: 11pt !important;
            line-height: 1.25 !important;
            display: flex !important;
            flex-direction: column !important;
            min-height: calc(297mm - 30mm) !important;
            box-sizing: border-box !important;
          }
          .a4-sheet-container .vhtt-doc p {
            margin: 1.5pt 0 !important;
            line-height: 1.25 !important;
            text-align: justify !important;
          }
          .a4-sheet-container .vhtt-doc p.empty-p {
            min-height: 0.4em !important;
            margin: 0.5pt 0 !important;
          }
          .a4-sheet-container .vhtt-doc h1 {
            font-size: 13pt !important;
            margin-top: 4pt !important;
            margin-bottom: 4pt !important;
            line-height: 1.25 !important;
          }
          .a4-sheet-container .vhtt-doc table {
            margin: 3pt 0 !important;
          }
          .a4-sheet-container .vhtt-doc .sig-table {
            margin-top: 8pt !important;
          }
          .a4-sheet-container .vhtt-doc .vhtt-footer {
            border-top: 0.5pt solid #000000 !important;
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            margin-top: auto !important;
            padding-top: 2.5pt !important;
            font-size: 8.5pt !important;
            font-style: italic !important;
            line-height: 1.2 !important;
            width: 100% !important;
          }
          .a4-sheet-container .no-indent,
          .a4-sheet-container p.no-indent,
          .a4-sheet-container p.clause-p.no-indent,
          .a4-sheet-container div.no-indent {
            text-indent: 0 !important;
          }
          .a4-sheet-container .text-center,
          .a4-sheet-container .text-center p,
          .a4-sheet-container .text-center div {
            text-align: center !important;
          }
          .a4-sheet-container .text-right,
          .a4-sheet-container p.text-right,
          .a4-sheet-container p.clause-p.text-right,
          .a4-sheet-container div.text-right {
            text-align: right !important;
            text-indent: 0 !important;
          }
          .a4-sheet-container .font-bold {
            font-weight: bold !important;
          }
          .a4-sheet-container .font-italic {
            font-style: italic !important;
          }
          .a4-sheet-container .table-doc,
          .a4-sheet-container .table-bordered {
            border-collapse: collapse !important;
            width: 100% !important;
            margin-top: 8pt !important;
            margin-bottom: 8pt !important;
          }
          .a4-sheet-container .table-doc th,
          .a4-sheet-container .table-doc td,
          .a4-sheet-container .table-bordered th,
          .a4-sheet-container .table-bordered td {
            border: 1px solid #000000 !important;
            padding: 4pt 6pt !important;
            font-size: 11pt !important;
          }
          .a4-sheet-container .table-borderless {
            border-collapse: collapse !important;
            width: 100% !important;
            border: none !important;
            margin-top: 4pt !important;
            margin-bottom: 4pt !important;
          }
          .a4-sheet-container .table-borderless th,
          .a4-sheet-container .table-borderless td {
            border: none !important;
            padding: 2.5pt 4pt !important;
          }
          .a4-sheet-container .sig-table {
            width: 100% !important;
            table-layout: fixed !important;
            margin-top: 20pt !important;
            border-collapse: collapse !important;
            border: none !important;
          }
          .a4-sheet-container .sig-space {
            height: 90px !important;
            line-height: 1.25 !important;
          }
          .a4-sheet-container .sig-table td {
            line-height: 1.25 !important;
            text-align: center !important;
            vertical-align: top !important;
            border: none !important;
            padding: 4px 6px !important;
          }
          ${docsFontStyle(font,'.a4-sheet-container.a4-sheet-container.a4-sheet-container')}
        `}</style>
        <div
          className="a4-sheet-container"
          dangerouslySetInnerHTML={{ __html: docHtml }}
        />
      </div>
    </div>
  );
};
