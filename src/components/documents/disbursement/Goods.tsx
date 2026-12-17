import { useState } from 'react';
import { Plus, Trash2, Package } from 'lucide-react';
import { InventoryItemPickerModal } from '../../inventory/InventoryItemPickerModal';
import { Button } from '../../ui/Button';
import { table } from '../appraisal/BM11Tables';
import { formatMoneyInput, parseMoneyInput, formatMoneyWith } from '../../../lib/utils';
import type { LineItem } from '../registry/types';
import { cell, type Form } from './controls';

export function Goods({ data, patch }: Form) {
  const [picking, setPicking] = useState(false);
  const { items, totalAmount } = data.common;
  const edit = (id: string, p: Partial<LineItem>) =>
    patch({ items: items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold mr-auto">Danh mục hàng hóa</h2>
        <Button variant="outline" leftIcon={<Package size={16} />} onClick={() => setPicking(true)}>
          Chọn từ hàng tồn kho
        </Button>
        <Button
          leftIcon={<Plus size={16} />}
          onClick={() =>
            patch({ items: [...items, { id: crypto.randomUUID(), name: '', unit: '', quantity: 1, price: 0 }] })
          }
        >
          Thêm mặt hàng
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className={table + ' min-w-[760px]'}>
          <thead>
            <tr>
              {['STT', 'Tên hàng hóa', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền', ''].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={it.id}>
                <td className="text-center">{i + 1}</td>
                <td className="w-1/3">
                  <input
                    aria-label={'Tên hàng hóa ' + (i + 1)}
                    className={cell}
                    value={it.name}
                    onChange={(e) => edit(it.id, { name: e.target.value })}
                  />
                </td>
                <td className="w-24">
                  <input
                    aria-label={'ĐVT ' + (i + 1)}
                    className={cell}
                    value={it.unit}
                    onChange={(e) => edit(it.id, { unit: e.target.value })}
                  />
                </td>
                <td className="w-32">
                  <input
                    aria-label={'Số lượng ' + (i + 1)}
                    className={cell + ' text-right'}
                    type="number"
                    min="0"
                    step="any"
                    value={it.quantity || ''}
                    onChange={(e) => edit(it.id, { quantity: Math.max(0, Number(e.target.value)) })}
                  />
                </td>
                <td>
                  <input
                    aria-label={'Đơn giá ' + (i + 1)}
                    inputMode="numeric"
                    className={cell + ' text-right tabular-nums'}
                    value={it.price ? formatMoneyInput(String(it.price)) : ''}
                    onChange={(e) => edit(it.id, { price: parseMoneyInput(formatMoneyInput(e.target.value)) })}
                  />
                </td>
                <td className="px-3 text-right tabular-nums font-semibold">
                  {formatMoneyWith(it.quantity * it.price)}
                </td>
                <td>
                  <Button
                    variant="ghost"
                    aria-label={'Xóa mặt hàng ' + (i + 1)}
                    onClick={() => patch({ items: items.filter((x) => x.id !== it.id) })}
                  >
                    <Trash2 size={16} />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-accent-soft text-accent font-semibold">
              <td className="p-3" colSpan={5}>
                TỔNG CỘNG
              </td>
              <td className="text-right px-3">{totalAmount || '0'}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {picking && (
        <InventoryItemPickerModal
          isOpen
          onClose={() => setPicking(false)}
          defaultQtyType="import"
          onSelectItems={(list) => {
            patch({
              items: [
                ...items.filter((i) => i.name.trim() || i.price),
                ...list.map((x) => ({
                  id: crypto.randomUUID(),
                  name: x.name,
                  quantity: x.qty,
                  price: x.unitPrice,
                  unit: x.unit,
                })),
              ],
            });
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
