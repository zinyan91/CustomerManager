import {it,expect} from 'vitest';
import {assetRows,crmAsset,assetTotal,upgradeAssets} from './bm11Assets';
import {readFileSync} from 'node:fs';
import JSZip from 'jszip';
import {fillAssetWord} from './bm11AssetOutput';

it('giữ mã có số 0, cộng giá trị thẩm định đúng cả khi bằng 0',()=>{
  const rows=assetRows({'271.0':'00123'});
  expect(rows[0]['271.0']).toBe('00123');
  expect(assetTotal(rows)).toBe('');
  const item=crmAsset({Id:1,CustomerId:2,AppraisedValue:0,Value:500});
  expect(assetTotal([item])).toBe('0');
  expect(assetTotal([item,{amount:'2000000'},{amount:'3000'}])).toBe('2,003,000');
});


it('xuất từng tài sản vào riêng một hàng Word',async()=>{
  const path='apps/standalone/appraisal/BM11';
  const map=JSON.parse(readFileSync(path+'.json','utf8'));
  const zip=await JSZip.loadAsync(readFileSync(path+'.docx'));
  const xml=await zip.file('word/document.xml')!.async('string');
  const values={assets:JSON.stringify([{'269.0':'Nhà A','273.0':'X'},{'269.0':'Đất B','274.0':'X'}])};
  const word=fillAssetWord(xml,map,values);
  expect(word).toContain('Nhà A');
  expect(word).toContain('Đất B');
  expect(word.split('</w:tr>').length).toBe(xml.split('</w:tr>').length+1);
});

it('cập nhật dòng CRM cũ, giữ nội dung sửa tay và dòng nhập thêm',()=>{
  const data=JSON.stringify([{crmId:'1','269.0':'Đất – Thửa 12'},{crmId:'2','269.0':'Nhà riêng','270.0':'Bình'},{}]);
  const items=[1,2].map(Id=>({Id,CustomerId:3,AssetType:'Đất',Address:'Thửa 12'}));
  const owner={Id:3,FullName:'An'};
  const result=upgradeAssets(data,items,owner);
  expect(JSON.parse(result)).toMatchObject([{'269.0':'Thửa 12','270.0':'An'},{'269.0':'Nhà riêng','270.0':'Bình'},{}]);
  expect(upgradeAssets(result,items,owner)).toBe(result);
});

it('Word bỏ tab chấm của dòng đã nhập, giữ tab dòng trống',async()=>{
  const path='apps/standalone/appraisal/BM11';
  const map=JSON.parse(readFileSync(path+'.json','utf8'));
  const zip=await JSZip.loadAsync(readFileSync(path+'.docx'));
  const xml=await zip.file('word/document.xml')!.async('string');
  const filled=fillAssetWord(xml,map,{'64.0':'50,000,000','68.0':'0'});
  const rows=filled.match(/<w:p(?=[ />])[^>]*>.*?<\/w:p>/gs)!;
  expect(rows[64]).not.toContain('<w:tab/>');
  expect(rows[65]).toContain('<w:tab/>');
  expect(rows[68]).not.toContain('<w:tab/>');
  expect(rows[64].replace(/<[^>]*>/g,'').replace(/\s+/g,' ')).toBe('Lương: 50,000,000 đồng');
});
