import type { ToolTable } from '../toolLoop';
import type { FelixFile } from '../exports/pageFile';
import { foldSearch } from '../../textFold';

export interface ExportBridge {
  deliver: (file: FelixFile) => boolean;
  current: (format: string) => number;
}

const rateSources = ['vay-ngan-han','vay-trung-dai-han','huy-dong'];
const reportSources = ['kqkd','thu-chi','no-nhom','thu-no-giai-ngan','khoan-vay','danh-muc','den-han','due','kunn','credit','collateral'];
const formats = ['xlsx','png','pdf','in','docx'];

export function exportTools(bridge: ExportBridge | undefined, scope: {
  reports: boolean; rates: boolean; kpi: boolean; cof: boolean; progress: boolean; today: string; question: string;
}) {
  const actions: ToolTable = {};
  if (!bridge) return { declarations: [], actions };
  const sources = ['dang-mo','bang-phan-tich', ...(scope.rates ? rateSources : []), ...(scope.reports ? reportSources : []),
    ...(scope.cof ? ['cof'] : []), ...(scope.progress ? ['tien-do'] : []),
    ...(scope.kpi ? ['kpi','kpi-data','kpi-scores'] : [])];
  const declaration = {
    name: 'xuatTepFelix',
    description: 'Tạo tệp tải ngay trong chat, ảnh xem trước hoặc bản in. Gọi mỗi lần một nguồn và định dạng, chỉ khi người dùng yêu cầu. Không gửi ra bên ngoài.',
    parameters: { type: 'OBJECT', properties: {
      nguon: { type: 'STRING', enum:sources, description: 'dang-mo cho mẫu, hồ sơ hay bộ lọc đang mở. kpi-data là số liệu, kpi-scores là điểm. kqkd xuất toàn bảng. due, kunn, credit, collateral lần lượt là kỳ trả nợ, KUNN, HĐTD và định giá đến hạn.' },
      dinhDang: { type: 'STRING', enum:formats, description: 'docx chỉ dành cho nút xuất Word đang mở. png nhiều trang trả ZIP.' },
      ky: { type: 'STRING', description: 'YYYY-MM hoặc YYYY-MM-DD. Lãi suất dùng ngày hiệu lực, mặc định hôm nay. Báo cáo mặc định kỳ mới nhất.' },
      kemVof: { type: 'BOOLEAN', description: 'Chỉ bật khi yêu cầu kèm FTP mua hoặc VOF của huy động.' },
      tenTeam: { type:'STRING' },
      cot: { type:'ARRAY', items:{type:'STRING'}, description:'Chỉ dùng cho bang-phan-tich. Tiêu đề cột của bảng so sánh tự chọn.' },
      dong: { type:'ARRAY', items:{ type:'ARRAY', items:{type:'STRING'} }, description:'Chỉ dùng cho bang-phan-tich. Các hàng dữ liệu đã tra cứu hoặc do người dùng cung cấp. Ghi đúng đơn vị, không tự tạo số.' },
    }, required:['nguon','dinhDang'] },
  };
  actions[declaration.name] = async args => {
    const source = String(args.nguon);
    const format = String(args.dinhDang);
    const period = String(args.ky ?? '').trim();
    if (!sources.includes(source) || !formats.includes(format)) throw new Error('Nguồn hoặc định dạng không khả dụng.');
    if (source === 'dang-mo') {
      const count = bridge.current(format);
      return count ? { soLenh:count, trangThai:'Đã hiện lệnh trong chat, chờ người dùng chọn.' }
        : { loi:'Không có lệnh xuất phù hợp đang khả dụng. Cần chọn hồ sơ hoặc mở đúng mẫu.' };
    }
    if (format === 'docx') throw new Error('Nguồn này không có mẫu Word.');
    if (period && !/^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/.test(period)) throw new Error('Sai định dạng kỳ.');
    const { excelFile, pageFile } = await import('../exports/pageFile');
    async function convert(book: {name:string; bytes:Uint8Array}) {
      if (format === 'xlsx') return excelFile(book);
      const { workbookImages } = await import('../exports/workbookPages');
      return pageFile(book.name,format,workbookImages(book.bytes, format === 'png'),'auto');
    }
    let file: FelixFile;
    if (source === 'bang-phan-tich') {
      const { cot, dong } = args;
      if (!Array.isArray(cot) || !cot.length || !cot.every(v => typeof v === 'string') ||
          !Array.isArray(dong) || !dong.length || !dong.every(row => Array.isArray(row) &&
            row.length === cot.length && row.every(v => typeof v === 'string'))) throw new Error('Bảng phân tích thiếu cột hoặc dòng.');
      const { tableBook, tableSheet } = await import('../exports/tableBook');
      file = await convert(tableBook('Phan_tich_' + scope.today, [tableSheet('Phân tích', cot, dong)]));
    } else if (source === 'cof') {
      if (period && period.length !== 10) throw new Error('Cần ngày hiệu lực cụ thể.');
      const { cofBook } = await import('../exports/cofBook');
      file = await convert(await cofBook(period || scope.today));
    } else if (rateSources.includes(source)) {
      const { rateKinds, rateInput, ratePng, rateWorkbook } = await import('../exports/rateFiles');
      if (period && period.length !== 10) throw new Error('Cần ngày hiệu lực cụ thể.');
      const question = foldSearch(scope.question);
      const explicit = /\b(vof|ftp)\b/.test(question) && !/\b(khong|bo|tru)\b.{0,18}\b(vof|ftp)\b/.test(question);
      const vof = source === 'huy-dong' && explicit && (args.kemVof === true || /\b(kem|gom|them|co)\b.{0,14}\b(vof|ftp)\b/.test(question));
      const input = await rateInput(rateKinds[source as keyof typeof rateKinds], period || scope.today, vof);
      if (format === 'xlsx') file = excelFile(rateWorkbook(input));
      else {
        const image = await ratePng(input);
        file = await pageFile(image.name,format,[image.blob],image.landscape);
      }
    } else {
      const { kpiBook, reportBook } = await import('../exports/reportBook');
      const book = source.startsWith('kpi') || source === 'tien-do' ? await kpiBook(source,period,scope.today,String(args.tenTeam ?? ''))
        : await reportBook(source,period,scope.today);
      file = await convert(book);
    }
    if (!bridge.deliver(file)) throw new Error('Phiên xuất đã thay đổi.');
    return { tepDaTao:file.filename, viTri:'Trong chat, dùng liên kết tải trên thẻ tệp. Không tạo URL trong câu trả lời.' };
  };
  return { declarations:[declaration], actions };
}
