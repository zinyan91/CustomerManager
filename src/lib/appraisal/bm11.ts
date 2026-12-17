import type { FormValues } from '../../types/appraisal';

const choices = [
  ['14.0','14.1'],['15.0','15.1'],['32.0','32.1','33.0'],['34.0','34.1','34.2'],
  ['104.0','104.1'],['105.0','105.1'],['120.0','120.1','120.2'],['121.0','121.1','121.2'],
  ['199.0','200.0','201.0'],['273.0','274.0'],['366.0','367.0','368.0','369.0'],
  ...[334,340,346,352,358].map(n=>[n+'.0',(n+1)+'.0']),
];

export function editBM11(draft:FormValues,key:string,value:string) {
  const result={...draft};
  if (value) for(const id of choices.find(row=>row.includes(key))??[]) result[id]='';
  result[key]=value;
  return result;
}

export function singleApplicant(table:string) {
  let index=0;
  return table.replace(/<w:tr(?: [^>]*)?>.*?<\/w:tr>/gs,row=>{
    const n=index++;
    if (n<1 || n>20) return row;
    const cells=[...row.matchAll(/<w:tc>.*?<\/w:tc>/gs)];
    if (cells.length!==3) throw Error('Bảng bên đề nghị cấp tín dụng không khớp BM11.');
    const middle=cells[1][0].replace(/<w:tcW [^>]*\/>/,'<w:tcW w:w="8646" w:type="dxa"/>')
      .replace(/<w:gridSpan [^>]*\/>/,'<w:gridSpan w:val="11"/>');
    return row.slice(0,cells[1].index)+middle+row.slice(cells[2].index+cells[2][0].length);
  });
}

export function recipientWord(xml:string) {
  return xml.replace(/(>Kính gửi)(: NGÂN HÀNG [^<]+)(<\/w:t><\/w:r><w:r [^>]*><w:rPr>.*?<\/w:rPr><w:t xml:space="preserve">)(<\/w:t>)/s,
    (_,label,rest,next,end)=>label+next+rest.replace(/– +/,'– ')+end);
}
