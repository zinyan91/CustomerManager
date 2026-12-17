import { expect,it } from 'vitest';
import { fitCell } from './cellText';
import type { TemplateMap } from '../../types/appraisal';
import { applicantOutput, applicantFields } from './bm11Layout';
import { soloFields } from './partner';
import template from '../../../apps/standalone/appraisal/BM11.json';

it('BM11 dùng toàn bộ ô khi gộp cột và xuống dòng khi chia đôi',()=>{
  const fields=(template as TemplateMap).fields.filter(f=>['26.0','27.0'].includes(f.id));
  const solo=applicantFields(soloFields('BM11',fields),true);
  const pair=applicantFields(fields,false);
  expect(solo).toHaveLength(1);
  expect(solo[0].width+solo[0].x).toBe(pair[1].x+pair[1].width);
  const address='123 đường Hoa Mai, phường An Bình, thành phố Thủ Đức, Thành phố Hồ Chí Minh';
  for(const field of [solo[0],...pair]){
    const result=fitCell(address,field.width,field.cell!.height,(s,size)=>s.length*size/2);
    expect(result.size).toBe(10);
    expect(result.lines).toHaveLength(Math.ceil(address.length/(field.width/5)));
    expect(result.lines.join(' ')).toEqual(address);
  }
});
it('BM11 chỉ định dạng bản xuất, giữ nguyên dữ liệu đầu vào',()=>{
  const raw={'8.0':'Lê An','9.0':'Đỗ Minh','21.0':'012345678901','23.0':'A1234567','64.0':'12000000','79.0':'0'};
  expect(applicantOutput(raw)).toEqual({'199.0':'X','8.0':'LÊ AN','9.0':'ĐỖ MINH','21.0':'0123 4567 8901','23.0':'A1234567','64.0':'12,000,000','79.0':'0'});
  expect(raw['8.0']).toBe('Lê An');
});

it('BM11 mặc định không phải thu thập và giữ lựa chọn đã lưu',()=>{
  expect(applicantOutput({})['199.0']).toBe('X');
  for(const id of ['200.0','201.0']){
    expect(applicantOutput({[id]:'X'})).toEqual({[id]:'X'});
  }
});

it('BM11 căn ô cơ quan và dấu chọn theo bảng PDF trang đầu, giữ vị trí trang sau',()=>{
  const fields=(template as TemplateMap).fields;
  for(const solo of [true,false]){
    const mapped=applicantFields(solo?soloFields('BM11',fields):fields,solo);
    const get=(key:string)=>mapped.find(f=>f.id===key)!;
    expect(get('48.0')).toMatchObject({x:187,y:595,cell:{height:48}});
    expect(get('52.0')).toMatchObject({x:187,y:645,cell:{height:58}});
    expect(get('14.0').x).toBeCloseTo(solo?310.8:214.7);
    expect(get('58.0')).toMatchObject({x:139,y:74});
    if(!solo)expect(get('56.0')).toMatchObject({x:379,y:645,width:181});
  }
});
