import { Files, LayoutDashboard, CircleCheck } from 'lucide-react';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import type { Controller } from './DocsWorkspace';
import { FormPicker } from './FormPicker';

const item='text-left flex items-center gap-2.5 w-full rounded-lg px-3 py-2.5 hover:bg-surface cursor-pointer aria-pressed:text-accent aria-pressed:bg-accent-soft aria-pressed:font-semibold';
export function DocsSidebar({ctrl,c}:{ctrl:Controller;c:DocsState}) {
  const groups=[{id:'appraisal',label:'Thẩm định và phê duyệt',icon:Files,documents:[]},...ctrl.dossiers];
  return <aside className="lg:w-52 shrink-0 bg-panel border-line border-b lg:border-r lg:border-b-0">
    <nav aria-label="Hồ sơ" className="flex lg:flex-col sticky top-14 gap-1 p-3">
      <button disabled={!!c.completed.busy} className={item} aria-pressed={c.screen==='home'} onClick={()=>c.navigate('home')}><LayoutDashboard size={18}/>Tổng quan</button>
      <button disabled={!!c.completed.busy} className={item} aria-pressed={c.screen==='completed'} onClick={()=>c.navigate('completed')}><CircleCheck size={18}/>Đã hoàn thành</button>
    </nav>
    <FormPicker c={c} ctrl={ctrl} groups={groups}/>
  </aside>;
}
