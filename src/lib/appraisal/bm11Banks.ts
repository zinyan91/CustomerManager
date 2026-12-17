import type {FormValues} from '../../types/appraisal';
import {sumMoney} from './bm11Money';

export const bankRows=[154,164,174,184];
export const bankAmount=(id:string)=>bankRows.some(n=>id===(n+6)+'.0'||id===(n+7)+'.0');

export function bankTotals(values:FormValues,person?:0|1) {
  const rows=bankRows.filter(n=>person===undefined || values[(n+person)+'.0']==='X');
  return [6,7].map(offset=>sumMoney(rows.map(n=>values[(n+offset)+'.0']??'')));
}

function rowKeys(start:number) {
  return Array.from({length:9},(_,i)=>(start+i)+'.0');
}

export function bankCount(values:FormValues) {
  const used=bankRows.findLastIndex(n=>rowKeys(n).some(id=>values[id]?.trim()));
  const saved=Number(values.bankCount);
  return Math.max(1,used+1,Number.isInteger(saved)?Math.min(saved,bankRows.length):0);
}

export function editBankRows(values:FormValues,action:string) {
  const count=bankCount(values);
  if(action==='add')return {...values,bankCount:String(Math.min(bankRows.length,count+1))};
  const index=Number(action);
  if(!Number.isInteger(index)||index<0||index>=count)return values;
  const next:FormValues={...values,bankCount:String(Math.max(1,count-1))};
  for(let i=index;i<count;i++){
    rowKeys(bankRows[i]).forEach((id,j)=>{
      if(i+1<count)next[id]=values[(bankRows[i+1]+j)+'.0']??'';
      else delete next[id];
    });
  }
  return next;
}
