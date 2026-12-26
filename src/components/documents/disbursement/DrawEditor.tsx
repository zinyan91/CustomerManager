import { lazy, Suspense } from 'react';
import { ArrowLeft, Copy, Save, Printer, Eye, FileText, FileDown, Sparkles, Pencil } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ProposalTabs } from '../workspace/ProposalTabs';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { sections } from '../../../lib/disbursement/draft';
import { useDrawOutput } from '../../../hooks/useDrawOutput';
import { Goods } from './Goods';
import { Payment } from './Payment';
import { Parties } from './Parties';
import { drawTitle, drawParty, attachments } from '../../../lib/disbursement/forms';

const Assistant = lazy(() => import('../../ai/AiChatDialog').then((m) => ({ default: m.AiChatDialog })));
const tabs = sections.map((title, i) => ({ title, id: [1, 8, 7][i] }));

export function DrawEditor({ c }: { c: DocsState }) {
  const { gn } = c;
  const row = gn.draft!;
  const data = row.payload;
  const { part, selected } = data;
  const party = drawParty(data);
  const title = drawTitle(data);
  const commitment = selected[0] === 'cam_ket';
  const out = useDrawOutput(data, gn.view, async () => (await import('../registry/templates')).TEMPLATE_BY_ID);
  const busy = out.busy || gn.busy;
  const select = (part: number) => {
    gn.patch({}, { part });
    window.scrollTo(0, 0);
  };
  const form = { data, patch: gn.patch };
  return (
    <div className="proposal-editor">
      <header className="proposal-heading">
        <Button
          variant="outline"
          leftIcon={<ArrowLeft size={18} />}
          aria-label="Về Tổng quan"
          onClick={() => c.navigate('home')}
        />
        <div className="flex-1 min-w-0">
          <h1>{title}</h1>
          <div className="font-semibold mt-1">
            {[party.name || 'Khách hàng mới', party.cif].filter(Boolean).join(' · ')}
          </div>
        </div>
        <span role="status">
          {gn.busy
            ? 'Đang lưu…'
            : c.dirty
              ? 'Chưa lưu'
              : 'Đã lưu ' + new Date(row.updated_at).toLocaleString('vi-VN')}
        </span>
      </header>
      <div className="proposal-actions sticky top-14 z-10 bg-panel">
        {out.url || gn.view ? (
          <Button
            leftIcon={<Pencil size={16} />}
            disabled={busy}
            onClick={() => {
              out.close();
              gn.setView(false);
            }}
          >
            {gn.view ? 'Sửa' : 'Nhập liệu'}
          </Button>
        ) : (
          <Button
            leftIcon={<Eye size={16} />}
            variant="outline"
            className="proposal-preview"
            disabled={busy}
            onClick={() => out.run('preview')}
          >
            Xem PDF
          </Button>
        )}
        {!!row.revision && <Button variant="ghost" disabled={busy} leftIcon={<Copy size={16} />} onClick={() => gn.copy(row)}>Nhân bản</Button>}
        <Button variant="ghost" leftIcon={<Sparkles size={16} />} onClick={() => c.setAi(!c.ai)}>
          Trợ lý AI
        </Button>
        {!gn.view && (
          <Button leftIcon={<Save size={16} />} disabled={busy || !c.dirty} onClick={gn.save}>
            Lưu
          </Button>
        )}
        <Button variant="ghost" leftIcon={<Printer size={16} />} disabled={busy} onClick={() => out.run('print')}>
          In
        </Button>
        <Button variant="ghost" leftIcon={<FileText size={16} />} disabled={busy} onClick={() => out.run('word')}>
          Xuất Word
        </Button>
        <Button variant="ghost" leftIcon={<FileDown size={16} />} disabled={busy} onClick={() => out.run('pdf')}>
          Xuất PDF
        </Button>
        {selected.includes('bang_ke') && <Button variant="ghost" disabled={busy} onClick={()=>out.run('excel',['bang_ke'])}>Xuất Excel</Button>}
      </div>
      {(gn.error || out.error) && (
        <p role="alert" className="p-4 text-neg">
          {gn.error || out.error}
        </p>
      )}
      {out.busy && (
        <p className="p-3" role="status">
          Đang tạo chứng từ…
        </p>
      )}
      {out.url ? (
        <iframe
          title={title+" PDF"}
          ref={out.frame}
          src={out.url}
          onLoad={out.loaded}
          className="w-full h-[calc(100dvh-205px)]"
        />
      ) : (
        !gn.view && (
          <>
            {!commitment && <ProposalTabs index={part} select={select} tabs={tabs} />}
            <section className="proposal-body" id="proposal-part" role={commitment ? undefined : 'tabpanel'} aria-labelledby={commitment ? undefined : 'part-' + part}>
              <fieldset
                disabled={busy}
                className="proposal-sheet min-w-0 bg-panel space-y-5 [&_label]:font-medium [&_label]:text-sm"
              >
                {part === 0 && attachments(selected[0]).map(option => (
                  <label key={option.id} className="flex items-center gap-2">
                    <input type="checkbox" className="size-4 accent-accent" checked={selected.includes(option.id)}
                      onChange={e=>gn.patch({}, {selected:e.target.checked ? [...selected,option.id] : selected.filter(id=>id!==option.id)})}/>
                    {option.label}
                  </label>
                ))}
                {part === 0 && <Parties {...form} customers={c.legacy.customers} />}
                {part === 1 && <Goods {...form} />}
                {part === 2 && <Payment {...form} />}

              </fieldset>
              {!commitment && <div className="flex justify-between mt-4">
                <Button variant="ghost" disabled={!part || busy} onClick={() => select(part - 1)}>
                  Phần trước
                </Button>
                {part < tabs.length - 1 && (
                  <Button disabled={busy} onClick={() => select(part + 1)}>
                    Phần tiếp theo
                  </Button>
                )}
              </div>}
            </section>
          </>
        )
      )}
      {c.ai && (
        <Suspense fallback={null}>
          <Assistant isOpen mode="drawer" onClose={() => c.setAi(false)} />
        </Suspense>
      )}
    </div>
  );
}
