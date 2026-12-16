import { danhSachChuDe, dungBanDo, traChuDe, type ChuDe } from '../triThuc/phanTichTriThuc';
import type { ToolTable } from '../toolLoop';
import { ROUTE_OF, screenIdOfPath } from '../../routes';

export const TEN_CONG_CU = 'traCuuHeThong';

export const KHAI_BAO_CONG_CU = {
  functionDeclarations: [
    {
      name: TEN_CONG_CU,
      description:
        'Tra cứu cách dùng các trang, quy trình nghiệp vụ và các điểm dễ sai của hệ thống CustomerManager. Gọi khi người dùng hỏi một trang dùng thế nào, quy trình ra sao, vì sao số liệu lệch. Không dùng để tra dữ liệu khách hàng.',
      parameters: {
        type: 'OBJECT',
        properties: {
          chuDe: {
            type: 'STRING',
            description: 'Mã chủ đề hoặc từ khóa lấy từ bản đồ chủ đề. Bỏ trống để xem danh sách chủ đề.',
          },
        },
      },
    },
  ],
};

export function taoCongCuTriThuc(taiKho: () => Promise<ChuDe[]>): ToolTable {
  return {
    [TEN_CONG_CU]: async (args) => {
      const kho = await taiKho();
      const chuDe = typeof args.chuDe === 'string' ? args.chuDe.trim() : '';
      if (!chuDe) return { danhSach: danhSachChuDe(kho) };
      const khop = traChuDe(kho, chuDe);
      if (khop.length === 0) return { khongTimThay: chuDe, danhSach: danhSachChuDe(kho) };
      return { chuDe: khop.map((c) => ({ id: c.id, tieuDe: c.tieuDe, trang: c.trang, noiDung: c.noiDung })) };
    },
  };
}

const DAU_HIEU_HE_THONG_TRUC_TIEP =
  /hệ thống|phần mềm|ứng dụng|customer\s*manager|(^|[^\p{L}])(app|trang|màn|nút|tab|menu|reports|kqkd|kpi|team)($|[^\p{L}])|\/(tools|hub|reports|customers|loans|credit-contracts|collaterals|dispatches|storage|reference|admin|team-kpi|loan-progress)\b|trung tâm báo cáo|danh mục đang vay|theo dõi đến hạn|tính\s+(lãi|gốc|lịch|dư nợ|ltv|hạn mức|phí|kpi)[^?.!]*(thế nào|ra sao)|tính[^?.!]*(lãi|gốc|lịch)[^?.!]*(thế nào|ra sao)/iu;

const DAU_HIEU_THAO_TAC =
  /làm sao|làm thế nào|ở đâu|chỗ nào|cách dùng|thao tác|nhập|lưu|xuất|tải lên|in ra|không thấy|không hiện|bị lỗi|lệch/iu;

const DOI_TUONG_HE_THONG =
  /hồ sơ|khách hàng|tài sản|tsbđ|tsđb|khoản vay|kunn|hđtd|hdtd|hđtc|hdtc|lịch trả nợ|văn bản|văn thư|công văn|biểu mẫu|kho lưu trữ|báo cáo|bảng kê|dự toán|hóa đơn|thẻ|sổ tiết kiệm|cầm cố|chào lãi|cof/iu;

/**
 * Chỉ nạp bản đồ tri thức khi câu hỏi nhắc tới giao diện/cách dùng/cách tính của phần mềm
 * CustomerManager, tránh gò bó hoặc thêm lượt gọi cho câu hỏi ngoài lề.
 */
export function hoiVeCachDungHeThong(cauHoi: string): boolean {
  return (
    DAU_HIEU_HE_THONG_TRUC_TIEP.test(cauHoi) ||
    (DAU_HIEU_THAO_TAC.test(cauHoi) && DOI_TUONG_HE_THONG.test(cauHoi))
  );
}

export function dungChiDanTriThuc(kho: ChuDe[]): string {
  return `TRI THỨC HỆ THỐNG:
Khi người dùng hỏi một trang trong hệ thống dùng thế nào, hệ thống tính số liệu ra sao hoặc vì sao số liệu lệch, gọi công cụ ${TEN_CONG_CU} rồi trả lời theo nội dung nhận được; đó là nguồn duy nhất về cách hệ thống này được làm.
Công cụ không có chủ đề phù hợp thì nói hệ thống chưa có mô tả cho phần giao diện đó, không tự bịa tên trang, nút bấm hay cách tính riêng của hệ thống; nhưng nếu câu hỏi là kiến thức nghiệp vụ chung hoặc bất kỳ câu hỏi ngoài lề nào (đời sống, công nghệ, lập trình, Excel, viết lách, dịch thuật, kiến thức phổ thông...) thì trả lời trực tiếp và đầy đủ bằng hiểu biết của bạn.
Câu hỏi nghiệp vụ chung hoặc câu hỏi ngoài hệ thống không liên quan tới cách dùng giao diện CustomerManager thì không cần gọi công cụ.
Các chủ đề:
${dungBanDo(kho)}`;
}

export function chonTriThucTrucTiep(kho: ChuDe[], cauHoi: string, duongDan: string): ChuDe[] {
  const theoCauHoi = traChuDe(kho, cauHoi);
  if (theoCauHoi.length) return theoCauHoi;
  const manHinh = screenIdOfPath(duongDan);
  const diaChiChuan = manHinh ? ROUTE_OF[manHinh] : duongDan;
  return kho.filter((c) => c.trang.includes(diaChiChuan) || c.trang.includes(duongDan)).slice(0, 1);
}

export function dungTriThucTrucTiep(kho: ChuDe[], lienQuan: ChuDe[]): string {
  return `Dùng tài liệu CRM bên dưới khi liên quan. Chỉ gọi ${TEN_CONG_CU} khi cần tìm thêm chủ đề. Với số liệu, trạng thái và hồ sơ thực tế, hãy tra công cụ dữ liệu đúng phạm vi trước khi trả lời. Nêu nguồn hoặc màn hình và kỳ dữ liệu nếu có. Nếu thiếu dữ liệu hoặc quyền truy cập, nói rõ phần nào còn thiếu.\n${lienQuan.map((c) => `${c.tieuDe} (${c.trang.join(', ')}):\n${c.noiDung}`).join('\n\n')}\nDanh mục tri thức:\n${dungBanDo(kho)}`;
}
