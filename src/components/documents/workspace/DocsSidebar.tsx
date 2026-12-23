import { ChevronDown,Files,LayoutDashboard,Menu } from 'lucide-react';
import { forms,folders } from '../../../lib/appraisal/forms';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { TEMPLATE_BY_ID } from '../registry/templates';
import type { Controller } from './DocsWorkspace';

const item='text-left flex items-center gap-2.5 w-full rounded-lg px-3 py-2.5 hover:bg-surface cursor-pointer aria-pressed:text-accent aria-pressed:bg-accent-soft aria-pressed:font-semibold';
export function DocsSidebar({ctrl,c}:{ctrl:Controller;c:DocsState}) {
  const groups=[{id:'appraisal',label:'Thẩm định và phê duyệt',icon:Files,documents:[]},...ctrl.dossiers];
  return <aside className="lg:w-64 xl:w-72 shrink-0 bg-panel border-line border-b lg:border-r lg:border-b-0">
    <button className="lg:hidden flex gap-2 items-center px-4 py-3" aria-expanded={c.menu} onClick={()=>c.setMenu(!c.menu)}><Menu size={18}/>Danh mục</button>
    <nav aria-label="Danh mục biểu mẫu" className={(c.menu?'block':'hidden')+' lg:block sticky top-14 p-3 max-h-[calc(100dvh-56px)] overflow-auto'}>
      <button className={item+' mb-3 font-semibold'} aria-pressed={c.screen==='home'} onClick={()=>c.navigate('home')}><LayoutDashboard size={18}/>Tổng quan</button>
      <div className="border-t border-line pt-3 space-y-1">
        {groups.map(g=><div key={g.id}>
          <button className={item+' font-semibold text-[13px]'} aria-expanded={c.group===g.id} onClick={()=>c.setGroup(c.group===g.id?'':g.id)}>
            <g.icon size={17} className="shrink-0"/>{g.label}<ChevronDown size={15} className={'ml-auto shrink-0 '+(c.group===g.id?'rotate-180':'')}/>
          </button>
          {c.group===g.id && <div className="ml-5 border-l border-line pl-2 text-[13px] text-ink-muted">
            {g.id==='giai_ngan'?<>
              <button className={item} aria-pressed={c.screen==='drawNew'} onClick={()=>c.openForm('giai_ngan')}>Tạo hồ sơ giải ngân</button>
            </>:g.id==='the_tin_dung'?
              <button className={item} aria-pressed={c.screen==='card'} onClick={()=>c.card.start('cc_danh_muc')}>Tạo hồ sơ thẻ tín dụng</button>
            :g.id==='sua_chua_nha'?
              <button className={item} aria-pressed={c.screen==='repair'} onClick={()=>c.repair.start('construction')}>Tạo hồ sơ sửa chữa nhà</button>
            :g.id==='appraisal'?folders.map((title,i)=><div key={title}>
              <h3 className="px-3 pt-3 pb-1 text-xs font-semibold text-ink">{title}</h3>
              {forms.filter(f=>f.folder===i).map(f=><button key={f.id} className={item}
                aria-pressed={f.id===c.selected?['edit','view','new'].includes(c.screen):c.screen==='legacy' && c.legacy.form.id===f.id}
                onClick={()=>c.openForm(f.id)}>{f.id} · {f.title}</button>)}
            </div>):g.documents.map(({templateId,optional})=><div key={templateId} className="flex items-center">
              <button disabled={ctrl.isExcludedIn(g.id,templateId)} className={item+' disabled:opacity-50'}
                aria-pressed={g.id==='cho_thue'?c.screen==='lease' && c.lease.draft?.template===templateId:c.screen==='dossier' && ctrl.activeDossier.id===g.id && ctrl.state.activeDocId===templateId}
                onClick={()=>{if(g.id==='cho_thue')c.lease.start(templateId);else if(c.navigate('dossier'))ctrl.selectDocIn(g.id,templateId);}}>{TEMPLATE_BY_ID[templateId].label}</button>
              {optional && <input type="checkbox" className="accent-accent" aria-label={'Gồm '+TEMPLATE_BY_ID[templateId].label}
                checked={!ctrl.isExcludedIn(g.id,templateId)} onChange={()=>ctrl.toggleOptionalIn(g.id,templateId)}/>}
            </div>)}
          </div>}
        </div>)}
      </div>
    </nav>
  </aside>;
}
