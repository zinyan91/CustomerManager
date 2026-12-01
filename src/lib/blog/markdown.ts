import { toBlogSlug } from './slug';

export interface BlogTocItem {
  id: string;
  level: 1 | 2 | 3;
  text: string;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInline(escapedText: string): string {
  return escapedText
    .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-surface border border-line/60 font-mono text-[11px] text-accent">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-ink">$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>');
}

function isTableDivider(line: string): boolean {
  const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
  return cells.length >= 2 && cells.every((c) => /^\s*:?-{2,}:?\s*$/.test(c));
}

function splitTableRow(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

export function extractToc(markdown: string): BlogTocItem[] {
  const items: BlogTocItem[] = [];
  const used = new Map<string, number>();
  for (const line of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const m = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const level = m[1].length as 1 | 2 | 3;
    const text = m[2].replace(/\*\*|\*|`/g, '').trim();
    const base = toBlogSlug(text);
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    items.push({ id: n === 1 ? base : `${base}-${n}`, level, text });
  }
  return items;
}

export function renderBlogMarkdown(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  const usedIds = new Map<string, number>();

  const nextHeadingId = (rawText: string) => {
    const clean = rawText.replace(/\*\*|\*|`/g, '').trim();
    const base = toBlogSlug(clean);
    const n = (usedIds.get(base) ?? 0) + 1;
    usedIds.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      out.push('<hr class="my-5 border-line/70" />');
      i += 1;
      continue;
    }

    const headingMatch = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3;
      const id = nextHeadingId(headingMatch[2]);
      const cls =
        level === 1
          ? 'text-lg sm:text-xl font-bold text-ink mt-6 mb-3 pb-2 border-b border-line/70'
          : level === 2
            ? 'text-base sm:text-lg font-bold text-accent mt-6 mb-2.5'
            : 'text-sm font-bold text-ink mt-4 mb-2';
      out.push(`<h${level} id="${id}" class="${cls}">${formatInline(escapeHtml(headingMatch[2]))}</h${level}>`);
      i += 1;
      continue;
    }

    // Bảng Markdown
    if (trimmed.startsWith('|') && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(lines[i]);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(splitTableRow(lines[i]));
        i += 1;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th class="text-left align-top whitespace-normal">${formatInline(escapeHtml(h))}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map(
          (row) =>
            `<tr>${headers
              .map((_, idx) => `<td class="align-top whitespace-normal">${formatInline(escapeHtml(row[idx] ?? ''))}</td>`)
              .join('')}</tr>`,
        )
        .join('')}</tbody>`;
      out.push(`<div class="my-4 overflow-x-auto border border-line/70 rounded-[var(--r-control)]"><table class="table-fintech">${thead}${tbody}</table></div>`);
      continue;
    }

    // Trích dẫn (Blockquote)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const inner = quoteLines.map((q) => formatInline(escapeHtml(q))).join('<br />');
      out.push(`<blockquote class="my-4 px-4 py-3 border-l-4 border-accent bg-accent-soft/40 rounded-r-[var(--r-control)] text-xs sm:text-sm text-ink leading-relaxed">${inner}</blockquote>`);
      continue;
    }

    // Danh sách không thứ tự
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i += 1;
      }
      out.push(
        `<ul class="my-3 pl-5 list-disc space-y-1.5 text-xs sm:text-sm text-ink leading-relaxed">${items
          .map((item) => `<li>${formatInline(escapeHtml(item))}</li>`)
          .join('')}</ul>`,
      );
      continue;
    }

    // Danh sách đánh số
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      out.push(
        `<ol class="my-3 pl-5 list-decimal space-y-1.5 text-xs sm:text-sm text-ink leading-relaxed">${items
          .map((item) => `<li>${formatInline(escapeHtml(item))}</li>`)
          .join('')}</ol>`,
      );
      continue;
    }

    // Đoạn văn thông thường
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s+|>\s?|[-*]\s+|\d+\.\s+|---+$)/.test(lines[i].trim()) &&
      !(lines[i].trim().startsWith('|') && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    out.push(`<p class="my-2.5 text-xs sm:text-sm text-ink leading-relaxed">${formatInline(escapeHtml(para.join(' ')))}</p>`);
  }

  return out.join('\n');
}
