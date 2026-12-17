import {isReport,proposalParts} from './reportParts';
import {calculateMoney} from './bm11Money';
import type { Proposal } from './proposal';

export function proposalStore(owner:string) {
  const prefix='felix.docs.bm11.v1.'+owner+'.';
  function read(key:string):Proposal|undefined {
    const json=localStorage.getItem(key);
    if (json===null) return;
    const row=JSON.parse(json);
    if(row?.form==='BM06' && row.part===3)row.part=1;
    if (!row?.id || prefix+row.id!==key || !row.values || !Number.isInteger(row.part) || row.part<1 || (row.form && row.form!=='BM11'?!isReport(row.form)||!proposalParts(row).tabs.some(t=>t.id===row.part):row.part>14))
      throw Error('Không đọc được bản nháp biểu mẫu.');
    return row.form && isReport(row.form)?row:{...row,values:calculateMoney(row.values)};
  }
  return {
    list:()=>Object.keys(localStorage).filter(key=>key.startsWith(prefix)).flatMap(key=>read(key)??[]).sort((a,b)=>b.saved-a.saved),
    write(row:Proposal,remove=false) {
      const key=prefix+row.id;
      if ((read(key)?.saved??0)!==row.saved) throw Error('Bản nháp đã thay đổi ở cửa sổ khác. Hãy mở lại từ Tổng quan.');
      if (remove) localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify({...row,saved:Date.now()}));
      return read(key);
    }
  };
}
