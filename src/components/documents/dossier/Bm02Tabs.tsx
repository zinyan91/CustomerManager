import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../ui/Tabs';
import { allSections, labels, type Bm02Options } from '../../../lib/bm02';
import { Bm02SectionPicker } from './Bm02SectionPicker';
import { Bm02Section } from './Bm02Sections';

type Props = {
  s: Bm02Options;
  patch: (change: Partial<Bm02Options>) => void;
  customer: ReactNode;
  branch: ReactNode;
  proposal: ReactNode;
  review: ReactNode;
};

export function Bm02Tabs({ s, patch, customer, branch, proposal, review }: Props) {
  const selected = s.sections ?? allSections;
  const visible = selected.filter(id => selected.includes('loan') || (id !== 'margin' && id !== 'adjustments'));
  const [current, setCurrent] = useState('customer');
  const list = useRef<HTMLDivElement>(null);
  const tabs = [
    { id: 'customer', title: 'Khách hàng', content: customer },
    { id: 'branch', title: 'Đơn vị và ngày trình', content: branch },
    { id: 'proposal', title: 'Đề xuất giải ngân', content: proposal },
    ...visible.map(id => ({
      id, title: labels[id], content: <Bm02Section id={id} s={s} patch={patch}/>,
    })),
    { id: 'review', title: 'Đánh giá hồ sơ', content: review },
  ];
  const active = tabs.some(tab => tab.id === current) ? current : 'customer';
  useEffect(() => {
    const bar = list.current;
    const tab = bar?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!bar || !tab) return;
    const left = tab.getBoundingClientRect().left - bar.getBoundingClientRect().left;
    if (left < 0 || left + tab.offsetWidth > bar.clientWidth) {
      bar.scrollLeft += left - (bar.clientWidth - tab.offsetWidth) / 2;
    }
  }, [active]);

  return (
    <Tabs value={active} onValueChange={setCurrent} className="min-w-0 space-y-4">
      <Bm02SectionPicker selected={selected} onChange={sections => {
        patch({ sections });
        setCurrent(sections[sections.length - 1]);
      }}/>
      <TabsList ref={list} aria-label="Nội dung tờ trình" className="w-full overflow-x-auto">
        {tabs.map(({id,title}) => (
          <TabsTrigger className="min-h-10 grow shrink-0 text-sm" key={id} value={id}>{title}</TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(({id,title,content}, index) => (
        <TabsContent key={id} value={id} className="min-w-0 space-y-3">
          {visible.some(key => key === id) && (
            <button type="button" className="ml-auto flex items-center gap-1 text-sm text-ink-muted hover:text-neg"
              aria-label={`Bỏ mục ${title}`} onClick={() => {
                const sections = selected.filter(key => key !== id);
                patch({ sections });
                const previous = tabs.slice(0,index).reverse().find(tab =>
                  id !== 'loan' || (tab.id !== 'margin' && tab.id !== 'adjustments'));
                setCurrent(previous?.id ?? 'customer');
              }}>
              <X size={16} aria-hidden="true"/> Bỏ mục
            </button>
          )}
          {content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
