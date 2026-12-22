export function markdownCells(line: string) {
  const text = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return text.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
}

export function isTableHeader(line: string, divider?: string) {
  if (!divider?.includes('|') || !line.includes('|')) return false;
  const cells = markdownCells(divider);
  return cells.length === markdownCells(line).length && cells.every(cell => /^:?-{3,}:?$/.test(cell));
}
