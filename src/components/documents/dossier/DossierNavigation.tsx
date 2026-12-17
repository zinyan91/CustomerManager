import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import type { useDocumentDossierController } from '../../../hooks/useDocumentDossierController';
import { TEMPLATE_BY_ID } from '../registry/templates';
import { Button } from '../../ui/Button';
import { WorkspaceTabs } from '../../ui/WorkspaceTabs';

export function DossierNavigation({ ctrl, appraisal, onAppraisal }: { appraisal?: boolean; onAppraisal?: (open: boolean) => void; ctrl: ReturnType<typeof useDocumentDossierController> }) {
  const included = ctrl.visibleDocs.filter(doc => !ctrl.isExcluded(doc.templateId));
  const index = included.findIndex(doc => doc.templateId === ctrl.state.activeDocId);
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = selected.current;
    const ribbon = button?.parentElement?.parentElement;
    if (button && ribbon) {
      const item = button.getBoundingClientRect();
      const bar = ribbon.getBoundingClientRect();
      if (item.left < bar.left || item.right > bar.right) {
        ribbon.scrollLeft += item.left - bar.left - (bar.width - item.width) / 2;
      }
    }
  }, [ctrl.state.activeDocId, ctrl.activeDossier.id]);

  return (
    <div className="border-b border-line bg-panel">
      <WorkspaceTabs tabs={onAppraisal ? [...ctrl.dossiers, { id: 'appraisal', label: 'Thẩm định và phê duyệt' }] : ctrl.dossiers}
        active={appraisal ? 'appraisal' : ctrl.activeDossier.id} onSelect={id => {
          onAppraisal?.(id === 'appraisal');
          if (id !== 'appraisal') ctrl.selectDossier(id);
        }}
        label="Bộ hồ sơ" idPrefix="dossier" />
      <div className={appraisal ? "hidden" : "flex items-center gap-1 px-2 py-2"}>
        <Button variant="secondary" disabled={index <= 0} aria-label="Biểu mẫu trước"
          onClick={() => ctrl.selectDoc(included[index - 1].templateId)}><ChevronLeft size={16} /></Button>
        <div role="group" aria-label="Biểu mẫu" className="flex flex-1 min-w-0 overflow-x-auto divide-x divide-line">
          {ctrl.visibleDocs.map(({ templateId, optional }) => {
            const active = ctrl.state.activeDocId === templateId;
            const label = TEMPLATE_BY_ID[templateId].label;
            const excluded = ctrl.isExcluded(templateId);
            return (
              <div key={templateId} className="flex items-center px-1.5 shrink-0">
                <button type="button" ref={active ? selected : null} disabled={excluded}
                  aria-pressed={active} onClick={() => ctrl.selectDoc(templateId)}
                  className="flex flex-col items-center justify-center gap-1 min-h-14 px-3 rounded-lg text-xs font-semibold text-ink-muted hover:bg-surface aria-pressed:bg-accent-soft aria-pressed:text-accent disabled:line-through disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed">
                  <FileText size={18} aria-hidden />
                  {label}
                </button>
                {optional && <label className="flex p-2 cursor-pointer">
                  <input type="checkbox" aria-label={`Gồm ${label} (${ctrl.activeDossier.label})`}
                    checked={!excluded} onChange={() => ctrl.toggleOptional(templateId)} className="size-4 accent-accent" />
                </label>}
              </div>
            );
          })}
        </div>
        <Button variant="secondary" disabled={index >= included.length - 1} aria-label="Biểu mẫu tiếp theo"
          onClick={() => ctrl.selectDoc(included[index + 1].templateId)}><ChevronRight size={16} /></Button>
      </div>
    </div>
  );
}
