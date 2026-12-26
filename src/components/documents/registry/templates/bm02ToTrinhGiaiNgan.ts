import { FileText } from 'lucide-react';
import type { DocTemplate, DossierCommon } from '../types';
import { VHTT_STYLES } from './vhttStyles';
import { bm04LogoDataUri } from '../../../../lib/bm04Logo';
import { moneyTextToWords } from '../../../../lib/numberToWords';
import { escapeHtml } from '../../../../lib/escapeHtml';
import { allSections, display, guaranteeFields, tableRows, totals, type Section, type Bm02Options } from '../../../../lib/bm02';

export interface Bm02Specific extends Bm02Options {
  centerName?: string;
  centerCode?: string;
  docPlace?: string;
  docDate?: string;
  disbursementTime?: string;
  customerName?: string;
  cif?: string;
  regNo?: string;
  spouseName?: string;
  spouseCif?: string;
  spouseNationalId?: string;
  amount?: string;
  amountWords?: string;
  purpose?: string;
  tkvCif?: string;
}

export const defaultBm02Specific: Bm02Specific = {
  centerName: '',
  centerCode: '',
  docPlace: '',
  docDate: '',
  disbursementTime: '',
  customerName: '',
  cif: '',
  regNo: '',
  amount: '',
  amountWords: '',
  purpose: '',
  paymentItem: '',
  invoiceDoc: '',
  invoiceValue: '',
  fundedAmount: '',
  currentFundAmount: '',
  benAccNo: '',
  benAccOwner: '',
  benBank: '',
  tkvCif: '',
};

function formatBm02Date(place?: string, dateStr?: string): string {
  if (!place && !dateStr) return '…………….., ngày……tháng ……..năm…….';
  const p = place || '……………..';
  if (!dateStr) return `${p}, ngày……tháng ……..năm…….`;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return `${p}, ngày ${dateStr}`;
  return `${p}, ngày ${parts[2]} tháng ${parts[1]} năm ${parts[0]}`;
}

export function buildBm02Html(common?: DossierCommon, specific?: Bm02Specific): string {
  const s = specific || defaultBm02Specific;
  const on = (key: Section) => (s.sections ?? allSections).includes(key);
  const detail = (key: string) => display(s.details?.[key]);
  const mark = (key: string, value: string) => s.details?.[key] === value ? '☒' : '☐';
  const repayment = (key: string) => {
    const grace = s.details?.[key+'Grace'] === 'Ân hạn' ? detail(key+'Months') : '……';
    const day = s.details?.[key+'Cycle'] === 'Định kỳ' ? detail(key+'Day') : '……';
    return `<p>${mark(key+'Grace','Không ân hạn')} Không ân hạn　${mark(key+'Grace','Ân hạn')} Ân hạn ${grace} tháng</p>
      <p>${mark(key+'Cycle','Cuối kỳ')} Cuối kỳ　${mark(key+'Cycle','Định kỳ')} Định kỳ ngày ${day} hàng tháng</p>`;
  };
  const centerName = s.centerName || '……………………';
  const centerCode = s.centerCode || '…………………….';
  const dateLine = formatBm02Date(s.docPlace, s.docDate || common?.contractDate);
  const timeText = s.disbursementTime ? `(LẦN ${s.disbursementTime})` : '(LẦN ….)';
  const customerName = s.customerName || common?.partyA?.name || '……………………………………………..';
  const cif = s.cif || common?.partyA?.cif || '……………………………….';
  const regNo = s.regNo || common?.partyA?.cccd || '……………………';
  const spouse = [
    ['Hôn phối', s.spouseName], ['CIF hôn phối', s.spouseCif], ['CCCD hôn phối', s.spouseNationalId],
  ].filter(([,value]) => value?.trim()).map(([label,value]) => label + ': ' + escapeHtml(value?.trim())).join('　');
  const rawAmount = s.amount || common?.totalAmount || '';
  const amountDisplay = rawAmount ? `${escapeHtml(rawAmount)} đồng` : '………………… đồng';
  const tkvCif = s.tkvCif ? ` ${escapeHtml(s.tkvCif)}` : '.................';
  const wordsDisplay = moneyTextToWords(rawAmount) || '………… đồng';
  const data = { ...s, amount: rawAmount };
  const purpose = display(s.purpose);

  return `
${VHTT_STYLES}
<div class="vhtt-doc" data-vhtt-form="BM02">
<table class="table-borderless">
<tbody>
  <tr>
    <td><p class="p-left"><img src="${bm04LogoDataUri()}" data-docx-image="vietbank-logo" alt="Vietbank" style="width:122pt; height:31.5pt"></p><p class="p-left">Tên TTKD: ${escapeHtml(centerName)}</p><p class="p-left">Mã TTKD: ${escapeHtml(centerCode)}</p></td>
    <td><p class="p-left">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p><p class="p-center">Độc lập – Tự do – Hạnh phúc</p><p class="p-center">--------</p><p class="p-right"><em>${escapeHtml(dateLine)}</em></p></td>
  </tr>
</tbody>
</table>

<p class="p-center"><strong>TỜ TRÌNH GIẢI NGÂN</strong></p>
<p class="p-center"><em>${escapeHtml(timeText)}</em></p>
<p class="p-left keep-next" style="margin-left:15.2pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">I.</span><u><strong>THÔNG TIN </strong></u><u><strong>KHÁCH HÀNG</strong></u>:</p>
<p class="p-left" style="margin-left:28.4pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">1.</span>Tên Khách hàng: ${escapeHtml(customerName)} CIF: ${escapeHtml(cif)}</p>
<p class="p-left" style="margin-left:28.4pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">2.</span>CNĐKKD/CNĐKDN: ${escapeHtml(regNo)}</p>
${spouse ? '<p class="p-left" style="margin-left:28.4pt">' + spouse + '</p>' : ''}
<p class="p-left" style="margin-left:28.4pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">3.</span>Nhu cầu khách hàng của lần giải ngân này:</p>
<p class="p-left">Đề nghị Vietbank giải ngân với các nội dung như sau: </p>
<p class="p-left" style="margin-left:42.5pt; text-indent:-14.2pt;"><span class="li-num" style="width:14.2pt">-</span>Số tiền: ${amountDisplay} (Số tiền bằng chữ: ${wordsDisplay}) </p>
<p class="p-left" style="margin-left:42.5pt; text-indent:-14.2pt;"><span class="li-num" style="width:14.2pt">-</span>Mục đích: ${purpose}</p>
${on('payment') ? `
<table class="table-bordered">
<tbody>
  <tr>
    <td style="width: 6%; background: #DEEAF6;"><p class="p-center"><strong>STT</strong></p></td>
    <td style="width: 20%; background: #DEEAF6;"><p class="p-center"><strong>Khoản mục thanh toán</strong></p></td>
    <td style="width: 14%; background: #DEEAF6;"><p class="p-center"><strong>Số - ngày Hóa đơn/Hợp đồng</strong></p></td>
    <td style="width: 14%; background: #DEEAF6;"><p class="p-center"><strong>Trị giá Hóa đơn/Hợp đồng</strong></p></td>
    <td style="width: 13%; background: #DEEAF6;"><p class="p-center"><strong>Số tiền </strong><strong>đã </strong><strong>tài trợ </strong></p></td>
    <td style="width: 13%; background: #DEEAF6;"><p class="p-center"><strong>Số tiền tài trợ lần này</strong></p></td>
    <td style="width: 20%; background: #DEEAF6;"><p class="p-center"><strong>Bên thụ hưởng</strong></p></td>
  </tr>
${tableRows(data,'payment')}
${totals(data,'payment')}
</tbody></table>
` : ''}
<p class="p-left" style="margin-left:25.1pt; text-indent:-18pt;"><span class="li-num" style="width:18pt">-</span>Tỷ trọng doanh thu của các ngành nghề kinh doanh của Khách hàng:</p>
<p class="p-left">+ Ngành nghề: …….. /% doanh thu theo BCTC gần nhất</p>
<p class="p-left">+ Ngành nghề: …….. /% doanh thu theo BCTC gần nhất</p>
<p class="p-left keep-next" style="margin-left:20.8pt; text-indent:-20.8pt;"><span class="li-num" style="width:20.8pt">II.</span><u><strong>SƠ LƯỢC KHOẢN CẤP TÍN DỤNG VÀ ĐỀ XUẤT GIẢI NGÂN</strong></u></p>
<p class="p-left" style="margin-left:28.4pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">1.</span><strong>Sơ lược khoản cấp tín dụng</strong><strong>:</strong></p>
<p class="p-left keep-next" style="margin-left:35.5pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">a.</span><u><strong>Quan hệ tín dụng của khách hàng tại Vietbank và các Tổ chức tín dụng khác: </strong></u></p>
<p>Theo thông tin hệ thống Vietbank và CIC ngày ${detail('cicDate')}:</p>
<p>${mark('debt','Không')} Không phát sinh nợ từ nhóm 2 trở lên.</p>
<p>${mark('debt','Có')} Có phát sinh nợ (từ nhóm 2 trở lên).</p>
${s.details?.debt === 'Có' ? '<p>' + detail('debtApproval') + '</p>' : ''}
${on('single') || on('revolving') ? `
<p class="p-left keep-next" style="margin-left:35.5pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">b.</span><u><strong>Hạn mức tín dụng</strong></u><u><strong>:</strong></u></p>
<p>Tổng mức cấp tín dụng tối đa: ${detail("limit")} đồng</p>
<table class="table-bordered">
<tbody>
  <tr>
    <td style="width: 5%; background: #DEEAF6;"><p class="p-center"><strong>STT</strong></p></td>
    <td style="width: 18%; background: #DEEAF6;"><p class="p-center"><strong>Số </strong><strong>Commitment </strong></p></td>
    <td style="width: 18%; background: #DEEAF6;"><p class="p-center"><strong>Hạn mức tín dụng</strong></p><p class="p-center"><strong>được cấp</strong></p></td>
    <td style="width: 20%; background: #DEEAF6;"><p class="p-center"><strong>Hạn mức tín dụng</strong></p><p class="p-center"><strong>đã sử dụng/Dư nợ</strong></p></td>
    <td style="width: 20%; background: #DEEAF6;"><p class="p-center"><strong>Hạn mức tín dụng</strong></p><p class="p-center"><strong>khả dụ</strong><strong>ng </strong></p></td>
    <td style="width: 18%; background: #DEEAF6;"><p class="p-center"><strong>Ngày hết hạn</strong><strong> CMT</strong></p></td>
  </tr>
${on('revolving') ? `
  <tr>
    <td><p class="p-center"><strong>1</strong></p></td>
    <td colspan="5"><p class="p-left"><strong>Hạn mức tuần hoàn</strong></p></td>
  </tr>
${tableRows(data,'revolving','1.')}
` : ''}
${on('single') ? `
  <tr>
    <td><p class="p-center"><strong>2</strong></p></td>
    <td colspan="5"><p class="p-left"><strong>Hạn mức từng lần</strong></p></td>
  </tr>
${tableRows(data,'single','2.')}
` : ''}
${totals(data,'revolving')}
</tbody>
</table>
` : ''}
${on('assets') ? `
<p class="p-left keep-next" style="margin-left:35.5pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">c.</span><u><strong>Tài sản bảo đảm</strong></u><strong>:</strong></p>
<p>ĐVT: ${detail("unit")}</p>
<table class="table-bordered">
<tbody>
  <tr>
    <td style="width: 5%; background: #DEEAF6;"><p class="p-center"><strong>STT</strong></p></td>
    <td style="width: 12%; background: #DEEAF6;"><p class="p-center"><strong>Mã TSBĐ </strong><strong>(</strong><strong>FBE</strong><strong>)</strong></p></td>
    <td style="width: 14%; background: #DEEAF6;"><p class="p-center"><strong>Tên </strong><strong>TSBĐ</strong></p></td>
    <td style="width: 11%; background: #DEEAF6;"><p class="p-center"><strong>Giá trị (FBE)</strong></p></td>
    <td style="width: 10%; background: #DEEAF6;"><p class="p-center"><strong>Giá trị (AVM)</strong></p></td>
    <td style="width: 8%; background: #DEEAF6;"><p class="p-center"><strong>Tỷ lệ LTV </strong></p></td>
    <td style="width: 12%; background: #DEEAF6;"><p class="p-center"><strong>Giá trị</strong><strong> TS khả dụng</strong></p></td>
    <td style="width: 7%; background: #DEEAF6;"><p class="p-center"><strong>Tình trạ</strong><strong>ng</strong></p></td>
    <td style="width: 10%; background: #DEEAF6;"><p class="p-center"><strong>Ngày hết hạn </strong><strong>ĐGTS</strong></p></td>
    <td style="width: 11%; background: #DEEAF6;"><p class="p-center"><strong>Ngày hết hạn </strong><strong>BH</strong><strong>TS</strong></p></td>
  </tr>
${tableRows(data,'assets')}
${totals(data,'assets')}
</tbody>
</table>

<p class="p-left">*<u><em><strong>Ghi chú</strong></em></u><strong>:</strong> </p>
<p class="p-left"><em>Trường hợp thời điểm giải ngân nếu giá trị TSBĐ có biến động giảm (căn cứ theo KQĐG hoặc thông tin từ chương trình định giá AVM) thì </em><em>TTKD</em><em> cập nhật phần “Giá trị TS khả dụng” giảm tương ứng để đảm bảo kiểm soát tỷ lệ LTV theo đúng phê duyệt.</em></p>
<p class="p-left"><em>T</em><em>rường hợp </em><em>có KQĐG</em><em> và/hoặc mua Bảo hiểm (nếu có)</em><em> mới</em><em> thì </em><em>TTKD</em><em> cập nhật lại theo KQĐG và/hoặc HS Bảo hiểm mới nhất để đảm bảo phù hợp theo Quy định và/hoặc Phê duyệt/Sản phẩm</em><em><strong> </strong></em><em>hiệu lực từng thời kỳ</em><em>.</em></p>
` : ''}
${on('before') || on('after') || on('other') ? `
<p class="p-left keep-next" style="margin-left:35.5pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">d.</span><u><strong>Tình hình thực hiện các phê duyệt</strong></u><u><strong> (nêu rõ các điều kiện phê duyệt chưa thực hiện)</strong></u><strong>:</strong></p>
<table class="table-bordered">
<tbody>
  <tr>
    <td style="width: 5%; background: #DEEAF6;"><p class="p-center"><strong>STT</strong></p></td>
    <td style="width: 43%; background: #DEEAF6;"><p class="p-center"><strong>Nội dung phê duyệt</strong></p></td>
    <td style="width: 7%; background: #DEEAF6;"><p class="p-center"><strong>H</strong><strong>oàn thành</strong></p></td>
    <td style="width: 7%; background: #DEEAF6;"><p class="p-center"><strong>Ch</strong><strong>ưa </strong><strong>hoàn thành</strong></p></td>
    <td style="width: 9%; background: #DEEAF6;"><p class="p-center"><strong>Ch</strong><strong>ưa đến hạn thực hiện</strong></p></td>
    <td style="width: 12%; background: #DEEAF6;"><p class="p-center"><strong>Ngày phải hoàn thành</strong></p></td>
    <td style="width: 17%; background: #DEEAF6;"><p class="p-left"><strong>Lý do không/</strong><strong> </strong><strong>chưa thực hiện </strong><strong>v</strong><strong>à</strong><strong> Hướng khắc phục</strong></p></td>
  </tr>
  <tr>
    <td colspan="7"><p class="p-left"><strong>Văn bản/Biên bản họp/Thông báo kết quả phê duyệt cấp tín dụng số</strong><strong> ${detail("approval")}</strong></p></td>
  </tr>
${on('before') ? `
  <tr>
    <td><p class="p-center"><strong>a</strong></p></td>
    <td><p class="p-left"><strong>Điều kiện trước giải ngân</strong></p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
  </tr>
${tableRows(data,'before')}
` : ''}
${on('after') ? `
  <tr>
    <td><p class="p-center"><strong>b</strong></p></td>
    <td><p class="p-left"><strong>Điều kiện sau giải ngân</strong></p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
  </tr>
${tableRows(data,'after')}
` : ''}
${on('other') ? `
  <tr>
    <td><p class="p-center"><strong>c</strong></p></td>
    <td><p class="p-left"><strong>Các điều kiện khác theo phê duyệt</strong></p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
    <td><p class="p-center empty-p">&nbsp;</p></td>
  </tr>
${tableRows(data,'other')}
` : ''}
</tbody>
</table>

<p>Nhận xét: ${mark('complete','Đã thực hiện đầy đủ')} Đã thực hiện đầy đủ　${mark('complete','Chưa thực hiện đầy đủ')} Chưa thực hiện đầy đủ</p>
` : ''}
<p class="p-left keep-next" style="margin-left:35.5pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">e.</span><u><strong>Các nội dung khác</strong></u><u><strong> (nếu có)</strong></u><strong>: </strong>${detail("notes")}</p>
${on('loan') || on('guarantee') ? `<p class="p-left keep-next" style="margin-left:28.4pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">2.</span><u><strong>Đ</strong></u><u><strong>ề x</strong></u><u><strong>uất</strong></u><u><strong> giải ngân</strong></u><strong>: </strong></p>` : ''}
${on('loan') ? `
<p class="p-left" style="margin-left:35.5pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">a.</span><strong>Cho vay</strong></p>
<p>- Số tiền đề nghị giải ngân: ${amountDisplay} (Bằng chữ: ${wordsDisplay})</p>
<p>- Mục đích vay: ${purpose}</p>
<p>- Mã mục đích: ${detail('purposeCode')}</p>
<p>- Thời hạn vay: ${detail('term')}</p>
<p class="p-left" style="margin-left:21.3pt; text-indent:-21.3pt;"><span class="li-num" style="width:21.3pt">-</span>Lãi suất cho vay và phí áp dụng lần này: </p>
${on('margin') ? `
<p class="p-left" style="margin-left:36pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">i.</span><strong>Biên độ cho vay:</strong></p>
<table class="table-bordered">
<tbody>
  <tr>
    <td style="width: 26%; background: #DEEAF6;"><p class="p-center"><strong>HSRR tại thời điểm phê duyệt</strong></p></td>
    <td style="width: 24%; background: #DEEAF6;"><p class="p-center"><strong>HSRR tại thời điểm giải ngân</strong></p></td>
    <td style="width: 24%; background: #DEEAF6;"><p class="p-center"><strong>Biên độ vay theo phê duyệt</strong></p></td>
    <td style="width: 26%; background: #DEEAF6;"><p class="p-center"><strong>Biên độ vay tại thời điểm giải ngân</strong></p></td>
  </tr>
${tableRows(data,'margin')}
</tbody></table>
` : ''}
${on('adjustments') ? `
<p class="p-left" style="margin-left:36pt; text-indent:-20.8pt;"><span class="li-num" style="width:20.8pt">ii.</span><strong>Mức cộng trừ (+/-) LSCV </strong></p>
<table class="table-bordered">
<tbody>
  <tr>
    <td style="width: 8%; background: #DEEAF6;"><p class="p-center"><strong>STT</strong></p></td>
    <td style="width: 51%; background: #DEEAF6;"><p class="p-center"><strong>Tiêu chí</strong></p></td>
    <td style="width: 20%; background: #DEEAF6;"><p class="p-center"><strong>LSCV ưu đãi (%/năm)</strong></p></td>
    <td style="width: 20%; background: #DEEAF6;"><p class="p-center"><strong>LSCV sau ưu đãi</strong><strong> </strong><strong>(%/năm)</strong></p></td>
  </tr>
${tableRows(data,'adjustments')}
</tbody></table>
` : ''}
<p>+ Lãi suất: ${s.rateText ? display(s.rateText) : '……%/năm'}</p>
<p>+ Phí trả nợ trước hạn/Phí khác (nếu có): ${detail('fees')}</p>
<p>- Phương thức giải ngân:</p>
${s.method === 'cash' ? `<p>☒ Tiền mặt</p>
<p>+ Họ tên bên nhận tiền: ${display(s.cashName)}</p>
<p>+ CCCD/CC/Hộ chiếu: ${display(s.cashId)}</p>` : `<p>☒ Chuyển khoản</p>
<p>+ Bên thụ hưởng: ${display(s.benAccOwner)}</p>
<p>+ Số tài khoản: ${display(s.benAccNo)}</p>
<p>+ Ngân hàng thụ hưởng: ${display(s.benBank)}</p>`}
<p class="p-left keep-next" style="margin-left:21.3pt; text-indent:-21.3pt;"><span class="li-num" style="width:21.3pt">-</span>Phương thức trả nợ: </p>
<p class="p-left" style="margin-left:57.3pt; text-indent:-18pt;"><span class="li-num" style="width:18pt">+</span>Trả gốc:</p>
${repayment('Gốc')}
<p>Số kỳ trả nợ: ${detail('periods')}</p>
<p>Kỳ trả nợ đầu tiên vào ngày: ${detail('GốcFirst')}</p>
<p class="p-left">Kỳ trả nợ cuối cùng sẽ được trả vào ngày đáo hạn của khoản vay.</p>
<p class="p-left">Số tiền trả mỗi kỳ là: ${detail('regular')} đồng, Số tiền trả kỳ cuối: ${detail('final')} đồng</p>
<p class="p-left" style="margin-left:57.3pt; text-indent:-18pt;"><span class="li-num" style="width:18pt">+</span>Trả lãi:</p>
${repayment('Lãi')}
<p>Kỳ trả lãi đầu tiên vào ngày: ${detail('LãiFirst')}</p>
<p class="p-left">Kỳ trả lãi cuối cùng sẽ được trả vào ngày đáo hạn của khoản vay. </p>
<p class="p-left" style="margin-left:21.3pt; text-indent:-21.3pt;"><span class="li-num" style="width:21.3pt">-</span>Số tài khoản trích tiền thu nợ tự động của KH: ${detail('debit')}</p>
<p class="p-left" style="margin-left:21.3pt; text-indent:-21.3pt;"><span class="li-num" style="width:21.3pt">-</span>Số tài khoản trích tiền thu phí/ký quỹ (nếu có): ${detail('feeAccount')}</p>
` : ''}
${on('guarantee') ? `
<p class="p-left" style="margin-left:35.5pt; text-indent:-15.2pt;"><span class="li-num" style="width:15.2pt">b.</span><strong>Bảo lãnh:</strong></p>
<p>- Trị giá bảo lãnh: ${display(s.guaranteeAmount)} đồng (Bằng chữ: ${moneyTextToWords(s.guaranteeAmount) || '………… đồng'}).</p>
${Object.entries(guaranteeFields).map(([key,label]) => '<p>- ' + label + ': ' + display(s.guarantee?.[key]) + '</p>').join('')}
` : ''}
<p class="p-left"><strong>Đánh giá về hồ sơ giải ngân:</strong></p>
<p>${mark('valid','Đầy đủ và hợp lệ')} Đầy đủ và hợp lệ.</p>
<p>${mark('valid','Chưa đầy đủ và hợp lệ')} Chưa đầy đủ và hợp lệ.</p>
${s.details?.valid === 'Chưa đầy đủ và hợp lệ' ? '<p>Lý do: ' + detail('reason') + '</p>' : ''}
<p class="p-left">Kính trình.</p>
<table class="table-bordered" style="page-break-inside: avoid; margin-top: 10pt;">
<tbody>
  <tr>
    <td style="width: 33%; background: #DEEAF6;"><p class="p-center"><strong>CBBH</strong></p></td>
    <td style="width: 31%; background: #DEEAF6;"><p class="p-center"><strong>CKS.CBBH</strong></p></td>
    <td style="width: 36%; background: #DEEAF6;"><p class="p-center"><u><strong>PHÊ DUYỆT CỦA TĐV/CẤP CÓ THẨM QUYỀN</strong></u></p></td>
  </tr>
  <tr>
    <td><p class="p-left">☐  Đồng ý: ……………………</p><p class="p-left">☐  Không đồng ý: ……………</p><p class="p-right"><em> (Ký, ghi rõ họ tên)</em></p><p class="p-right empty-p">&nbsp;</p><p class="p-right empty-p">&nbsp;</p><p class="p-right empty-p">&nbsp;</p><p class="p-right empty-p">&nbsp;</p><p class="p-right empty-p">&nbsp;</p><p class="p-left"><em>Mã CIF quản lý TKV:${tkvCif}</em></p></td>
    <td><p class="p-left">☐  Đồng ý: …………………</p><p class="p-left">☐  Không đồng ý: …………</p><p class="p-right"><em> (Ký, ghi rõ họ tên)</em></p></td>
    <td><p class="p-left">☐  Đồng ý: ……………………..</p><p class="p-left">☐  Không đồng ý: ………………</p><p class="p-right">.<em>…………, ngày……tháng …..năm </em></p><p class="p-right"><em>(Ký, ghi rõ họ tên, chức danh)</em></p></td>
  </tr>
</tbody>
</table>

<p class="p-left empty-p">&nbsp;</p>
<p class="p-left empty-p">&nbsp;</p>
<div class="vhtt-footer">
  <span class="vhtt-footer-left"><em>BM02_........./2026/TB-TGĐ_Tờ trình giải ngân</em></span>
  <span class="vhtt-footer-right"><em>Trang 1/3</em></span>
</div>
`.trim();
}

export const bm02ToTrinhGiaiNganTemplate: DocTemplate<Bm02Specific> = {
  filename: 'BM02_Tờ trình giải ngân',
  id: 'bm02_to_trinh_giai_ngan',
  label: 'BM02 - Tờ trình giải ngân',
  icon: FileText,
  specificDefaults: defaultBm02Specific,
  buildHtml: buildBm02Html,
};
