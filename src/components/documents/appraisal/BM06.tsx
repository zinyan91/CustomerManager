import {ReportPeople} from './ReportPeople';
import { Submission } from './Submission';
import {BM06Relationship} from './BM06Relationship';
import { BM06Cic } from './BM06Cic';
import { legalDetail } from '../../../lib/appraisal/bm06';
import { InputGroup, type FormProps } from './InputGroup';

export function BM06(props: FormProps) {
  return <>
    <Submission {...props} id="BM06"/>
    <ReportPeople {...props} form="BM06"/>
    <InputGroup {...props} fields={props.fields.filter(f=>parseInt(f.id)!==40)} section={2} title="Thông tin bổ sung" columns={2} />
    <BM06Relationship {...props}/>
    <BM06Cic {...props} section={4}/>
    <BM06Cic {...props} section={5}/>
    <InputGroup {...props} fields={props.fields.filter(f=>!legalDetail.test(f.id) || props.values[parseInt(f.id)+'.0']==='X')} section={6} title="Pháp lý kinh doanh" columns={2} />
    <InputGroup {...props} section={7} title="Cơ sở vật chất" columns={2} />
    <InputGroup {...props} section={8} title="Tình hình tài chính" columns={2} />
    <InputGroup {...props} section={9} title="Kết quả hoạt động kinh doanh" columns={2} />
    <InputGroup {...props} section={10} title="Thu nhập từ lương" columns={2} />
    <InputGroup {...props} section={11} title="Thu nhập cho thuê tài sản" columns={2} />
    <InputGroup {...props} section={12} title="Thu nhập kinh doanh" columns={2} />
    <InputGroup {...props} section={13} title="Lợi nhuận doanh nghiệp" columns={2} />
    <InputGroup {...props} section={14} title="Nguồn thu khác" columns={2} />
    <InputGroup {...props} section={15} title="Tài sản tích lũy" columns={2} />
    <InputGroup {...props} section={16} title="Vay ngắn hạn từng lần" columns={2} />
    <InputGroup {...props} section={17} title="Hạn mức tín dụng" columns={2} />
    <InputGroup {...props} section={18} title="Đầu tư tài sản cố định" columns={2} />
    <InputGroup {...props} section={19} title="Vay phục vụ đời sống" columns={2} />
    <InputGroup {...props} section={20} title="Cân đối nguồn trả nợ" columns={2} />
    <InputGroup {...props} section={21} title="Tổng hạn mức đề xuất" columns={2} />
    <InputGroup {...props} section={22} title="Chi tiết khoản vay" columns={2} />
    <InputGroup {...props} section={23} title="Tài sản bảo đảm" columns={2} />
    <InputGroup {...props} section={24} title="Đánh giá đề xuất" columns={2} />
    <InputGroup {...props} section={25} title="Nhóm khách hàng liên quan" columns={2} />
    <InputGroup {...props} section={26} title="Chất lượng tín dụng" columns={2} />
    <InputGroup {...props} section={27} title="Tín dụng nhóm liên quan" columns={2} />
    <InputGroup {...props} section={28} title="Ý kiến đơn vị đề xuất" columns={1} />
    <InputGroup {...props} section={29} title="Thẩm định khách hàng cá nhân" columns={2} />
  </>;
}
