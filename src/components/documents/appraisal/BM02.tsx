import { Submission } from './Submission';
import { InputGroup, type FormProps } from './InputGroup';

export function BM02(props: FormProps) {
  return <>
    <Submission {...props} id="BM02"/>
    <InputGroup {...props} section={1} title="Thông tin pháp lý doanh nghiệp" columns={2} />
    <InputGroup {...props} section={2} title="Giao dịch tại Vietbank" columns={2} />
    <InputGroup {...props} section={3} title="Thông tin bổ sung" columns={2} />
    <InputGroup {...props} section={4} title="Tín dụng tại các TCTD" columns={2} />
    <InputGroup {...props} section={5} title="Tổng rủi ro đề xuất" columns={2} />
    <InputGroup {...props} section={6} title="Vay ngắn hạn" columns={2} />
    <InputGroup {...props} section={7} title="Hạn mức vay vốn" columns={2} />
    <InputGroup {...props} section={8} title="Vay trung và dài hạn" columns={2} />
    <InputGroup {...props} section={9} title="Danh mục tài sản bảo đảm" columns={2} />
    <InputGroup {...props} section={10} title="Giải trình bổ sung" columns={1} />
    <InputGroup {...props} section={11} title="Ý kiến đơn vị đề xuất" columns={1} />
    <InputGroup {...props} section={12} title="Ý kiến đơn vị thẩm định" columns={1} />
  </>;
}
