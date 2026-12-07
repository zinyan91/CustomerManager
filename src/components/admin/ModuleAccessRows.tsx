import { ChevronRight } from 'lucide-react';
import { headRow, td, th } from './tableStyles';
import { canOpenPath, MODULE_DB_ENFORCED, MODULE_IDS, MODULE_LABELS, type ModuleFeature, type ModuleId } from '../../lib/modules';

interface Props {
  features: Record<ModuleId, ModuleFeature[]>;
  allowed: readonly ModuleId[];
  disabledFeatures: readonly string[];
  expanded: ModuleId | null;
  editable: boolean;
  onExpand: (id: ModuleId | null) => void;
  onModuleChange: (id: ModuleId) => void;
  onFeatureChange: (id: string) => void;
}

export function ModuleAccessRows({ features, allowed, disabledFeatures, expanded, editable, onExpand, onModuleChange, onFeatureChange }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className={headRow}>
            <th className={`${th} w-px`}>Dùng</th>
            <th className={th}>Module</th>
            <th className={th}>Chức năng</th>
            <th className={`${th} text-center border-r-0`}>Chặn module ở CSDL</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {MODULE_IDS.map(id => {
            const entries = features[id];
            const enabled = entries.filter(feature => canOpenPath(allowed, feature.path, disabledFeatures)).length;
            return (
              <tr key={id}>
                <td className={`${td} align-top text-center`}>
                  <input type="checkbox" checked={allowed.includes(id)} disabled={!editable}
                    onChange={() => onModuleChange(id)} aria-label={MODULE_LABELS[id]}
                    className="w-4 h-4 cursor-pointer disabled:cursor-not-allowed" />
                </td>
                <th scope="row" className={`${td} align-top text-left font-semibold text-ink`}>{MODULE_LABELS[id]}</th>
                <td className={`${td} align-top text-ink`}>
                  <button type="button" className="inline-flex items-center gap-1.5 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-accent"
                    aria-label={`Chức năng trong ${MODULE_LABELS[id]}`} aria-expanded={expanded === id}
                    onClick={() => onExpand(expanded === id ? null : id)}>
                    <ChevronRight size={14} className={expanded === id ? 'rotate-90' : ''} aria-hidden="true" />
                    <span className="tabular-nums">{enabled} / {entries.length}</span> chức năng đang mở
                  </button>
                  {expanded === id && <div className="mt-2 grid gap-1 sm:grid-cols-2">
                    {entries.map(feature => (
                      <label key={feature.id} className="flex items-center gap-2 px-1.5 py-1.5 rounded hover:bg-panel-muted">
                        <input type="checkbox" aria-label={`Mở ${feature.label}`} checked={canOpenPath(allowed, feature.path, disabledFeatures)}
                          disabled={!editable || !canOpenPath(allowed, feature.path)}
                          onChange={() => onFeatureChange(feature.id)}
                          className="w-4 h-4 shrink-0 cursor-pointer disabled:cursor-not-allowed" />
                        <span>{feature.label}</span>
                      </label>
                    ))}
                  </div>}
                </td>
                <td className={`${td} align-top text-center border-r-0`}>{MODULE_DB_ENFORCED[id] ? 'Có' : 'Không'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
