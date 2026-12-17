import { Button } from '../../ui/Button';
import { TEMPLATE_BY_ID } from '../registry/templates';
import { bases, documentsFor } from '../../../lib/disbursement/draft';
import type { Output } from '../../../lib/disbursement/output';
import type { Form } from './controls';

export function DrawDocuments({ data, patch, run }: Form & { run: (action: Output, ids: string[]) => void }) {
  const all = documentsFor(bases, true);
  return (
    <div className="divide-y divide-line">
      {all.map((id) => (
        <div key={id} className="flex items-center flex-wrap gap-2 py-3">
          <label className="flex gap-3 items-center flex-1 min-w-52 font-medium">
            <input
              className="size-4 accent-accent"
              type="checkbox"
              checked={data.selected.includes(id)}
              onChange={(e) =>
                patch(
                  {},
                  { selected: e.target.checked ? [...data.selected, id] : data.selected.filter((x) => x !== id) },
                )
              }
            />
            {TEMPLATE_BY_ID[id].label}
          </label>
          <div className="flex flex-wrap">
            {id === 'bang_ke' && (
              <Button variant="ghost" onClick={() => run('excel', [id])}>
                Excel
              </Button>
            )}
            <Button variant="ghost" onClick={() => run('preview', [id])}>
              Xem PDF
            </Button>
            <Button variant="ghost" onClick={() => run('word', [id])}>
              Word
            </Button>
            <Button variant="ghost" onClick={() => run('print', [id])}>
              In
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
