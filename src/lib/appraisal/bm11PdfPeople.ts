import type {Content,CustomTableLayout,TableCell} from 'pdfmake/interfaces';
import type {FormValues} from '../../types/appraisal';
import {peopleRows,criterion,type Line} from './bm11PeopleRows';

export const layout:CustomTableLayout={
  hLineWidth:()=>.5,vLineWidth:()=>.5,hLineColor:()=>'#333333',vLineColor:()=>'#333333',
  paddingLeft:()=>4,paddingRight:()=>4,paddingTop:()=>3,paddingBottom:()=>3
};
export const shade='#eeece1';
export function mark(checked:boolean){
  return {text:checked?'☒':'☐',style:'mark'};
}

function renderLine(line:Line,wide=false):Content{
  if(line.checked!==undefined){
    const columns:Content[]=[];
    for(let part:Line|undefined=line;part;part=part.paired)columns.push({text:[mark(!!part.checked),' '+part.text]});
    return {columns};
  }
  if(line.amount!==undefined){
    const dots='.'.repeat((wide?112:48)-Math.ceil(line.text.length*1.6));
    return {text:line.text+dots+' đồng'};
  }
  return {text:line.text||' ',bold:line.bold,italics:line.italic,alignment:line.center?'center':'left',color:line.red?'#ff0000':'black'};
}

export function peopleTables(values:FormValues,solo:boolean):Content[]{
  const all=peopleRows(values,solo);
  const split=all.findIndex(r=>r.heading);
  return [all.slice(0,split),all.slice(split)].map((rows,i)=>{
    const columns=i===0 && solo?2:3;
    const body=rows.map(row=>{
      const cells:TableCell[]=row.cells.map(cell=>({stack:cell.map(line=>renderLine(line,columns===2)),verticalAlignment:'middle'}));
      if(row.heading)return [{stack:row.cells[0].map(line=>renderLine(line)),colSpan:columns,fillColor:shade},...Array.from({length:columns-1},()=>({}))];
      return cells;
    });
    return {layout,table:{widths:columns===2?[criterion-8.5,'*']:[criterion-8.5,'*','*'],body,headerRows:i?0:1,keepWithHeaderRows:1,
      heights:(n:number)=>Math.max(0,rows[n].min-6),dontBreakRows:true}};
  });
}

