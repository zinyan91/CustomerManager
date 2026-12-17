import type { FormField, FormValues } from '../../../types/appraisal';

export interface FormProps {
  fields: FormField[];
  values: FormValues;
  focus: (id: string) => void;
  change: (id: string, value: string) => void;
}

interface GroupProps extends FormProps {
  section: number;
  title: string;
  columns: 1 | 2;
}

export function InputGroup({ section, title, columns, fields, values, change, focus }: GroupProps) {
  const inputs = fields.filter(field => field.section === section);
  if (!inputs.length) return null;
  return <fieldset className="min-w-0 border-l-2 border-accent/40 pl-3.5">
    {title && <legend className="mb-2 text-[11px] font-bold uppercase tracking-wider text-accent">{title}</legend>}
    <div className={columns === 2 ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid gap-3'}>
      {inputs.map(field => field.check ? (
        <label key={field.id} className="flex items-center gap-2 text-xs text-ink cursor-pointer">
          <input onFocus={() => focus(field.id)} type="checkbox" className="accent-accent shrink-0" checked={values[field.id] === 'X'}
            onChange={event => change(field.id, event.target.checked ? 'X' : '')} />
          {field.label}
        </label>
      ) : (
        <label key={field.id} className={columns === 2 && field.label.length > 55 ? 'sm:col-span-2' : ''}>
          <span className="block mb-1 text-[11px] font-semibold text-ink-muted">{field.label}</span>
          <input className="w-full rounded-xl p-2.5 border border-line/70 bg-surface/80 focus:border-accent text-xs"
            onFocus={() => focus(field.id)} autoComplete="off" value={values[field.id] ?? ''} onChange={event => change(field.id, event.target.value)} />
        </label>
      ))}
    </div>
  </fieldset>;
}
