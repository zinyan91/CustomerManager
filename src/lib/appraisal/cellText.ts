export function fitCell(text:string,width:number,height:number,measure:(line:string,size:number)=>number) {
  const words=text.trim().split(/\s+/);
  let size=10;
  for (;;) {
    const lines:string[]=[];
    let line='';
    for (const word of words) {
      const next=line ? line+' '+word : word;
      if (line && measure(next,size)>width) {
        lines.push(line);
        line=word;
      } else line=next;
    }
    lines.push(line);
    if (lines.length*size*1.2<=height && lines.every(value=>measure(value,size)<=width)) return {lines,size};
    if (size<=5) {
      const full=words.join(' ');
      return {lines:[full],size:Math.min(size,size*width/measure(full,size))};
    }
    size-=0.25;
  }
}
