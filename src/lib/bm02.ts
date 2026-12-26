import { escapeHtml } from './escapeHtml';
import { formatMoneyInput } from './utils';

const limits = ['Số CMT','Hạn mức được cấp','Đã sử dụng/Dư nợ','Hạn mức khả dụng','Ngày hết hạn CMT'];
const conditions = ['Nội dung phê duyệt','Trạng thái','Ngày phải hoàn thành','Lý do và hướng khắc phục'];
export const statuses = ['Hoàn thành','Chưa hoàn thành','Chưa đến hạn thực hiện'];
export const columns = {
  payment: ['Khoản mục thanh toán','Số và ngày hóa đơn/hợp đồng','Trị giá hóa đơn/hợp đồng','Đã tài trợ','Tài trợ lần này','Số tài khoản','Chủ tài khoản','Ngân hàng'],
  revolving: limits, single: limits,
  assets: ['Mã TSBĐ (FBE)','Tên TSBĐ','Giá trị FBE','Giá trị AVM','LTV (%)','Giá trị TS khả dụng','Tình trạng','Hết hạn định giá','Hết hạn bảo hiểm'],
  before: conditions, after: conditions, other: conditions,
  margin: ['HSRR khi phê duyệt (%)','HSRR khi giải ngân (%)','Biên độ phê duyệt (%)','Biên độ giải ngân (%)'],
  adjustments: ['Tiêu chí','LSCV ưu đãi (%/năm)','LSCV sau ưu đãi (%/năm)'],
};

export const labels = {
  payment: 'Khoản mục thanh toán', revolving: 'Hạn mức tuần hoàn', single: 'Hạn mức từng lần',
  assets: 'Tài sản bảo đảm', before: 'Điều kiện trước giải ngân', after: 'Điều kiện sau giải ngân',
  other: 'Điều kiện khác theo phê duyệt', loan: 'Cho vay', guarantee: 'Bảo lãnh',
  margin: 'Biên độ cho vay', adjustments: 'Mức cộng trừ lãi suất',
};
export type Section = keyof typeof labels;
export type Table = keyof typeof columns;
export const allSections = Object.keys(labels) as Section[];
export const guaranteeFields = {
  kind: 'Loại bảo lãnh', term: 'Thời hạn bảo lãnh', purpose: 'Mục đích bảo lãnh',
  beneficiary: 'Bên thụ hưởng', registration: 'Giấy đăng ký kinh doanh số', address: 'Địa chỉ bên thụ hưởng',
  template: 'Mẫu thư bảo lãnh', language: 'Ngôn ngữ', fee: 'Phí bảo lãnh, văn bản áp dụng và công thức tính',
  letterFee: 'Phí thư bảo lãnh theo mẫu của khách hàng', collateral: 'Biện pháp đảm bảo',
  deposit: 'Tỷ lệ ký quỹ', account: 'Tài khoản thu phí/ký quỹ', request: 'Đề nghị khác',
};
export interface Bm02Options {
  sections?: Section[];
  method?: 'cash' | 'transfer';
  cashName?: string;
  cashId?: string;
  rateText?: string;
  guaranteeAmount?: string;
  guarantee?: Record<string,string>;
  tables?: Partial<Record<Table,string[][]>>;
  details?: Record<string,string>;
  paymentItem?: string;
  invoiceDoc?: string;
  invoiceValue?: string;
  fundedAmount?: string;
  currentFundAmount?: string;
  benAccNo?: string;
  benAccOwner?: string;
  benBank?: string;
  amount?: string;
}

export function rowsFor(s: Bm02Options, key: Table) {
  if (s.tables?.[key]?.length) return s.tables[key];
  if (key !== 'payment') return [[]];
  return [[s.paymentItem, s.invoiceDoc, s.invoiceValue, s.fundedAmount, s.currentFundAmount,
    ...((s.sections ?? allSections).includes('loan') ? [] : [s.benAccNo, s.benAccOwner, s.benBank])].map(v => v ?? '')];
}

const amounts: Partial<Record<Table,number[]>> = {
  payment: [2,3,4], single: [1,2,3], revolving: [1,2,3], assets: [2,3,5],
};
export function isAmount(key: Table, index: number) {
  return amounts[key]?.includes(index) ?? false;
}

export function display(value?: string) {
  return escapeHtml(value).replace(/\r?\n/g,'<br/>') || '…………';
}

function row(cells: string[]) {
  return '<tr>' + cells.map(c => '<td><p class="p-left">' + (c || '&nbsp;') + '</p></td>').join('') + '</tr>';
}

export function tableRows(s: Bm02Options, key: Table, prefix = '') {
  const rows = rowsFor(s,key);
  return rows.map((values,i) => {
    const cells = columns[key].map((_,j) => escapeHtml(values[j]));
    if (key === 'margin') return row(cells);
    if (columns[key] === conditions) {
      return row([String(i+1),cells[0],...statuses.map(v => v === values[1] ? '☒' : '☐'),cells[2],cells[3]]);
    }
    if (key === 'payment') {
      if (rows.length === 1 && !cells[4]) cells[4] = escapeHtml(s.amount);
      const loan = (s.sections ?? allSections).includes('loan');
      const [account, owner, bank] = loan && i === 0
        ? [values[5] || s.benAccNo, values[6] || s.benAccOwner, values[7] || s.benBank]
        : values.slice(5);
      cells.splice(5,3, loan && s.method === 'cash' ? display(s.cashName) :
        'Số tài khoản: ' + display(account) + '<br/>Chủ tài khoản: ' + display(owner) + '<br/>Tại: ' + display(bank));
    }
    return row([prefix + (i+1),...cells]);
  }).join('');
}

export function totals(s: Bm02Options, key: 'payment'|'assets'|'revolving') {
  const rows = key === 'revolving'
    ? (['revolving','single'] as const).filter(k => (s.sections ?? allSections).includes(k)).flatMap(k => rowsFor(s,k))
    : rowsFor(s,key);
  const cells = columns[key].slice(0,key === 'payment' ? 6 : undefined).map((_,j) => {
    if (!isAmount(key,j)) return '';
    const values = rows.map(r => r[j]?.replace(/\D/g,''));
    if (key === 'payment' && j === 4 && rows.length === 1 && !values[0]) return escapeHtml(s.amount);
    if (!values.some(Boolean)) return '';
    return formatMoneyInput(values.reduce((sum,v) => sum + BigInt(v || '0'), BigInt(0)).toString());
  });
  cells[0] = '<strong>TỔNG CỘNG</strong>';
  return row(['',...cells]);
}
