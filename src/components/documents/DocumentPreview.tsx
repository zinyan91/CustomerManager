import {readSpacing} from '../../lib/docsSpacingStore';
import {spacingCss,parseSpacing} from '../../lib/docsSpacing';
import {useSpacingSnapshot} from '../../hooks/useSpacingSnapshot';
import { readDocsFont, useDocsFont } from '../../hooks/useDocsFont';
import { docsFontStyle } from '../../lib/docsFont';
import { buildDocumentPdfHtml } from '../../lib/documentPdfHtml';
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
  return printHtmlDoc(buildDocumentPdfHtml(filename, docHtml, readDocsFont(),readSpacing()), filename);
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
  const spacing=parseSpacing(useSpacingSnapshot());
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
          @media print {
            .a4-sheet-container,
            .a4-sheet-container * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          }
          ${docsFontStyle(font,'.a4-sheet-container.a4-sheet-container.a4-sheet-container')}
          ${spacingCss(spacing,'.a4-sheet-container.a4-sheet-container.a4-sheet-container')}
        `}</style>
        <div
          className="a4-sheet-container"
          dangerouslySetInnerHTML={{ __html: docHtml }}
        />
      </div>
    </div>
  );
};
