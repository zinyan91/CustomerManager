import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { layoutWord } from './soloWord';
import { soloFields } from './partner';
import { it, expect } from 'vitest';
import { submissionValues } from './submission';
import { partnerValues, resetPartner } from './partner';

const customer = { Id:1, CifKh:'1', FullName:'An', MaritalStatus:'Đã kết hôn', SpouseName:'Bình', SpousePhone:'012', KhlqAddress:'Huế' };
it('đọc vợ/chồng từ hồ sơ cũ, bỏ qua người bảo lãnh và nhận đồng ký vay', () => {
  expect(partnerValues('BM06',{},customer,[])).toMatchObject({'13.0':'Bình','28.0':'012','22.0':'Huế'});
  expect(partnerValues('BM07',{}, {...customer,KhlqRelationship:'Người bảo lãnh'},[]).partner).toBe('');
  expect(partnerValues('BM07',{}, {...customer,KhlqRelationship:'Đồng ký vay'},[])['12.0']).toBe('Bình');
  expect(partnerValues('BM09',{},customer,[])['33.0']).toBe('Bình');
  expect(resetPartner('BM06',{'13.0':'Bình','156.0':'ACB','114.0':'BIDV'},'')).toEqual({spouse:'','114.0':'BIDV'});
});
it('mỗi tờ trình nhận đúng đơn vị và ngày', () => {
  for (let i=6;i<=9;i++) {
    const v=submissionValues('BM0'+i,{date:'2026-12-16'});
    expect(v.unit).toBe('TTKD Nguyễn Ảnh Thủ');
    expect(Object.values(v).filter(s=>s.includes('2026')).length).toBeGreaterThan(0);
    expect(v['0.0']).toBe(i===9?'Nguyễn Ảnh Thủ':v.unit);
  }
});

it.each(['BM06','BM07'])('bảng người vay %s chỉ còn hai cột khi không có người đồng vay',async id=>{
  const file = 'apps/standalone/appraisal/'+id;
  const zip = await JSZip.loadAsync(readFileSync(file+'.docx'));
  const xml = await zip.file('word/document.xml')!.async('string');
  const solo = layoutWord(xml,id,{});
  const table = solo.split('<w:tbl>').find(t=>t.includes('Người vay (*)'))!.split('</w:tbl>')[0];
  expect(table.match(/<w:gridCol /g)).toHaveLength(2);
  for (const row of table.split('<w:tr ').slice(1)) expect(row.match(/<w:tc>/g)).toHaveLength(2);
  expect(table).not.toContain('hôn phối');
  if(id==='BM06'){
    const originalRows=xml.match(/<w:tr /g)!.length;
    const single=layoutWord(xml,id,{partner:'yes'});
    expect(single.match(/<w:tr /g)).toHaveLength(originalRows-2);
    expect(layoutWord(xml,id,{partner:'yes','121.0':'VIB','163.0':'ACB'})).toBe(xml);
    const multi=layoutWord(xml,id,{partner:'yes','114.rows':'4','156.rows':'1','114.row3.0':'A & B'});
    expect(multi.match(/<w:tr /g)).toHaveLength(originalRows+1);
    expect(multi).toContain('A &amp; B');
  }else expect(layoutWord(xml,id,{partner:'yes'})).toBe(xml);
  const fields = soloFields(id,JSON.parse(readFileSync(file+'.json','utf8')).fields);
  expect(fields.find(f=>f.label==='Họ tên người vay')!.width).toBeGreaterThan(350);
  expect(fields.some(f=>f.section===(id==='BM06'?5:4))).toBe(false);
});

it('BM11 bỏ cột vợ/chồng mà giữ phần bảo lãnh và hồ sơ',async()=>{
  const zip=await JSZip.loadAsync(readFileSync('apps/standalone/appraisal/BM11.docx'));
  const xml=await zip.file('word/document.xml')!.async('string');
  const solo=layoutWord(xml,'BM11',{});
  expect(solo).not.toContain('Vợ/chồng của khách hàng');
  expect(solo).toContain('BẢO LÃNH');
  expect(solo).toContain('DANH MỤC HỒ SƠ');
  expect(xml).not.toContain('☒');
  expect(layoutWord(xml,'BM11',{partner:'yes'})).toBe(xml);
});
