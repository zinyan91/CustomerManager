import {useEffect,useRef,useState} from 'react';
import {BriefcaseBusiness,Building2,ChevronLeft,ChevronRight,FolderOpen,HandCoins,Landmark,ShieldCheck,UserRound,UsersRound,Wallet} from 'lucide-react';


const icons=new Map([[1,UserRound],[2,UsersRound],[3,Landmark],[6,HandCoins],[7,Wallet],[8,BriefcaseBusiness],[9,ShieldCheck],[12,Building2],[14,FolderOpen]]);

export function ProposalTabs({tabs,index,select}:{tabs:{id:number;title:string}[];index:number;select:(i:number)=>void}){
  const list=useRef<HTMLDivElement>(null);
  const [overflow,setOverflow]=useState(false);
  const [edges,setEdges]=useState({start:true,end:false});
  useEffect(()=>{
    const el=list.current!;
    const active=el.children[index] as HTMLElement;
    const sync=()=>{
      const remaining=el.scrollWidth-el.clientWidth;
      setEdges({start:el.scrollLeft<1,end:el.scrollLeft>=remaining-1});
    };
    const align=()=>{
      setOverflow(el.scrollWidth>el.parentElement!.clientWidth+1);
      const left=active.offsetLeft-el.scrollLeft;
      if(left<0)el.scrollLeft+=left;
      else if(left+active.offsetWidth>el.clientWidth)el.scrollLeft+=left+active.offsetWidth-el.clientWidth;
      sync();
    };
    align();
    const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(align);
    observer?.observe(el);
    el.addEventListener('scroll',sync);
    return ()=>{observer?.disconnect();el.removeEventListener('scroll',sync);};
  },[index]);
  const scroll=(direction:number)=>{
    const el=list.current!;
    el.scrollBy({left:direction*el.clientWidth*0.8});
  };
  return <div className="proposal-nav">
    {overflow && <button aria-label="Cuộn tab sang trái" disabled={edges.start} onClick={()=>scroll(-1)}><ChevronLeft size={18}/></button>}
    <div ref={list} role="tablist" aria-label="Phần của biểu mẫu">
      {tabs.map(({id,title},i)=>{
        const Icon=icons.get(id)??FolderOpen;
        return <button key={id} role="tab" tabIndex={index===i?0:-1} aria-selected={index===i} id={'part-'+i} aria-controls="proposal-part"
          onClick={()=>select(i)} onKeyDown={e=>{
            const next=({ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1} as Record<string,number>)[e.key];
            if(next===undefined)return;
            e.preventDefault();
            (list.current?.children[next] as HTMLElement)?.focus({preventScroll:true});
            select(next);
          }}><Icon size={18} aria-hidden="true"/>{title}</button>;
      })}
    </div>
    {overflow && <button aria-label="Cuộn tab sang phải" disabled={edges.end} onClick={()=>scroll(1)}><ChevronRight size={18}/></button>}
  </div>;
}
