import { STAFF_POSITIONS, type StaffGroup, type StaffPosition } from '../../lib/disbursementReport/officers';
import { roleForPosition, staffLevels, roles, staffRoles, type StaffRole } from '../../lib/staffDirectory';
import { Select } from '../ui/Field';

type Props = {
  group: StaffGroup;
  position: StaffPosition | '';
  onChange: (position: StaffPosition | '') => void;
  level: number | null;
  onLevel: (level: number | null) => void;
  editing?: boolean;
};

export function StaffPositionFields({ group, position, onChange, level, onLevel, editing }: Props) {
  const role = roleForPosition(position) || (group === 'transactions' ? 'GDV' : '');
  const choices = roles.filter(item => editing || (item === 'GDV') === (group === 'transactions'));
  const positions = role ? staffRoles[role] : choices.flatMap(item => [...staffRoles[item]]);
  const levels = staffLevels(role);
  return <>
    <label className={editing ? 'block space-y-1' : 'w-32 space-y-1'}>
      <span className="block text-xs text-ink-muted">Vai trò</span>
      <Select aria-label={editing ? 'Sửa vai trò' : 'Vai trò'} value={role}
        onChange={e => {
          const next = e.target.value as StaffRole;
          onChange(next === 'GDV' ? 'teller_cashier' : staffRoles[next][0]);
        }}>
        {!role && <option disabled value="">Chưa cập nhật</option>}
        {choices.map(item => <option key={item} value={item}>{item}</option>)}
      </Select>
    </label>
    {levels.length > 0 && <label className={editing ? 'block space-y-1' : 'w-40 space-y-1'}>
      <span className="block text-xs text-ink-muted">Cấp {role}</span>
      <Select aria-label={`${editing ? 'Sửa cấp' : 'Cấp'} ${role}`} value={level ?? ''}
        onChange={event => onLevel(event.target.value ? Number(event.target.value) : null)}>
        <option value="">Chưa có cấp</option>
        {levels.map(item => <option key={item} value={item}>{item}</option>)}
      </Select>
    </label>}
    <label className={editing ? 'block space-y-1' : 'w-72 space-y-1'}>
      <span className="block text-xs text-ink-muted">Chức danh</span>
      <Select aria-label={editing ? 'Sửa chức danh' : 'Chức danh'} value={position} required={role === 'GDV'}
        onChange={e => onChange(e.target.value as StaffPosition)}>
        {!position && <option value="">{role ? 'Chọn chức danh' : 'Chưa cập nhật'}</option>}
        {positions.map(id => <option key={id} value={id}>{STAFF_POSITIONS[id]}</option>)}
      </Select>
    </label>
  </>;
}
