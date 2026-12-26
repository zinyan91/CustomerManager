import { ChevronsUpDown } from 'lucide-react';
import { allSections, labels, type Section } from '../../../lib/bm02';

const order: Section[] = [
  'loan', 'guarantee', 'payment', 'revolving', 'single', 'assets',
  'before', 'after', 'other', 'margin', 'adjustments',
];

type Props = {
  selected?: Section[];
  onChange: (sections: Section[]) => void;
};

export function Bm02SectionPicker({ selected = allSections, onChange }: Props) {
  const hasLoan = selected.includes('loan');
  const available = order.filter(key => !selected.includes(key) &&
    (hasLoan || (key !== 'margin' && key !== 'adjustments')));

  return (
    <div className="relative inline-flex max-w-full">
      <select aria-label="Chọn nội dung tờ trình" value="" disabled={!available.length}
        onChange={event => onChange([...selected, event.target.value as Section])}
        className="min-h-10 max-w-full cursor-pointer appearance-none rounded-lg border border-accent/50 bg-panel pl-3 pr-9 text-sm text-ink hover:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default">
        <option value="" disabled>{available.length ? 'Chọn nội dung tờ trình' : 'Đã thêm tất cả các mục'}</option>
        {available.map(key => <option key={key} value={key}>{labels[key]}</option>)}
      </select>
      <ChevronsUpDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
    </div>
  );
}
