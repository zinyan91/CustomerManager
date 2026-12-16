import { incomeValues, validAmendment, isDeclarationAmount } from './declarations';
import { resolveTemplate, taxTemplates, type TemplateId } from './registry';

export type TaxForm = { kind: TemplateId; values: Record<string, string> };

const amounts =
  '22 23 24 23a 24a 25 26 27 28 29 30 31 32 33 32a 34 35 36 37 38 39a 40a 40b 40 41 42 43'.split(' ');

export function isAmount(key: string) {
  return (
    isDeclarationAmount(key) ||
    /^(SoCuoiNam|SoDauNam|PL_(KQHDSXKD|LCTTTT)\/(NamNay|NamTruoc)|PL_CDTK\/[^/]+\/(No|Co))\//.test(
      key,
    ) ||
    (key.startsWith('ct') && amounts.includes(key.slice(2)))
  );
}

export function matchTaxForm(v: Record<string, string>, annexes: string[]): TaxForm | undefined {
  if (!v.tenNNT || !/^\d{10}(-?\d{3})?$/.test(v.mst)) return;
  const kind = resolveTemplate(v, annexes);
  if (!kind) return;
  const spec = taxTemplates[kind];
  const vat = spec.family === 'vat';
  if (vat && !v.tenTKhai?.includes('01/GTGT')) return;
  const date = /^(\d{4})-(\d\d)-(\d\d)$/.exec(spec.family === 'financial' ? v.ngayLap : v.ngayKy);
  if (!date) return;
  const [, yyyy, mm, dd] = date;
  const values = {
    ...v,
    yyyy,
    mm,
    dd,
    shortDate: [dd, mm, yyyy].join('/'),
    date: (spec.family === 'financial' ? 'Lập, ngày ' : 'Ngày ') + dd + ' tháng ' + mm + ' năm ' + yyyy,
  };
  const digits = v.mst.replace('-', '');
  const spaced = digits.slice(0, 10) + (digits.length > 10 ? '-' + digits.slice(10) : '');
  const ids = Object.fromEntries([...spaced].map((d, i) => ['mst' + i, d]));
  if ((kind === 'khbs283' || kind === 'tndn294') && (v.maLyDoGiaHan || v.lyDoGiaHan)) return;
  if (kind === 'tndn294') {
    const income = incomeValues(v, spec.html);
    if (!income) return;
    return { kind, values: { ...values, ...ids, ...income } };
  }
  if (kind === 'khbs283' && !validAmendment(v, spec.html)) return;
  if (vat) {
    const period = /^(\d{1,2})\/(\d{4})$/.exec(v.kyKKhai);
    if (
      !period ||
      !['M', 'Q'].includes(v.kieuKy) ||
      !['true', 'false', '1', '0'].includes(v.ct21) ||
      !amounts.every((key) => /^-?\d{1,30}$/.test(v['ct' + key]))
    )
      return;
    const checked = ['true', '1'].includes(v.ct21);
    return {
      kind,
      values: {
        ...values,
        ...Object.fromEntries([...digits].map((d, i) => ['digit' + i, d])),
        period: (v.kieuKy === 'Q' ? 'Quý ' : 'Tháng ') + period[1] + ' năm ' + period[2],
        check: checked ? 'X' : '',
        ct21: checked ? '[x]' : '[]',
      },
    };
  }
  const end = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(v.kyKKhaiDenNgay);
  if (!end || v.kieuKy !== 'Y' || !['0', 'false'].includes(v.bctcDaKiemToan)) return;
  const numbers = Array.from(spec.html.matchAll(/\{\{([\w/]+)\}\}/g), (m) => m[1]).filter(isAmount);
  if (
    numbers.length !== Object.keys(v).filter(isAmount).length ||
    numbers.some((key) => !/^-?\d{1,30}$/.test(v[key]))
  )
    return;
  const [, enddd, endmm, endyyyy] = end;
  return {
    kind,
    values: {
      ...values,
      ...ids,
      enddd,
      endmm,
      endyyyy,
      period: 'Năm ' + v.kyKKhai,
      endDate: 'Tại ngày ' + enddd + ' tháng ' + endmm + ' năm ' + endyyyy,
    },
  };
}
