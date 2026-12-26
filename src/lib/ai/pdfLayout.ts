export interface PdfPageIndex {
  text: string;
  needsOriginal: boolean;
  scan?: boolean;
  searchable?: boolean;
}

interface Fragment {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

interface Cell {
  left: number;
  right: number;
  text: string;
}

interface Row {
  y: number;
  height: number;
  cells: Cell[];
}

function groupRows(items: Fragment[]) {
  const rows: Row[] = [];
  for (const { str, transform, width, height } of items) {
    const [, , , , left, y] = transform;
    let row = rows.at(-1);
    if (!row || Math.abs(y - row.y) > Math.max(1, Math.min(row.height, height) * 0.32)) {
      row = { y, height, cells: [] };
      rows.push(row);
    }
    row.cells.push({ left, right: left + width, text: str.trim() });
  }
  for (const row of rows) {
    const cells: Cell[] = [];
    for (const cell of row.cells.sort((a, b) => a.left - b.left)) {
      const previous = cells.at(-1);
      const gap = previous ? cell.left - previous.right : Infinity;
      if (previous && gap < row.height * 0.85) {
        previous.text += (gap > row.height * 0.12 ? ' ' : '') + cell.text;
        previous.right = Math.max(previous.right, cell.right);
      } else cells.push(cell);
    }
    row.cells = cells;
  }
  return rows;
}

function renderGroup(rows: Row[]) {
  const columns = rows.reduce((best, row) => row.cells.length > best.length ? row.cells : best, rows[0].cells);
  const numeric = rows.some(row => row.cells.slice(1).some(cell => /[\d%]/.test(cell.text)));
  if (columns.length > 24) return { text: rows.map(row => row.cells.map(c => c.text).join('\t')).join('\n'), uncertain: true };
  const aligned = rows.map(row => {
    const values = columns.map(() => '');
    let last = -1;
    for (const cell of row.cells) {
      const index = columns.findIndex((anchor, i) => i > last &&
        Math.min(Math.abs(anchor.left - cell.left), Math.abs(anchor.right - cell.right),
          Math.abs(anchor.left + anchor.right - cell.left - cell.right) / 2) <= row.height);
      if (index < 0) return;
      values[index] = cell.text;
      last = index;
    }
    return values;
  });
  if (rows.length >= 2 && aligned.every(values => values !== undefined)) {
    if (columns.length === 2 && !numeric && rows.length >= 3 &&
        rows.every(row => row.cells.every(cell => cell.text.length > 18))) {
      return { text: [0, 1].map(i => rows.map(row => row.cells[i].text).join('\n')).join('\n\n'), uncertain: true };
    }
    if (numeric && columns.length <= 24) {
      const lines = aligned.map(values => '| ' + values.map(value => value.replaceAll('|', '\\|')).join(' | ') + ' |');
      if (rows[0].cells.slice(1).some(cell => /[a-zA-ZÀ-ỹ]|^(19|20)\d\d$/.test(cell.text))) {
        lines.splice(1, 0, '| ' + columns.map(() => '---').join(' | ') + ' |');
      }
      return { text: lines.join('\n'), uncertain: aligned.some(values => values.includes('')) };
    }
  }
  return { text: rows.map(row => row.cells.map(cell => cell.text).join('\t')).join('\n'), uncertain: true };
}

export function pdfLayout(items: Fragment[]) {
  const visible = items.filter(item => item.str.trim());
  if (visible.some(({ transform: [a, b, , d] }) => a <= 0 || d <= 0 || Math.abs(b) > 0.1)) {
    return { text: visible.map(item => item.str).join(' '), uncertain: true };
  }
  const rows = groupRows(visible.sort((a, b) => b.transform[5] - a.transform[5]));
  const lines: string[] = [];
  let uncertain = false;
  for (let i = 0; i < rows.length;) {
    const first = rows[i++];
    if (first.cells.length === 1) {
      lines.push(first.cells[0].text);
      continue;
    }
    const group = [first];
    while (i < rows.length && rows[i].cells.length > 1 &&
        rows[i - 1].y - rows[i].y <= 2.5 * Math.max(rows[i].height, first.height)) group.push(rows[i++]);
    const rendered = renderGroup(group);
    lines.push(rendered.text);
    uncertain ||= rendered.uncertain;
  }
  return { text: lines.join('\n'), uncertain };
}
