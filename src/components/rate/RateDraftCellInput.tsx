import { useEffect, useState } from 'react';
import { DateInput } from '../DateInput';
import { draftInputText, parseDraftInput, type DraftField } from '../../lib/rateProgramDraft';

interface Props {
  field: DraftField;
  value: unknown;
  onChange: (value: unknown) => void;
  /** Nhãn đọc được cho trình đọc màn hình, ví dụ "Lãi suất (%/năm), dòng 2". */
  ariaLabel: string;
}

const base = 'w-full rounded-[var(--r-control)] border bg-surface px-2 py-1.5 text-xs text-ink focus-visible:outline-2 focus-visible:outline-accent';

/** Một ô nhập của bản nháp: giữ chữ đang gõ, đổi sang giá trị khi rời ô; gõ sai thì viền đỏ và không lưu. */
export function RateDraftCellInput({ field, value, onChange, ariaLabel }: Props) {
  const [text, setText] = useState(() => draftInputText(field.kind, value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(draftInputText(field.kind, value));
    setInvalid(false);
  }, [field.kind, value]);

  if (field.kind === 'date') {
    return <DateInput value={(value as string | null) ?? ''} onChange={iso => onChange(iso || null)} className={`${base} border-line`} ariaLabel={ariaLabel} />;
  }

  if (field.kind === 'choice') {
    return (
      <select aria-label={ariaLabel} value={(value as string | null) ?? ''} onChange={e => onChange(e.target.value || null)} className={`${base} border-line`}>
        <option value="">—</option>
        {field.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }

  const commit = () => {
    const parsed = parseDraftInput(field.kind, text);
    if (parsed === undefined) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (parsed !== value) onChange(parsed);
  };
  const numeric = field.kind === 'percent' || field.kind === 'int' || field.kind === 'money';
  const cls = `${base} ${invalid ? 'border-neg' : 'border-line'} ${numeric ? 'text-right tabular-nums' : ''}`;

  if (field.kind === 'longtext') {
    return <textarea aria-label={ariaLabel} rows={2} value={text} onChange={e => setText(e.target.value)} onBlur={commit} className={cls} />;
  }
  return (
    <input
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      inputMode={numeric ? 'decimal' : undefined}
      value={text}
      onChange={e => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') commit(); }}
      className={cls}
    />
  );
}
