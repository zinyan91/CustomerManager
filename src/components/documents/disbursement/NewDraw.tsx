import { useState } from 'react';
import { ArrowRight, FileText, ShoppingCart } from 'lucide-react';
import { Button } from '../../ui/Button';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { bases } from '../../../lib/disbursement/draft';

export function NewDraw({ c }: { c: DocsState }) {
  const [types, setTypes] = useState([bases[0]]);
  const [commitment, setCommitment] = useState(false);
  return (
    <section className="mx-auto my-6 max-w-xl rounded-xl border border-line bg-panel p-6 space-y-5">
      <h1 className="text-lg font-bold">Tạo hồ sơ giải ngân</h1>
      {bases.map((id, i) => {
        const Icon = i === 0 ? ShoppingCart : FileText;
        return (
          <label
            key={id}
            className="flex items-center gap-3 rounded-xl border border-line p-4 cursor-pointer has-checked:border-accent has-checked:bg-accent-soft"
          >
            <Icon className="text-accent" size={20} />
            <span className="flex-1 font-semibold">{i ? 'Bảng kê bán hàng' : 'Hợp đồng mua bán hàng hóa'}</span>
            <input
              className="size-4 accent-accent"
              type="checkbox"
              checked={types.includes(id)}
              onChange={(e) => setTypes(e.target.checked ? [...types, id] : types.filter((t) => t !== id))}
            />
          </label>
        );
      })}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="accent-accent size-4"
          checked={commitment}
          onChange={(e) => setCommitment(e.target.checked)}
        />
        Kèm giấy cam kết
      </label>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => c.navigate('home')}>
          Hủy
        </Button>
        <Button
          disabled={!types.length}
          rightIcon={<ArrowRight size={16} />}
          onClick={() => c.gn.start(types, commitment)}
        >
          Tạo hồ sơ
        </Button>
      </div>
    </section>
  );
}
