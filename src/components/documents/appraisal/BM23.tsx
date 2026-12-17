import { InputGroup, type FormProps } from './InputGroup';
import { Submission } from './Submission';

export function BM23(props:FormProps) {
  return <>
    <Submission {...props} id="BM23"/>
    <InputGroup {...props} section={1} title="Thông báo từ chối cấp tín dụng" columns={1}/>
  </>;
}
