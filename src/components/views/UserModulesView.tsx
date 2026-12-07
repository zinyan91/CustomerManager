import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { AlertCircle, ArrowLeft, Check, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../context/LanguageContext';
import { useAdminUsers } from '../../hooks/useAdminUsers';
import { useUserModules } from '../../hooks/useUserModules';
import { canEditModules, effectiveModules } from '../../lib/adminOverview';
import {
  MODULE_PRESETS, moduleFeatures, normalizeModules, sameModules, sameDisabledFeatures, toggleModule, type ModuleId,
} from '../../lib/modules';
import { roleLabel } from '../../lib/permissions';
import { displayName } from '../../lib/userAdmin';
import { panel, primaryBtn, secondaryBtn } from '../admin/tableStyles';
import { AdminPageHeader } from '../admin/AdminPageHeader';
import { ModuleAccessRows } from '../admin/ModuleAccessRows';

/** Chọn module cho một tài khoản. Lưu xong có hiệu lực ngay ở CSDL (RLS), không cần người đó đăng nhập lại. */
export function UserModulesView() {
  const { userId } = useParams();
  const { user: me, role } = useAuth();
  const { t } = useLang();
  const { users, loading: usersLoading, error: usersError } = useAdminUsers(true);
  const { byUser, access, loading: modulesLoading, error: modulesError, save } = useUserModules(true, me?.id ?? null);

  const [draft, setDraft] = useState<ModuleId[] | null>(null);
  const [featureDraft, setFeatureDraft] = useState<string[] | null>(null);
  const [expanded, setExpanded] = useState<ModuleId | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const features = useMemo(() => moduleFeatures(t), [t]);
  const target = users.find((u) => u.id === userId) ?? null;
  const stored = target ? effectiveModules(target, byUser[target.id]) : [];
  const current = draft ?? stored;
  const savedFeatures = target ? access?.[target.id]?.disabledFeatures ?? [] : [];
  const disabledFeatures = featureDraft ?? savedFeatures;
  const featuresChanged = !sameDisabledFeatures(disabledFeatures, savedFeatures);
  const dirty = !sameModules(current, stored) || featuresChanged;
  const editable = target ? canEditModules(role, target.role) : false;
  const loadError = usersError ?? modulesError;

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

  const back = (
    <Link to="/admin/users" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:underline">
      <ArrowLeft className="w-4 h-4" />
      <span>Người dùng</span>
    </Link>
  );

  if (loadError) {
    return (
      <div className="space-y-3">
        {back}
        <div role="alert" className="flex items-start gap-2 text-sm text-neg">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </div>
      </div>
    );
  }

  if (usersLoading || modulesLoading) {
    return (
      <div className="flex justify-center py-16" role="status" aria-label="Đang tải">
        <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
      </div>
    );
  }

  if (!target) {
    return (
      <div className="space-y-3">
        {back}
        <p role="alert" className="text-sm text-ink">Không tìm thấy tài khoản này.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {back}
      <AdminPageHeader title={displayName(target)}>
          {editable && (
            <div className="flex flex-wrap items-center gap-2">
              {MODULE_PRESETS.map((p) => (
                <button key={p.id} type="button" disabled={saving} onClick={() => {
                  edit(normalizeModules(p.modules));
                  changeFeatures([]);
                }} className={secondaryBtn}>
                  {p.label}
                </button>
              ))}
              <button type="button" disabled={!dirty || saving} onClick={() => void submit()} className={`${primaryBtn} flex items-center gap-2`}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Lưu thay đổi</span>
              </button>
            </div>
          )}
      </AdminPageHeader>
      <div className="text-sm text-ink-muted">
        {target.email ?? 'Không có email'} · {roleLabel(target.role)}
      </div>
      <div className={panel}>

        {notice && (
          <div role="status" className="px-4 py-2.5 flex items-center gap-2 text-sm text-pos">
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {saveError && (
          <div role="alert" className="px-4 py-2.5 flex items-start gap-2 text-sm text-neg">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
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
    </div>
  );
}
