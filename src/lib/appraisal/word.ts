import type { FormField, FormValues } from '../../types/appraisal';

function escapeXml(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('\n', '</w:t><w:br/><w:t xml:space="preserve">');
}

function unescapeXml(text: string) {
  return text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'").replaceAll('&amp;', '&');
}

function replaceField(xml: string, field: FormField, value: string) {
  const { start, end, check, legacy } = field;
  if (legacy) {
    let n = 0;
    return xml.replace(/<w:checkBox>.*?<\/w:checkBox>/gs, box => n++ === start
      ? box.replace(/<w:checked[^>]*\/>/, '').replace('</w:checkBox>', '<w:checked w:val="1"/></w:checkBox>') : box);
  }
  const text = check ? '☒' : (start === end && start > 0 ? ' ' : '') + value + (field.suffix === ' đồng' ? ' ' : '');
  const nodes = [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)];
  if (!nodes.length) {
    if (start || end) throw Error('Sai vị trí trường ' + field.label);
    const run = '<w:r><w:t xml:space="preserve">' + escapeXml(text) + '</w:t></w:r>';
    return xml.replace('</w:p>', () => run + '</w:p>');
  }
  let offset = 0;
  let inserted = false;
  let result = xml;
  const replacements: { index: number; length: number; content: string }[] = [];
  for (const node of nodes) {
    const raw = unescapeXml(node[1]);
    const next = offset + raw.length;
    if ((next > start && offset < end) || (!inserted && start === end && start >= offset && start <= next)) {
      const content = raw.slice(0, Math.max(0, start - offset)) + (inserted ? '' : text) + raw.slice(Math.max(0, end - offset));
      replacements.push({ index: node.index, length: node[0].length, content: '<w:t xml:space="preserve">' + escapeXml(content) + '</w:t>' });
      inserted = true;
    }
    offset = next;
  }
  if (!inserted || end > offset) throw Error('Sai vị trí trường ' + field.label);
  for (const change of replacements.reverse()) {
    const before = result.slice(0, change.index);
    const inControl = check && before.lastIndexOf('<w:sdt>') > before.lastIndexOf('</w:sdt>');
    const prefix = inControl ? before.slice(0, before.lastIndexOf('<w:sdt>')) +
      before.slice(before.lastIndexOf('<w:sdt>')).replace(/<w14:checked [^>]*\/>/, '<w14:checked w14:val="1"/>') : before;
    result = prefix + change.content + result.slice(change.index + change.length);
  }
  return result;
}

export function fillWord(xml: string, fields: FormField[], values: FormValues) {
  const paragraphs = new Map<number, FormField[]>();
  for (const field of fields) {
    if (!values[field.id]?.trim()) continue;
    const index = Number(field.id.split('.')[0]);
    const list = paragraphs.get(index) ?? [];
    list.push(field);
    paragraphs.set(index, list);
  }
  if (!paragraphs.size) return xml;
  const starts = [...xml.matchAll(/<w:p(?=[ />])/g)];
  const parts: string[] = [];
  let cursor = 0;
  for (const [index, edits] of [...paragraphs].sort(([a], [b]) => a - b)) {
    const start = starts[index]?.index;
    const end = xml.indexOf('</w:p>', start) + 6;
    if (start == null || start < cursor || end < 6 || starts[index + 1]?.index < end) throw Error('Mẫu Word không khớp với ' + edits[0].label);
    let paragraph = xml.slice(start, end);
    if (edits[0].line !== undefined) {
      const lines: string[] = [];
      for (const edit of edits) lines[edit.line!] = values[edit.id];
      paragraph = replaceField(paragraph, edits[0], lines.join('\n'));
    } else for (const edit of edits.sort((a, b) => b.start - a.start)) {
      paragraph = replaceField(paragraph, edit, values[edit.id]);
    }
    parts.push(xml.slice(cursor, start), paragraph);
    cursor = end;
  }
  return parts.join('') + xml.slice(cursor);
}
