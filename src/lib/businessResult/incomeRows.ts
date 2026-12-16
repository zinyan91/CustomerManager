import type { IncomeReport } from '../../types/businessResult';

function rank(label: string) {
  if (/^[A-E]\./.test(label)) return 0;
  if (/^[A-E]\d+\./.test(label)) return 1;
  if (/^[IVX]+\./.test(label)) return 2;
  if (/^\d+\./.test(label)) return 3;
  return 4;
}

export function incomeRows(rows: IncomeReport['rows'], hidden: string[]) {
  const parents: { rank: number; hidden: boolean }[] = [];
  return rows.map((row, index) => {
    const id = index + ':' + row.label;
    const order = rank(row.label);
    while (parents.length && parents[parents.length - 1].rank >= order) parents.pop();
    const depth = parents.length;
    const inherited = parents.some(parent => parent.hidden);
    const visible = !inherited && !hidden.includes(id);
    parents.push({ rank: order, hidden: !visible });
    return { ...row, id, depth, visible, inherited, detail: order >= 3 };
  });
}
