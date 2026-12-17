import {ReportPeople} from './ReportPeople';
import { Submission } from './Submission';
import { InputGroup, type FormProps } from './InputGroup';

export function BM09(props: FormProps) {
  return <>
    <Submission {...props} id="BM09"/>
    <ReportPeople {...props} form="BM09"/>
    <InputGroup {...props} section={2} title="Thông tin bổ sung" columns={2} />
    <InputGroup {...props} section={3} title="Thông tin tín dụng" columns={2} />
    <InputGroup {...props} section={4} title="Nhu cầu tín dụng và nguồn trả nợ" columns={2} />
    <InputGroup {...props} section={5} title="Nhu cầu trình chủ trương" columns={2} />
    <InputGroup {...props} section={6} title="Ý kiến đơn vị đề xuất" columns={1} />
    <InputGroup {...props} section={7} title="Ý kiến đơn vị thẩm định" columns={1} />
  </>;
}
