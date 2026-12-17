import {readFileSync} from 'node:fs';
import {reportFields,proposalParts} from './reportParts';
import {it,expect} from 'vitest';
import {createReport,reportIdentity} from './reportDraft';
import {updateProposal} from './proposal';
import {proposalCustomer} from './proposalCustomer';

it.each(['BM06','BM07','BM08','BM09'])('%s tạo thủ công, sửa, lưu đúng người',form=>{
  const row=createReport(form,'draft',[],undefined,'An',form==='BM08'?undefined:'Bình');
  const {fields}=JSON.parse(readFileSync('apps/standalone/appraisal/'+form+'.json','utf8'));
  const shown=proposalParts(row).tabs.flatMap((_,i)=>reportFields(form,fields,i));
  expect(new Set(shown).size).toBe(fields.length);
  expect(shown.length).toBe(fields.length);
  const dated=updateProposal(row,'date','2026-12-17',undefined,[]);
  const edited=updateProposal(dated,'unit','TTKD Test',undefined,[]);
  expect(edited.values['0.0']).toBe(form==='BM09'?'Test':'TTKD Test');
  expect(edited.values[form==='BM09'?'0.2':'1.0']).toContain('17');
  const saved=proposalCustomer(edited,'1',form==='BM08'?'Độc thân':'Đã kết hôn','');
  expect(saved.FullName).toBe('AN');
  expect(saved.SpouseName).toBe(form==='BM08'?undefined:'BÌNH');
  expect(saved.MonthlyIncome).toBeUndefined();
  const cleared=updateProposal(edited,'date','',undefined,[]);
  expect(cleared.values[form==='BM09'?'0.2':'1.0']).toBeUndefined();
});
it('BM06 đồng bộ ngày sinh và địa chỉ, không dùng nhầm ô tiền BM11',()=>{
  const row=createReport('BM06','x',[],{Id:1,CifKh:'01',FullName:'An',MaritalStatus:'Đã kết hôn',BirthDate:'1990-01-02',SpouseName:'Bình',SpouseBirthDate:'1991-02-03',SpouseTemporaryAddress:'Huế'});
  expect(reportIdentity(row)).toMatchObject({'11.0':'02/01/1990','12.0':'03/02/1991','30.0':'Huế'});
  const changed=updateProposal(row,'68.0','123',undefined,[]);
  expect(changed.values['68.0']).toBe('123');
  expect(reportIdentity(updateProposal(changed,'spouse','',undefined,[]))['12.0']).toBe('');
});
