import { drawForms } from '../../../lib/disbursement/forms';
import { ChevronDown } from 'lucide-react';
import { forms,folders } from '../../../lib/appraisal/forms';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { TEMPLATE_BY_ID } from '../registry/templates';
import type { Controller } from './DocsWorkspace';

import { Dialog, DialogContent, DialogTitle } from '../../ui/Dialog';

const item='text-left flex items-center gap-2.5 w-full rounded-lg px-3 py-2.5 hover:bg-surface cursor-pointer aria-pressed:text-accent aria-pressed:bg-accent-soft aria-pressed:font-semibold';

export function FormPicker({ctrl,c,groups}:{ctrl:Controller;c:DocsState;groups: Controller['dossiers']}) {
  return <Dialog open={c.group !== null} onOpenChange={open=>{if(!open)c.setGroup(null)}}>
    <DialogContent aria-describedby={undefined} className="text-ink text-sm">
      <DialogTitle className="px-5 py-4">Chọn biểu mẫu</DialogTitle>
      <div className="border-t border-line overflow-y-auto p-3 space-y-1">
        {groups.map(g=><div key={g.id}>
          <button className={item+' font-semibold text-[13px]'} aria-expanded={c.group===g.id} onClick={()=>c.setGroup(c.group===g.id?'':g.id)}>
            <g.icon size={17} className="shrink-0"/>{g.label}<ChevronDown size={15} className={'ml-auto shrink-0 '+(c.group===g.id?'rotate-180':'')}/>
          </button>
          {c.group===g.id && <div className="ml-5 border-l border-line pl-2 text-[13px] text-ink-muted">
            {g.id==='giai_ngan'?drawForms.map(form=>
              <button key={form.id} className={item} onClick={()=>c.gn.start(form.id)}>{form.label}</button>
            ):g.id==='the_tin_dung'?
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
                aria-pressed={g.id==='van_hanh_tap_trung'?c.screen==='vhtt' && c.vhtt.draft?.template===templateId:g.id==='cho_thue'?c.screen==='lease' && c.lease.draft?.template===templateId:c.screen==='dossier' && ctrl.activeDossier.id===g.id && ctrl.state.activeDocId===templateId}
                onClick={()=>{if(g.id==='van_hanh_tap_trung')c.vhtt.start(templateId);else if(g.id==='cho_thue')c.lease.start(templateId);else if(c.navigate('dossier'))ctrl.selectDocIn(g.id,templateId);}}>{TEMPLATE_BY_ID[templateId].label}</button>
              {optional && <input type="checkbox" className="accent-accent" aria-label={'Gồm '+TEMPLATE_BY_ID[templateId].label}
                checked={!ctrl.isExcludedIn(g.id,templateId)} onChange={()=>ctrl.toggleOptionalIn(g.id,templateId)}/>}
            </div>)}
          </div>}
        </div>)}
      </div>
    </DialogContent>
  </Dialog>;
}
