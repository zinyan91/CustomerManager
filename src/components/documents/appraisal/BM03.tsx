import { Submission } from './Submission';
import { InputGroup, type FormProps } from './InputGroup';

export function BM03(props: FormProps) {
  return <>
    <Submission {...props} id="BM03"/>
    <InputGroup {...props} section={1} title="Thông tin bổ sung" columns={2} />
    <InputGroup {...props} section={2} title="Mục đích tờ trình" columns={2} />
    <InputGroup {...props} section={3} title="Mục đích mua trái phiếu" columns={2} />
    <InputGroup {...props} section={4} title="Doanh nghiệp phát hành" columns={2} />
    <InputGroup {...props} section={5} title="Sản phẩm đang sử dụng" columns={2} />
    <InputGroup {...props} section={6} title="Đánh giá khách hàng" columns={2} />
    <InputGroup {...props} section={7} title="Thông tin trái phiếu" columns={2} />
    <InputGroup {...props} section={8} title="Quan hệ tín dụng" columns={2} />
    <InputGroup {...props} section={9} title="Khách hàng liên quan" columns={2} />
    <InputGroup {...props} section={10} title="Khoản vay" columns={2} />
    <InputGroup {...props} section={11} title="Giao dịch tài khoản" columns={2} />
    <InputGroup {...props} section={12} title="Thành viên góp vốn" columns={2} />
    <InputGroup {...props} section={13} title="Mặt bằng sản xuất" columns={2} />
    <InputGroup {...props} section={14} title="Máy móc và tài sản khác" columns={2} />
    <InputGroup {...props} section={15} title="Bản chất số liệu" columns={2} />
    <InputGroup {...props} section={16} title="Kết quả kinh doanh" columns={2} />
    <InputGroup {...props} section={17} title="Cơ sở ghi nhận doanh thu" columns={2} />
    <InputGroup {...props} section={18} title="Cân đối kế toán" columns={2} />
    <InputGroup {...props} section={19} title="Đánh giá tài chính" columns={2} />
    <InputGroup {...props} section={20} title="Bổ sung vốn lưu động" columns={2} />
    <InputGroup {...props} section={21} title="Dòng tiền" columns={2} />
    <InputGroup {...props} section={22} title="Quy định sản phẩm" columns={2} />
    <InputGroup {...props} section={23} title="Biện pháp bảo đảm" columns={2} />
    <InputGroup {...props} section={24} title="Hiệu quả giao dịch" columns={2} />
    <InputGroup {...props} section={25} title="Nhận xét khác" columns={2} />
    <InputGroup {...props} section={26} title="Phân tích rủi ro" columns={1} />
    <InputGroup {...props} section={27} title="Phương án mua trái phiếu" columns={2} />
    <InputGroup {...props} section={28} title="Bán chéo" columns={2} />
    <InputGroup {...props} section={29} title="Ý kiến đơn vị đề xuất" columns={1} />
    <InputGroup {...props} section={30} title="Đơn vị thẩm định" columns={2} />
    <InputGroup {...props} section={31} title="Danh mục đầu tư" columns={2} />
  </>;
}
