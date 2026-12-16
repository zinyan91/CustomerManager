import { Activity, lazy, Suspense, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useUserScope } from '../context/UserScopeContext';
import { useApplicationTabs } from '../hooks/useApplicationTabs';
import { applications, type AppId } from '../lib/applications';
import { Header } from './Header';
import { LoginView } from './LoginView';
import { ModulesReady } from './ModuleGate';
import { WorkspaceTabs } from './ui/WorkspaceTabs';
import { applicationViews } from './applicationViews';

const app = import.meta.env.MODE as AppId;
const title = applications[app].title;
const Settings = lazy(() => import('./views/SettingsView').then(m => ({ default: m.SettingsView })));

function ApplicationContent() {
  const { pages, active, settings, opened, select, goHome } = useApplicationTabs(app);
  const multiple = applications[app].pages.length > 1;
  return (
    <Suspense fallback={<p role="status">Đang tải…</p>}>
      {settings && <div className="p-4">
        <button className="text-sm text-accent cursor-pointer mb-4" onClick={goHome}>← {title}</button>
        <Settings />
      </div>}
      {!settings && multiple && pages.length > 0 && (
        <WorkspaceTabs tabs={pages} active={active ?? ''} label={title} idPrefix="app"
          onSelect={id => { if (id) select(id); }} />
      )}
      {!settings && !active && <p role="alert" className="p-6">Tài khoản chưa được cấp quyền sử dụng chức năng này.</p>}
      {opened.map(({ id }) => {
        const View = applicationViews[id];
        if (!View) throw Error('Thiếu màn hình ' + id);
        return (
          <Activity key={id} mode={id === active ? 'visible' : 'hidden'}>
            <section role={multiple ? 'tabpanel' : undefined} id={`app-panel-${id}`}
              aria-labelledby={multiple ? `app-tab-${id}` : undefined}
              className={id === 'dispatches' || id === 'storage' ? 'office-files' : 'workspace-continuous'}>
              <View />
            </section>
          </Activity>
        );
      })}
    </Suspense>
  );
}

export function StandaloneApp() {
  useEffect(() => { document.title = title + ' · FelixHome'; }, []);
  const { session, loading } = useAuth();
  const { scopeKey, ready, error } = useUserScope();
  if (loading) return <p role="status">Đang tải…</p>;
  if (!session) return <LoginView appName={title} />;

  return (
    <div className="min-h-screen bg-panel text-ink font-app pt-[56px]">
      <Header appName={title} showUserScope={app === 'office'} />
      <main key={scopeKey}>
        <ModulesReady>
          {ready ? <ApplicationContent /> : <p role="status">{error ?? 'Đang tải…'}</p>}
        </ModulesReady>
      </main>
    </div>
  );
}
