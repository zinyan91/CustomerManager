import type {FormValues} from '../../types/appraisal';
import {displayMoney,sumMoney} from './bm11Money';

export const cicStarts=[114,156];
export const cicKey=(start:number,row:number,col:number)=>row<2?(start+row*7+col)+'.0':start+'.row'+row+'.'+col;
export function cicCount(v:FormValues,start:number){
  const used=Array.from({length:6},(_,c)=>v[cicKey(start,1,c)]).some(x=>x?.trim());
  const saved=Number(v[start+'.rows']);
  return Math.max(used?2:1,Number.isSafeInteger(saved)?saved:0);
}

function totals(v:FormValues,start:number){
  const rows=Array.from({length:cicCount(v,start)},(_,i)=>i);
  const sum=(ids:string[])=>displayMoney(sumMoney(ids.map(id=>v[id]??'')));
  for(const r of rows)v[cicKey(start,r,4)]=sum([1,2,3].map(c=>cicKey(start,r,c)));
  for(const c of [1,2,3,4])v[start+14+c+'.0']=sum(rows.map(r=>cicKey(start,r,c)));
}

export function editCicRows(previous:FormValues,start:number,action:string){
  const count=cicCount(previous,start);
  const field=start+'.rows';
  if(action==='add')return {...previous,[field]:String(count+1)};
  const index=Number(action);
  if(!Number.isInteger(index)||index<0||index>=count)return previous;
  const v:FormValues={...previous,[field]:String(Math.max(1,count-1))};
  for(let r=index;r<count;r++)for(let c=0;c<6;c++){
    const key=cicKey(start,r,c);
    if(r+1<count)v[key]=previous[cicKey(start,r+1,c)]??'';
    else delete v[key];
  }
  totals(v,start);
  return v;
}

export function editCicAmount(v:FormValues,id:string){
  for(const start of cicStarts){
    if(![1,2,3,8,9,10].includes(parseInt(id)-start) &&
       !(id.startsWith(start+'.row') && /\.[123]$/.test(id)))continue;
    v[id]=displayMoney(v[id]);
    totals(v,start);
  }
}
