import React from 'react';
import type { UiClasses } from '../../lib/uiClasses';
import { FileSignature } from 'lucide-react';
import type { TemplateType } from '../../types/documents';
import { TEMPLATE_LIST } from './templateList';

interface TemplateSelectorProps {
  styles?: UiClasses;
  selectedTemplate: TemplateType;
  setSelectedTemplate: (tpl: TemplateType) => void;
}

export const TemplateSelector: React.FC<TemplateSelectorProps> = ({
  selectedTemplate,
  setSelectedTemplate,
}) => {
  return (
    <div className="p-3.5 sm:p-4 border-b border-line/60 bg-surface/50 backdrop-blur-md space-y-2.5 font-app">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center space-x-2 text-accent font-bold text-xs">
          <div className="p-1.5 rounded-lg bg-accent-soft text-accent">
            <FileSignature size={15} />
          </div>
          <span className="uppercase tracking-wider text-[11px]">DANH MỤC BIỂU MẪU HỢP ĐỒNG & CHỨNG TỪ PHÁP LÝ</span>
        </div>
        <span className="text-[11px] text-ink-faint hidden sm:inline">
          Chọn mẫu biểu để tự động điền dữ liệu và kết xuất file Word / PDF
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {TEMPLATE_LIST.map((t) => {
          const isActive = selectedTemplate === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTemplate(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 border cursor-pointer ${
                isActive
                  ? 'bg-accent text-accent-ink border-accent shadow-md shadow-accent/20 ring-2 ring-accent/20'
                  : 'bg-surface hover:bg-surface-elevated text-ink-muted border-line/70 hover:border-accent hover:text-accent shadow-2xs'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-accent-ink' : 'text-accent'} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
