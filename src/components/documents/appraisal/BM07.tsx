import {ReportPeople} from './ReportPeople';
import { Submission } from './Submission';
import { InputGroup, type FormProps } from './InputGroup';

export function BM07(props: FormProps) {
  return <>
    <Submission {...props} id="BM07"/>
    <ReportPeople {...props} form="BM07"/>
    <InputGroup {...props} section={2} title="Quan hệ giao dịch" columns={2} />
    <InputGroup {...props} section={3} title="CIC người vay" columns={2} />
    <InputGroup {...props} section={4} title="CIC người hôn phối" columns={2} />
    <InputGroup {...props} section={5} title="Tài sản bảo đảm" columns={2} />
    <InputGroup {...props} section={6} title="Cập nhật khách hàng" columns={2} />
    <InputGroup {...props} section={7} title="Hạn mức tín dụng" columns={2} />
    <InputGroup {...props} section={8} title="Thông tin bổ sung" columns={2} />
    <InputGroup {...props} section={9} title="Điều kiện về tài sản bảo đảm" columns={2} />
    <InputGroup {...props} section={10} title="Khoản vay liên quan" columns={2} />
    <InputGroup {...props} section={11} title="Nội dung thay đổi" columns={1} />
    <InputGroup {...props} section={12} title="Ý kiến đơn vị đề xuất" columns={1} />
    <InputGroup {...props} section={13} title="Đơn vị thẩm định" columns={2} />
  </>;
}
