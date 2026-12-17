import { Submission } from './Submission';
import { InputGroup, type FormProps } from './InputGroup';

export function BM05(props: FormProps) {
  return <>
    <Submission {...props} id="BM05"/>
    <InputGroup {...props} section={1} title="Thông tin bổ sung" columns={2} />
    <InputGroup {...props} section={2} title="Giới thiệu doanh nghiệp" columns={2} />
    <InputGroup {...props} section={3} title="Thông tin tín dụng" columns={2} />
    <InputGroup {...props} section={4} title="Kết quả kinh doanh" columns={2} />
    <InputGroup {...props} section={5} title="Tình hình tài chính" columns={2} />
    <InputGroup {...props} section={6} title="Nhu cầu trình chủ trương" columns={2} />
    <InputGroup {...props} section={7} title="Ý kiến đơn vị đề xuất" columns={1} />
    <InputGroup {...props} section={8} title="Ý kiến đơn vị thẩm định" columns={1} />
  </>;
}
