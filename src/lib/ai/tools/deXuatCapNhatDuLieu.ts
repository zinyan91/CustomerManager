import type { AiWriteProposal } from '../../../types/ai';
import {
  prepareWriteProposal,
  type WritePermissions,
  type WriteProposalDeps,
} from '../actionProposals';
import type { ToolTable } from '../toolLoop';
import { collateralAssetTypeValues } from '../../collateralAssetOptions';

export const TEN_CONG_CU_CAP_NHAT = 'deXuatCapNhatDuLieu';

export const KHAI_BAO_CONG_CU_CAP_NHAT = {
  name: TEN_CONG_CU_CAP_NHAT,
  description:
    'Tạo thẻ đề xuất thêm mới hoặc cập nhật dữ liệu trong hệ thống CustomerManager (Hàng tồn kho, Khách hàng, Tài sản bảo đảm, Báo cáo tiến độ hồ sơ, Kiểm soát sau vay, Blog nghiệp vụ). Công cụ này CHỈ tạo thẻ xem trước chờ người dùng kiểm tra và bấm "Xác nhận lưu" — tuyệt đối không tự ý lưu vào CSDL.',
  parameters: {
    type: 'OBJECT',
    properties: {
      loaiDuLieu: {
        type: 'STRING',
        description:
          'Bắt buộc. Chọn một trong: "khach-hang", "tai-san-bao-dam", "tien-do-ho-so", "kiem-soat-sau-vay", "blog-nghiep-vu", "hang-ton-kho".',
      },
      thaoTacKho: { type: 'STRING', enum: ['them', 'cap-nhat'], description: 'Mỗi lần một mặt hàng. Chỉ thêm khi người dùng yêu cầu thêm mới. Ghi đè bằng cap-nhat, chỉ truyền trường cần đổi và khóa nhận diện.' },
      nhomHang: { type: 'STRING', description: 'Tên nhóm trong kho, ví dụ HTK Spa.' },
      maHang: { type: 'STRING' },
      tenHang: { type: 'STRING' },
      doiTenThanh: { type: 'STRING', description: 'Tên mới nếu người dùng yêu cầu đổi tên hàng.' },
      donViTinh: { type: 'STRING' },
      donGia: { type: 'NUMBER' },
      tonDauKy: { type: 'NUMBER' },
      nhapTrongKy: { type: 'NUMBER', description: 'Tổng lượng nhập trong kỳ sau cập nhật.' },
      xuatTrongKy: { type: 'NUMBER', description: 'Tổng lượng xuất trong kỳ sau cập nhật.' },
      customerId: { type: 'NUMBER', description: 'ID khách hàng nếu đã biết.' },
      cif: { type: 'STRING', description: 'Mã CIF khách hàng.' },
      hoTen: { type: 'STRING', description: 'Họ tên khách hàng.' },
      tenKhachHang: { type: 'STRING', description: 'Tên khách hàng (dùng tìm chủ TSĐB, tiến độ hoặc sau vay).' },
      cccd: { type: 'STRING', description: 'Số CCCD/CMND.' },
      dienThoai: { type: 'STRING', description: 'Số điện thoại.' },
      email: { type: 'STRING', description: 'Email khách hàng.' },
      diaChi: { type: 'STRING', description: 'Địa chỉ.' },
      soTaiKhoan: { type: 'STRING', description: 'Số tài khoản thanh toán.' },
      tinhTrangHonNhan: { type: 'STRING', description: 'Tình trạng hôn nhân.' },
      thuNhapThang: { type: 'NUMBER', description: 'Thu nhập hàng tháng (VNĐ).' },
      xepHangTinDung: { type: 'STRING', description: 'Xếp hạng tín dụng.' },
      trangThaiCic: { type: 'STRING', description: 'Trạng thái CIC.' },
      collateralId: { type: 'NUMBER', description: 'ID tài sản bảo đảm nếu sửa bản ghi cũ.' },
      maTaiSan: { type: 'STRING', description: 'Mã TSBĐ hoặc số giấy chứng nhận.' },
      loaiTaiSan: { type: 'STRING', enum: collateralAssetTypeValues, description: 'Phân loại theo danh mục tab TSBĐ. Bỏ trống nếu tài liệu chưa xác định phân loại. Mô tả đất ở hoặc nhà ở chưa đủ để xác định Loại 1–4.' },
      giaTriDinhGia: { type: 'NUMBER', description: 'Giá trị định giá tài sản (VNĐ).' },
      tyLeLtv: { type: 'NUMBER', description: 'Tỷ lệ LTV (%).' },
      diaChiTaiSan: { type: 'STRING', description: 'Địa chỉ hoặc mô tả tài sản bảo đảm.' },
      diaChiMoi: { type: 'STRING', description: 'Địa chỉ mới của tài sản nếu tài liệu ghi rõ.' },
      ngayDinhGia: { type: 'STRING', description: 'Ngày định giá (YYYY-MM-DD).' },
      kyHanDinhGiaThang: { type: 'NUMBER', description: 'Thời hạn hiệu lực định giá (số tháng).' },
      entryId: { type: 'STRING', description: 'ID dòng tiến độ hồ sơ nếu cập nhật dòng cũ.' },
      thang: { type: 'STRING', description: 'Tháng báo cáo tiến độ (YYYY-MM).' },
      loaiKhachHang: { type: 'STRING', description: '"new" hoặc "existing" (cho tiến độ hồ sơ).' },
      loaiHoSo: { type: 'STRING', description: 'Loại hồ sơ tiến độ (Mới, Tái cấp, Tái cấp tăng thêm...).' },
      kyHanVay: { type: 'STRING', description: 'Kỳ hạn vay (Ngắn hạn hoặc Dài hạn).' },
      tienDo: { type: 'STRING', description: 'Bước tiến độ (Mới nhận hồ sơ, Đang lập tờ trình, Chờ phê duyệt, Đã giải ngân...).' },
      soTienVay: { type: 'NUMBER', description: 'Quy mô số tiền vay (VNĐ).' },
      soThe: { type: 'NUMBER', description: 'Số lượng thẻ tín dụng.' },
      phiDichVu: { type: 'NUMBER', description: 'Phí dịch vụ (VNĐ).' },
      baoHiem: { type: 'NUMBER', description: 'Phí bảo hiểm (VNĐ).' },
      loaiKiemTra: { type: 'STRING', description: 'Loại kiểm soát sau vay: "purpose", "periodic", hoặc "collateral".' },
      soHdtd: { type: 'STRING', description: 'Số HĐTD liên quan.' },
      kyKiemTra: { type: 'NUMBER', description: 'Kỳ kiểm tra sau vay (số nguyên, mặc định 1).' },
      ngayThucHien: { type: 'STRING', description: 'Ngày thực hiện kiểm soát (YYYY-MM-DD).' },
      ngayDenHan: { type: 'STRING', description: 'Ngày đến hạn kiểm soát (YYYY-MM-DD).' },
      ketQua: { type: 'STRING', description: 'Kết quả kiểm soát: "pass", "watch", hoặc "fail".' },
      ghiNhan: { type: 'STRING', description: 'Nội dung ghi nhận kiểm soát sau vay.' },
      blogId: { type: 'STRING', description: 'ID bài Blog nếu cập nhật bài cũ.' },
      tieuDe: { type: 'STRING', description: 'Tiêu đề bài Blog.' },
      danhMuc: { type: 'STRING', description: 'Chuyên mục bài Blog.' },
      tomTat: { type: 'STRING', description: 'Tóm tắt bài Blog.' },
      noiDung: { type: 'STRING', description: 'Nội dung chi tiết bài Blog.' },
      ghim: { type: 'BOOLEAN', description: 'Ghim bài viết Blog hay không.' },
    },
    required: ['loaiDuLieu'],
  },
};

export interface CapNhatToolDeps {
  permissions: WritePermissions;
  onProposeAction?: (proposal: AiWriteProposal) => void;
  deps?: WriteProposalDeps;
}

export function taoCongCuCapNhatDuLieu(config: CapNhatToolDeps): ToolTable {
  return {
    [TEN_CONG_CU_CAP_NHAT]: async (args) => {
      if (!config.onProposeAction) {
        return { khongKhaDung: 'Chức năng đề xuất cập nhật dữ liệu không bật trong phiên này.' };
      }
      const res = await prepareWriteProposal(args, config.permissions, config.deps);
      if ('error' in res) {
        return { khongTheTaoDeXuat: res.error };
      }
      config.onProposeAction(res.proposal);
      return {
        trangThai: 'cho_xac_nhan',
        maDeXuat: res.proposal.id,
        cheDo: res.proposal.mode,
        tieuDe: res.proposal.title,
        soTruong: res.proposal.fields.length,
        luuY: 'Dữ liệu CHƯA được lưu vào CSDL. Hãy thông báo người dùng kiểm tra thẻ xác nhận bên dưới khung chat và bấm "Xác nhận lưu".',
      };
    },
  };
}
