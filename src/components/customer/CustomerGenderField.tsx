import type { IdentityDraft } from '../../lib/customerIdentity';

interface Props {
  spouse: boolean;
  identity: IdentityDraft;
  update: (patch: Partial<IdentityDraft>) => void;
  field: string;
}

export function CustomerGenderField({ spouse, identity, update, field }: Props) {
  const key = spouse ? 'spouseGender' : 'gender';
  return (
    <label className="grid gap-1 font-semibold">Giới tính
      <select className={field} value={identity[key] ?? ''} onChange={event => {
        const value = event.target.value;
        update({ [key]: value === 'male' || value === 'female' ? value : null });
      }}>
        <option value="">Chưa chọn</option>
        <option value="male">Nam</option>
        <option value="female">Nữ</option>
      </select>
    </label>
  );
}
