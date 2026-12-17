import {applicantOutput} from './bm11Layout';
import {it,expect} from 'vitest';
import {editableMap,tabIndex,tabs} from './proposalParts';
import template from '../../../apps/standalone/appraisal/BM11.json';
import type {TemplateMap} from '../../types/appraisal';
import {fillWord} from './word';
import {readFileSync} from 'node:fs';
import JSZip from 'jszip';

it('giữ nguyên phần ký, xác nhận và phụ lục 1 kể cả khi mở nháp cũ',async()=>{
  const map=editableMap(template as TemplateMap);
  const manual=template.fields.filter(f=>[4,10,11,13].includes(f.section));
  expect(manual).toHaveLength(98);
  expect(map.fields).toEqual(template.fields.filter(f=>![4,10,11,13].includes(f.section)));
  const zip=await JSZip.loadAsync(readFileSync('apps/standalone/appraisal/BM11.docx'));
  const xml=await zip.file('word/document.xml')!.async('string');
  expect(fillWord(xml,map.fields,Object.fromEntries(manual.map(f=>[f.id,'X'])))).toBe(xml);
  const filled=fillWord(xml,map.fields,applicantOutput({'194.0':'OLD_REFERENCE'}));
  expect(filled).not.toContain('OLD_REFERENCE');
  const paragraphs=filled.match(/<w:p(?=[ >]).*?<\/w:p>/gs)!;
  expect(paragraphs[199]).toContain('☒');
  expect(paragraphs[200]+paragraphs[201]).not.toContain('☒');
  expect([5,10,11,13].map(n=>tabs[tabIndex(n)].id)).toEqual([6,9,9,12]);
});
