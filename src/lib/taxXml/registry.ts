import gtgt274 from './gtgt274.html?raw';
import gtgt283 from './gtgt283.html?raw';
import b01b232 from './b01b232.html?raw';
import excel274 from './gtgt274.xlsx?url';
import excel283 from './gtgt283.xlsx?url';
import excel232 from './b01b232.xlsx?url';

import khbs283 from './khbs283.html?raw';
import tndn294 from './tndn294.html?raw';
import excelKhbs from './khbs283.xlsx?url';
import excelTndn from './tndn294.xlsx?url';

const vat = {
  code: '842',
  type: 'C',
  family: 'vat',
  annexes: [],
  title: 'Tờ khai 01/GTGT',
  file: '01-GTGT.xlsx',
  sheets: 1,
  scale: 1,
} as const;

export const taxTemplates = {
  gtgt274: { ...vat, version: '2.7.4', html: gtgt274, excel: excel274 },
  gtgt283: { ...vat, version: '2.8.3', html: gtgt283, excel: excel283 },
  khbs283: {
    ...vat,
    type: 'B',
    version: '2.8.3',
    annexes: ['PL01_KHBS', 'PL01_1_KHBS'],
    title: 'Tờ khai bổ sung 01/GTGT',
    file: '01-GTGT-KHBS.xlsx',
    sheets: 3,
    scale: 0.8,
    html: khbs283,
    excel: excelKhbs,
  },
  tndn294: {
    code: '892',
    type: 'C',
    family: 'income',
    version: '2.9.4',
    annexes: ['PLuc_03_1A_TNDN'],
    title: 'Quyết toán 03/TNDN',
    file: '03-TNDN.xlsx',
    sheets: 2,
    scale: 0.8,
    html: tndn294,
    excel: excelTndn,
  },
  b01b232: {
    code: '684',
    type: 'C',
    family: 'financial',
    version: '2.3.2',
    annexes: ['PL_CDTK', 'PL_KQHDSXKD', 'PL_LCTTTT'],
    title: 'Báo cáo tài chính B01b-DNN',
    file: 'B01b-DNN.xlsx',
    sheets: 4,
    scale: 0.8,
    html: b01b232,
    excel: excel232,
  },
} as const;

export type TemplateId = keyof typeof taxTemplates;

export function resolveTemplate(values: Record<string, string>, annexes: readonly string[]) {
  const names = [...annexes].sort();
  return (Object.keys(taxTemplates) as TemplateId[]).find((id) => {
    const spec = taxTemplates[id];
    return (
      spec.code === values.maTKhai &&
      spec.type === values.loaiTKhai &&
      spec.version === values.pbanTKhaiXML &&
      names.length === spec.annexes.length &&
      [...spec.annexes].sort().every((name, index) => name === names[index])
    );
  });
}
