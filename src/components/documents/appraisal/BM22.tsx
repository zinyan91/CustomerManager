import { InputGroup, type FormProps } from './InputGroup';
import { Submission } from './Submission';

export function BM22(props:FormProps) {
  return <>
    <Submission {...props} id="BM22"/>
    <InputGroup {...props} section={1} title="Khách hàng nhận thông báo" columns={1}/>
    <InputGroup {...props} section={2} title="Hạn mức tín dụng" columns={2}/>
    <InputGroup {...props} section={3} title="Khoản cấp tín dụng từng lần" columns={2}/>
    <InputGroup {...props} section={4} title="Phát hành thư bảo lãnh" columns={2}/>
    <InputGroup {...props} section={5} title="Chiết khấu bộ chứng từ LC" columns={2}/>
    <InputGroup {...props} section={6} title="Nội dung khác" columns={1}/>
  </>;
}
