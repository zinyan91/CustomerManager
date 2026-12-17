import {layoutCic} from './bm06CicWord';
import { singleApplicant } from './bm11';
import { fillLoans } from './bm06Word';
import type { FormValues } from '../../types/appraisal';

function tableAt(xml:string, paragraph:number, transform:(table:string)=>string) {
  const offset = [...xml.matchAll(/<w:p(?=[ />])/g)][paragraph].index;
  const start = xml.lastIndexOf('<w:tbl>',offset);
  const end = xml.indexOf('</w:tbl>',offset)+8;
  if (start<0 || end<offset) throw Error('Không tìm thấy bảng thông tin khách hàng.');
  return xml.slice(0,start)+transform(xml.slice(start,end))+xml.slice(end);
}

function mergeBorrower(table:string, width:number) {
  const grid = '<w:tblGrid><w:gridCol w:w="2785"/><w:gridCol w:w="'+width+'"/></w:tblGrid>';
  return table.replace(/<w:tblGrid>.*?<\/w:tblGrid>/s,grid)
    .replace(/<w:gridSpan w:val="2"\/>/g,'')
    .replace(/<w:tr(?: [^>]*)?>.*?<\/w:tr>/gs,row=>{
    const cells = [...row.matchAll(/<w:tc>.*?<\/w:tc>/gs)];
    if (cells.length!==3) return row;
    const middle = cells[1][0].replace(/<w:tcW [^>]*\/>/, '<w:tcW w:w="'+width+'" w:type="dxa"/>');
    const widow = cells[2][0].includes('Goá') ? cells[2][0].split('</w:pPr>').pop()!.split('</w:p>')[0] : '';
    const merged = widow ? middle.replace('</w:p>',()=>'<w:r><w:tab/></w:r>'+widow+'</w:p>') : middle;
    return row.slice(0,cells[1].index)+merged+row.slice(cells[2].index+cells[2][0].length);
  });
}

export function layoutWord(xml:string,id:string,values:FormValues) {
  if (id==='BM11' && !values.partner) return tableAt(xml,8,singleApplicant);
  if (id==='BM09' && !values.partner) {
    return tableAt(xml,33,table=>{
      const label = table.indexOf('Vợ/chồng khách hàng');
      if (label<0) throw Error('Không tìm thấy mục vợ/chồng.');
      return table.slice(0,table.lastIndexOf('<w:tr ',label))+'</w:tbl>';
    });
  }
  if (id!=='BM06' && id!=='BM07') return xml;
  const personal = id==='BM06';
  if (!values.partner) xml = tableAt(xml,personal?145:124,()=>'');
  if(personal){
    if(values.partner)xml=layoutCic(xml,values,156);
    xml=layoutCic(xml,values,114);
    xml=fillLoans(xml,values.loans);
  }
  return values.partner ? xml : tableAt(xml,personal?9:8,table=>mergeBorrower(table,personal?7650:7380));
}
