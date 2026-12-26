export type DocsSpacing = { line?: number; before?: number; after?: number };

export const spacingFields = [
  { key: 'line', label: 'Giãn dòng', min: 0.5, max: 3 },
  { key: 'before', label: 'Trước đoạn (pt)', min: 0, max: 72 },
  { key: 'after', label: 'Sau đoạn (pt)', min: 0, max: 72 },
] as const;

export function spacingInput(text:string, field:typeof spacingFields[number]) {
  const raw=text.trim().replace(',', '.');
  if (!raw) return undefined;
  const n=Number(raw);
  return /^(?:\d+\.?\d*|\.\d+)$/.test(raw) && n>=field.min && n<=field.max ? n : null;
}

export function parseSpacing(raw: string): DocsSpacing {
  if (!raw) return {};
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return {}; }
  if (!value || typeof value !== 'object') return {};
  const result: DocsSpacing = {};
  for (const {key,min,max} of spacingFields) {
    const n = (value as Record<string,unknown>)[key];
    if (typeof n === 'number' && n >= min && n <= max) result[key] = n;
  }
  return result;
}

export function spacingCss({line,before,after}: DocsSpacing, root: string) {
  const rules = [
    line !== undefined && 'line-height:'+line+' !important;',
    before !== undefined && 'margin-top:'+before+'pt !important;',
    after !== undefined && 'margin-bottom:'+after+'pt !important;',
  ].filter(Boolean).join('');
  return rules ? root+' :is(p,h1,h2,h3,h4,h5,h6,li):not(.bm04-footer *, .vhtt-footer *){'+rules+'}' : '';
}

export function wordSpacing({line,before,after}: DocsSpacing) {
  return {
    ...(line === undefined ? {} : {line:Math.round(line*240),lineRule:'auto'}),
    ...(before === undefined ? {} : {before:Math.round(before*20),beforeAutospacing:0}),
    ...(after === undefined ? {} : {after:Math.round(after*20),afterAutospacing:0}),
  };
}
