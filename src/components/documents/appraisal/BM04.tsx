import { Submission } from './Submission';
import { InputGroup, type FormProps } from './InputGroup';

export function BM04(props: FormProps) {
  return <>
    <Submission {...props} id="BM04"/>
    <InputGroup {...props} section={1} title="Tổng rủi ro hiện tại" columns={2} />
    <InputGroup {...props} section={2} title="Vay ngắn hạn" columns={2} />
    <InputGroup {...props} section={3} title="Thông tin bổ sung" columns={2} />
    <InputGroup {...props} section={4} title="Hạn mức vay vốn" columns={2} />
    <InputGroup {...props} section={5} title="Vay trung và dài hạn" columns={2} />
    <InputGroup {...props} section={6} title="Tài sản bảo đảm" columns={2} />
    <InputGroup {...props} section={7} title="Giải chấp" columns={2} />
    <InputGroup {...props} section={8} title="Thay đổi điều kiện cấp tín dụng" columns={2} />
    <InputGroup {...props} section={9} title="Các thay đổi khác" columns={1} />
    <InputGroup {...props} section={10} title="Cập nhật pháp lý" columns={2} />
    <InputGroup {...props} section={11} title="Giao dịch tại Vietbank" columns={2} />
    <InputGroup {...props} section={12} title="Khách hàng liên quan" columns={2} />
    <InputGroup {...props} section={13} title="Thông tin tại các TCTD" columns={2} />
    <InputGroup {...props} section={14} title="Thông tin tài khoản" columns={2} />
    <InputGroup {...props} section={15} title="Hoạt động kinh doanh" columns={2} />
    <InputGroup {...props} section={16} title="Thông tin tài chính" columns={2} />
    <InputGroup {...props} section={17} title="Số liệu tài chính tóm tắt" columns={2} />
    <InputGroup {...props} section={18} title="Ý kiến đơn vị đề xuất" columns={1} />
    <InputGroup {...props} section={19} title="Đơn vị thẩm định" columns={2} />
  </>;
}
