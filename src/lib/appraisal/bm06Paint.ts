import { loansFrom } from './bm06';
import type { FormField } from '../../types/appraisal';

export const loanField: FormField = { id:'loans',label:'Khoản cấp tín dụng',section:3,page:1,x:54.5,y:469.8,width:521,erase:0,start:0,end:0 };

export function paintLoans(ctx: CanvasRenderingContext2D, raw: string, family:string) {
  const rows = loansFrom(raw);
  if (!rows.length) return;
  const height = 69.8;
  const count = Math.max(3,rows.length);
  const columns = [0,139,274,400,521];
  ctx.fillStyle = 'white';
  ctx.fillRect(0,0,521,height);
  ctx.fillStyle = 'black';
  for (const x of columns.slice(1,-1)) ctx.fillRect(x,0,0.5,height);
  const step = count === 3 ? 17.9 : height/count;
  ctx.font = Math.min(10,step*0.8) + 'px '+(family || '"Arial Unicode MS", Arial');
  ctx.textBaseline = 'middle';
  for (let i=0;i<count;i++) {
    if (i) ctx.fillRect(0,i*step,521,0.5);
    const row = rows[i];
    if (!row) continue;
    [row.kind,row.currency,row.limit,row.balance].forEach((text,j) => {
      ctx.textAlign = j === 0 ? 'left' : j === 1 ? 'center' : 'right';
      const x = j === 0 ? 5 : j === 1 ? 206 : columns[j+1]-5;
      ctx.fillText(text,x,(i+0.5)*step,columns[j+1]-columns[j]-10);
    });
  }
}
