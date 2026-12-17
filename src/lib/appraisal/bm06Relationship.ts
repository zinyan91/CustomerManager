import type {FormField,FormValues} from '../../types/appraisal';
import {cicStarts,editCicAmount} from './bm06CicRows';

const personalGroups=[['40.0','40.1'],['72.0','73.0'],['75.0','76.0'],['81.0','81.1'],['91.0','91.1']];
const details:Record<string,string[]>={
  '40.1':['40.2'],'73.0':['73.1'],'76.0':['77.0','77.1','78.0','78.1','79.0','79.1'],
  '77.0':['77.1'],'78.0':['78.1'],'79.0':['79.1']
};

const key=(n:number)=>n+'.0';
for(const start of cicStarts){
  personalGroups.push([key(start+21),start+21+'.1',start+21+'.2',key(start+22),start+22+'.1']);
  for(const n of [25,26,27])details[key(start+n)]=[start+n+'.1'];
}

export function applyRelationshipEdit(v:FormValues,id:string){
  const group=personalGroups.find(keys=>keys.includes(id));
  const cleared=v[id]?group?.filter(k=>k!==id)??[]:[id];
  for(const parent of cleared){
    v[parent]='';
    for(const child of details[parent]??[])v[child]='';
  }
  for(const start of cicStarts){
    const noHistory=key(start+24);
    const history=[25,26,27].map(n=>key(start+n));
    if(id===noHistory && v[id])for(const check of history){
      v[check]='';
      v[details[check][0]]='';
    }
    if(history.includes(id) && v[id])v[noHistory]='';
  }
  editCicAmount(v,id);
}

export function relationshipFields(fields:FormField[]){
  const offsets:Record<number,number>={139:39,140:35,141:16,181:39,182:35,183:16};
  const extra:FormField[]=[];
  for(const f of fields){
    const n=parseInt(f.id);
    const start=offsets[n];
    if(start && f.check)extra.push({...f,id:n+'.1',check:false,start,end:start+10,label:'Chi tiết'});
    if(f.id==='91.0')extra.push({...f,id:'89.0',check:false,start:4,end:33,label:'Biên độ sinh lời từ cho vay'});
  }
  return [...fields,...extra];
}
