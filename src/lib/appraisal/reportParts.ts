import type {FormField} from '../../types/appraisal';
import {forms} from './forms';
import {tabs,tabIndex} from './proposalParts';
import type {Proposal} from './proposal';

const groups:Record<string,[number,string][]> = {
  BM06:[[1,'Khách hàng'],[4,'CIC'],[6,'Kinh doanh'],[10,'Thu nhập'],[15,'Tài sản tích lũy'],[16,'Phương án vay'],[20,'Nguồn trả nợ'],[21,'Đề xuất tín dụng'],[23,'Tài sản bảo đảm'],[24,'Đánh giá'],[25,'Nhóm liên quan'],[28,'Ý kiến đơn vị'],[29,'Thẩm định']],
  BM07:[[1,'Khách hàng'],[2,'Quan hệ giao dịch'],[3,'CIC'],[5,'Tài sản bảo đảm'],[6,'Cập nhật khách hàng'],[7,'Hạn mức tín dụng'],[9,'Điều kiện bảo đảm'],[10,'Khoản vay liên quan'],[11,'Nội dung thay đổi'],[12,'Ý kiến đơn vị'],[13,'Thẩm định']],
  BM08:[[1,'Khách hàng'],[2,'Giao dịch Vietbank'],[4,'Quan hệ tín dụng'],[5,'Tổng rủi ro'],[6,'Vay ngắn hạn'],[7,'Hạn mức vay'],[8,'Vay trung dài hạn'],[9,'Tài sản bảo đảm'],[10,'Giải trình'],[11,'Ý kiến đơn vị'],[12,'Thẩm định']],
  BM09:[[1,'Khách hàng'],[3,'Thông tin tín dụng'],[4,'Nhu cầu và nguồn trả nợ'],[5,'Chủ trương'],[6,'Ý kiến đơn vị'],[7,'Thẩm định']]
};
export const isReport=(id:string)=>Object.hasOwn(groups,id);
export const formTitle=(id:string)=>id+' · '+forms.find(f=>f.id===id)?.title;
export function proposalParts({form='BM11',part}:Proposal){
  if(!isReport(form))return {tabs,index:tabIndex(part)};
  const list=groups[form].map(([id,title])=>({id,title}));
  return {tabs:list,index:Math.max(0,list.findIndex(t=>t.id===part))};
}

const extraSections:Record<string,Record<number,number>>={
  BM06:{40:3,223:8,224:8,270:9,367:12,412:13,825:23,966:24,989:25,1071:27,1128:29},
  BM07:{258:9,299:10,300:10,319:11,357:13},
  BM08:{67:4,109:5,385:10},
  BM09:{53:3}
};
export function reportFields(form:string,fields:FormField[],index:number){
  const list=groups[form];
  const start=index===0?0:list[index][0];
  const end=list[index+1]?.[0]??Infinity;
  return fields.filter(field=>{
    const section=extraSections[form][parseInt(field.id)]??field.section;
    return section>=start && section<end;
  });
}
