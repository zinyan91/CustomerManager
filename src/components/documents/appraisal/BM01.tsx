import { Submission } from './Submission';
import { InputGroup, type FormProps } from './InputGroup';

export function BM01(props: FormProps) {
  return <>
    <Submission {...props} id="BM01"/>
    <InputGroup {...props} section={1} title="Thông tin pháp lý khách hàng" columns={2} />
    <InputGroup {...props} section={2} title="Chủ sở hữu và cổ đông" columns={2} />
    <InputGroup {...props} section={3} title="Thông tin bổ sung" columns={2} />
    <InputGroup {...props} section={4} title="Ban lãnh đạo" columns={2} />
    <InputGroup {...props} section={5} title="Nguồn nhân lực" columns={2} />
    <InputGroup {...props} section={6} title="Giao dịch tại Vietbank" columns={2} />
    <InputGroup {...props} section={7} title="Tài khoản thanh toán" columns={2} />
    <InputGroup {...props} section={8} title="Tín dụng khách hàng liên quan" columns={2} />
    <InputGroup {...props} section={9} title="Dư nợ tại các TCTD" columns={2} />
    <InputGroup {...props} section={10} title="Sản phẩm và dịch vụ" columns={2} />
    <InputGroup {...props} section={11} title="Cơ sở vật chất" columns={2} />
    <InputGroup {...props} section={12} title="Nhà cung cấp" columns={2} />
    <InputGroup {...props} section={13} title="Khách hàng mua chính" columns={2} />
    <InputGroup {...props} section={14} title="Nguồn số liệu phân tích" columns={2} />
    <InputGroup {...props} section={15} title="Kết quả hoạt động kinh doanh" columns={2} />
    <InputGroup {...props} section={16} title="Tài sản và nguồn vốn" columns={2} />
    <InputGroup {...props} section={17} title="Lưu chuyển tiền tệ" columns={2} />
    <InputGroup {...props} section={18} title="Chỉ tiêu tài chính" columns={2} />
    <InputGroup {...props} section={19} title="Công nợ phải thu" columns={2} />
    <InputGroup {...props} section={20} title="Công nợ phải trả" columns={2} />
    <InputGroup {...props} section={21} title="Tồn kho" columns={2} />
    <InputGroup {...props} section={22} title="Khoản mục lớn khác" columns={2} />
    <InputGroup {...props} section={23} title="Vay ngắn hạn từng lần" columns={2} />
    <InputGroup {...props} section={24} title="Hạn mức tín dụng và chiết khấu" columns={2} />
    <InputGroup {...props} section={25} title="Hạn mức bảo lãnh" columns={2} />
    <InputGroup {...props} section={26} title="Phương án đầu tư" columns={2} />
    <InputGroup {...props} section={27} title="Cân đối nguồn trả nợ" columns={2} />
    <InputGroup {...props} section={28} title="Pháp lý dự án" columns={2} />
    <InputGroup {...props} section={29} title="Thông tin dự án" columns={2} />
    <InputGroup {...props} section={30} title="Dự toán dự án" columns={2} />
    <InputGroup {...props} section={31} title="Cơ cấu vốn đầu tư" columns={2} />
    <InputGroup {...props} section={32} title="Thông số khai thác" columns={2} />
    <InputGroup {...props} section={33} title="Hiệu quả tài chính" columns={2} />
    <InputGroup {...props} section={34} title="Nguồn trả nợ" columns={2} />
    <InputGroup {...props} section={35} title="Tổng rủi ro tín dụng đề xuất" columns={2} />
    <InputGroup {...props} section={36} title="Vay vốn ngắn hạn" columns={2} />
    <InputGroup {...props} section={37} title="Hạn mức tín dụng" columns={2} />
    <InputGroup {...props} section={38} title="Vay trung và dài hạn" columns={2} />
    <InputGroup {...props} section={39} title="Tài sản bảo đảm" columns={2} />
    <InputGroup {...props} section={40} title="Góp vốn và khách hàng liên quan" columns={2} />
    <InputGroup {...props} section={41} title="Ý kiến đơn vị đề xuất" columns={1} />
    <InputGroup {...props} section={42} title="Thẩm định doanh nghiệp" columns={2} />
  </>;
}
