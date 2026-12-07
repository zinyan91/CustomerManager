import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useLang } from '../../context/LanguageContext';
import { useAdminUsers } from '../../hooks/useAdminUsers';
import { useUserModules } from '../../hooks/useUserModules';
import { canEditModules, effectiveModules } from '../../lib/adminOverview';
import {
  MODULE_PRESETS, moduleFeatures, normalizeModules, sameModules, sameDisabledFeatures, toggleModule, type ModuleId,
} from '../../lib/modules';
import { roleLabel } from '../../lib/permissions';
import { displayName, type AdminUser } from '../../lib/userAdmin';
import { panel, primaryBtn, secondaryBtn } from '../admin/tableStyles';
import { AdminPageHeader } from '../admin/AdminPageHeader';
import { ModuleAccessRows } from '../admin/ModuleAccessRows';
import { Select } from '../ui/Field';

export function UserModulesView() {
  const [params, setParams] = useSearchParams();
  const { user: me, role } = useAuth();
  const { users, loading: usersLoading, error: usersError } = useAdminUsers(true);
  const config = useUserModules(true, me?.id ?? null);
  const requestedId = params.get('userId');
  const target = requestedId === null
    ? users.find(user => canEditModules(role, user.role)) ?? users[0]
    : users.find(user => user.id === requestedId);

  return (
    <div className="min-w-0 space-y-4">
      <AdminPageHeader title="Cài đặt chức năng" />
      {usersError ? <p role="alert" className="text-sm text-neg">{usersError}</p>
        : usersLoading ? <LoadingModules />
        : users.length === 0 ? <p className="text-sm text-ink-muted">Chưa có tài khoản nào.</p>
        : <UserModulesEditor key={target?.id ?? ''} users={users} target={target}
            editable={!!target && canEditModules(role, target.role)} config={config}
            onSelect={id => setParams({ userId: id }, { replace: true })} />}
    </div>
  );
}

function LoadingModules() {
  return (
    <div className="flex justify-center py-16" role="status" aria-label="Đang tải">
      <Loader2 className="h-6 w-6 animate-spin text-accent" />
    </div>
  );
}

interface EditorProps {
  users: AdminUser[];
  target: AdminUser | undefined;
  editable: boolean;
  config: ReturnType<typeof useUserModules>;
  onSelect: (id: string) => void;
}

function UserModulesEditor({ users, target, editable, config, onSelect }: EditorProps) {
  const { t } = useLang();
  const confirm = useConfirm();
  const { byUser, access, loading, error, save } = config;
  const [draft, setDraft] = useState<ModuleId[] | null>(null);
  const [featureDraft, setFeatureDraft] = useState<string[] | null>(null);
  const [expanded, setExpanded] = useState<ModuleId | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const features = useMemo(() => moduleFeatures(t), [t]);
  const stored = target ? effectiveModules(target, byUser[target.id]) : [];
  const current = draft ?? stored;
  const savedFeatures = target && editable ? access?.[target.id]?.disabledFeatures ?? [] : [];
  const disabledFeatures = featureDraft ?? savedFeatures;
  const featuresChanged = !sameDisabledFeatures(disabledFeatures, savedFeatures);
  const dirty = !sameModules(current, stored) || featuresChanged;

  const selectUser = async (id: string) => {
    if (dirty && !(await confirm({
      title: 'Đổi tài khoản',
      message: 'Quyền chức năng đang sửa chưa được lưu.',
      confirmText: 'Bỏ thay đổi',
      cancelText: 'Ở lại',
      tone: 'danger',
    }))) return;
    onSelect(id);
  };

  const edit = (next: ModuleId[]) => {
    setNotice(null);
    setSaveError(null);
    setDraft(next);
  };

  const changeFeatures = (next: string[]) => {
    setNotice(null);
    setSaveError(null);
    setFeatureDraft(next);
  };

  const submit = async () => {
    if (!target || !dirty || !editable) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (featuresChanged) await save(target.id, current, disabledFeatures);
      else await save(target.id, current);
      setDraft(null);
      setFeatureDraft(null);
      setNotice(`Đã lưu quyền của ${displayName(target)}.`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Không lưu được module.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="grid w-full gap-1 text-sm font-medium sm:w-80">
          <span>Tài khoản</span>
          <Select aria-label="Tài khoản" value={target?.id ?? ''} disabled={saving} onChange={e => void selectUser(e.target.value)}>
            {!target && <option value="" disabled>Chọn tài khoản</option>}
            {users.map(user => (
              <option key={user.id} value={user.id}>
                {displayName(user)}{user.username ? ` (${user.username})` : ''}
              </option>
            ))}
          </Select>
        </label>
        {target && editable && !error && (
          <div className="flex flex-wrap items-center gap-2">
            {MODULE_PRESETS.map(preset => (
              <button key={preset.id} type="button" disabled={saving || loading} onClick={() => {
                edit(normalizeModules(preset.modules));
                changeFeatures([]);
              }} className={secondaryBtn}>
                {preset.label}
              </button>
            ))}
            <button type="button" disabled={!dirty || saving || loading} onClick={() => void submit()} className={`${primaryBtn} flex items-center gap-2`}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Lưu thay đổi</span>
            </button>
          </div>
        )}
      </div>
      {error ? <p role="alert" className="text-sm text-neg">{error}</p>
        : loading ? <LoadingModules />
        : !target ? <p role="alert" className="text-sm text-neg">Không tìm thấy tài khoản này.</p>
        : (
          <div className={panel}>
            {notice && (
              <div role="status" className="flex items-center gap-2 px-4 py-2.5 text-sm text-pos">
                <Check className="h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}
            {saveError && (
              <div role="alert" className="flex items-start gap-2 px-4 py-2.5 text-sm text-neg">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}
            {!editable && (
              <div className="px-4 py-2.5 text-sm text-ink">{roleLabel(target.role)} luôn dùng được mọi module.</div>
            )}
            <ModuleAccessRows features={features} allowed={current} disabledFeatures={disabledFeatures} editable={editable && !saving}
              expanded={expanded} onExpand={setExpanded}
              onModuleChange={id => edit(toggleModule(current, id))}
              onFeatureChange={id => changeFeatures(disabledFeatures.includes(id)
                ? disabledFeatures.filter(feature => feature !== id) : [...disabledFeatures, id])} />
          </div>
        )}
    </div>
  );
}
