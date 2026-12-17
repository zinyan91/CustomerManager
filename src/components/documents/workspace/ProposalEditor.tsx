import {formTitle} from '../../../lib/appraisal/reportParts';
import './proposalEditor.css';
import {SaveProposalCustomer} from './SaveProposalCustomer';
import {lazy,Suspense} from 'react';
import {ArrowLeft,Eye,Printer,Save,Sparkles,Pencil,FileDown,CheckCheck,UserRound,FileText} from 'lucide-react';
import type {DocsState} from '../../../hooks/useDocsWorkspace';
import type {Proposal} from '../../../lib/appraisal/proposal';
import {useProposalOutput} from '../../../hooks/useProposalOutput';
import {Button} from '../../ui/Button';
import {ProposalSections} from './ProposalSections';

const Assistant=lazy(()=>import('../../ai/AiChatDialog').then(m=>({default:m.AiChatDialog})));

export function ProposalEditor({c,row}:{c:DocsState;row:Proposal}) {
  const out=useProposalOutput(row,c.preview);
  const {file,error,retry}=out.template;
  return <div className="proposal-editor">
    <header className="proposal-heading">
      <svg className="proposal-lines" viewBox="0 0 500 120" preserveAspectRatio="none" fill="none" stroke="currentColor" aria-hidden="true">
        {Array.from({length:24},(_,i)=><path key={i} d={`M 0 ${155+i*3} C 160 ${135-i*7}, 270 ${-120+i*11}, 505 ${10+i*5}`}/>)}
      </svg>
      <Button leftIcon={<ArrowLeft size={18}/>} variant="outline" aria-label="Về Tổng quan" onClick={()=>c.navigate('home')}/>
      <div className="min-w-0 flex-1">
        <h1>{formTitle(c.selected)}</h1>
        <div className="flex gap-2 items-center font-semibold text-white mt-1.5"><UserRound size={15}/>{row.name}{row.cif && ' · '+row.cif}</div>
      </div>
      <span role="status" className="flex items-center gap-1.5 text-[13px] text-white">
        {c.dirty?<span className="size-2 rounded-full bg-amber-500"/>:<CheckCheck size={16} className="text-white"/>}
        {c.dirty?'Chưa lưu':'Đã lưu '+new Date(row.saved).toLocaleString('vi-VN')}
      </span>
    </header>
    <div className="proposal-actions sticky top-14 z-10 bg-panel">
      {c.preview?<Button leftIcon={<Pencil size={16}/>} variant="ghost" onClick={()=>c.screen==='view'?c.navigate('edit',row):c.setPreview(false)}>{c.screen==='view'?'Sửa':'Nhập liệu'}</Button>
        :<Button leftIcon={<Eye size={16}/>} variant="outline" className="proposal-preview" onClick={()=>{window.scrollTo(0,0);c.setPreview(true);}}>Xem PDF</Button>}
      <Button leftIcon={<Sparkles size={16}/>} variant="ghost" onClick={()=>c.setAi(!c.ai)}>Trợ lý AI</Button>
      {c.screen==='edit' && <Button leftIcon={<Save size={16}/>} onClick={c.save} disabled={!c.dirty}>Lưu</Button>}
      {c.screen==='edit' && row.customerId===null && <SaveProposalCustomer c={c} row={row}/>}
      <Button leftIcon={<Printer size={16}/>} variant="ghost" disabled={!file} onClick={out.print}>In</Button>
      <div className="flex sm:ml-auto gap-1">
        <Button leftIcon={<FileText size={16}/>} variant="ghost" disabled={!file||out.busy} onClick={()=>out.download('docx')}>Xuất Word</Button>
        <Button leftIcon={<FileDown size={16}/>} variant="ghost" disabled={!file||out.busy} onClick={()=>out.download('pdf')}>Xuất PDF</Button>
      </div>
    </div>
    {c.linkedId===row.id && <p className="px-5 py-2 text-accent" role="status">Đã lưu vào Danh sách KH.</p>}
    {error && <p className="text-neg p-4" role="alert">{error} <Button onClick={retry}>Thử lại</Button></p>}
    {out.error && <p className="text-neg p-4" role="alert">{out.error}</p>}
    {!error && !out.error && (!file || (c.preview && !out.url)) && <p role="status" className="p-6">Đang tải…</p>}
    {file && !c.preview && <ProposalSections c={c} row={row} fields={file.map.fields}/>}
    {out.url && <iframe ref={out.frame} onLoad={out.loaded} title={c.selected+' PDF'} src={out.url} className={c.preview?'w-full h-[calc(100dvh-205px)]':'fixed size-px opacity-0 pointer-events-none'}/>}
    {c.ai && <Suspense fallback={<p role="status">Đang tải…</p>}><Assistant isOpen mode="drawer" onClose={()=>c.setAi(false)}/></Suspense>}
  </div>;
}
