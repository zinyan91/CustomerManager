import { fitCell } from './cellText';
import { fontStack, type DocsFont } from '../docsFont';
import { paintLoans } from './bm06Paint';
import type { FormField } from '../../types/appraisal';

export function paintField(ctx: CanvasRenderingContext2D, field: FormField, text: string, bm06 = false, font:DocsFont='original') {
  text = (field.prefix??'')+text+(field.suffix??'');
  if (field.id === 'loans') return paintLoans(ctx,text,fontStack(font));
  if (field.cell) {
    const {height,caption='',heading,center,bold,italic,red}=field.cell;
    const family=fontStack(font) || '"Arial Unicode MS", Arial';
    const setSize=(size:number)=>{ ctx.font=(italic?'italic ':'')+(bold?'bold ':'')+size+'px '+family; };
    if (field.cell.optionOffset!==undefined) {
      const x=field.cell.optionOffset;
      ctx.fillStyle='white';
      ctx.fillRect(0,0,field.width,height);
      ctx.strokeStyle='black';
      ctx.lineWidth=0.55;
      ctx.strokeRect(x,4.5,6,6);
      if (text.trim()) {
        ctx.beginPath();
        ctx.moveTo(x,4.5);
        ctx.lineTo(x+6,10.5);
        ctx.moveTo(x+6,4.5);
        ctx.lineTo(x,10.5);
        ctx.stroke();
      }
      setSize(10);
      ctx.fillStyle='black';
      ctx.fillText(caption,x+10,11);
      return;
    }
    const {lines,size}=fitCell(caption+text,field.width,height,(line,pt)=>{
      setSize(pt);
      return ctx.measureText(line).width;
    });
    setSize(size);
    if (caption || field.cell.leader) {
      ctx.fillStyle='white';
      ctx.fillRect(0,0,caption?field.width:Math.min(field.width,ctx.measureText(text).width+1),height);
    }
    ctx.fillStyle=red?'#ff0000':'black';
    lines.forEach((line,i)=>{
      const x=center?(field.width-ctx.measureText(line).width)/2:0;
      const y=height/2+(i-(lines.length-1)/2)*Math.min(size*1.75,(height-size)/(lines.length-1 || 1))+size*0.34;
      ctx.fillText(line,x,y);
      if (heading) ctx.fillRect(x,y+2,ctx.measureText('Kính gửi').width,0.5);
    });
    return;
  }
  if (field.box) {
    const [x,y,w,h]=field.box;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+w,y+h);
    ctx.moveTo(x+w,y);
    ctx.lineTo(x,y+h);
    ctx.lineWidth=0.85;
    ctx.stroke();
    return;
  }
  if (bm06 && field.check) {
    ctx.beginPath();
    ctx.moveTo(1.6,5.5);
    ctx.lineTo(5.6,9.5);
    ctx.moveTo(5.6,5.5);
    ctx.lineTo(1.6,9.5);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    return;
  }
  const { width, erase, check } = field;
  const heading = field.section === 0 && (field.label === 'Đơn vị trình' || field.label === 'Ngày trình');
  const personal = bm06 || heading || (field.section===1 && /^Họ tên người/.test(field.label));
  if (erase && !check) {
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, Math.ceil(erase), field.prefix || field.suffix ? 13.3 : heading ? 12 : personal ? 12.5 : 11);
  }
  ctx.fillStyle = 'black';
  ctx.font = check ? 'bold 10px Arial' : personal ? '10px "Arial Unicode MS", Arial' : '10px "Times New Roman"';
  if (!check && font !== 'original') ctx.font='10px '+fontStack(font);
  if (field.label==='Ngày trình' || (personal && /^Họ tên người/.test(field.label))) ctx.font = 'italic ' + ctx.font;
  if (!check && font !== 'original') ctx.font='10px '+fontStack(font);
  if (field.label==='Đơn vị trình') ctx.font = 'bold ' + ctx.font;
  ctx.fillText(check ? 'X' : text, check ? 1 : 0, personal ? 10.5 : 9, width);
}
