import { lazy, Suspense, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSidebarCollapse } from '../context/SidebarCollapseContext';
import { LoginView } from './LoginView';
import { ModuleGate } from './ModuleGate';
import { ROUTE_OF } from '../lib/routes';

const blog = import.meta.env.MODE === 'blog';
const standaloneTitle = blog ? 'Blog' : 'Hồ sơ chứng từ';
const View = blog
  ? lazy(() => import('./views/BlogView').then(m => ({ default: m.BlogView })))
  : lazy(() => import('./views/DocumentTemplateView').then(m => ({ default: m.DocumentTemplateView })));

export function StandaloneApp() {
  useEffect(() => { document.title = standaloneTitle + ' · FelixHome'; }, []);
  const { session, loading, signOut } = useAuth();
  const { isSecondaryCollapsed } = useSidebarCollapse();
  if (loading) return <p role="status">Đang tải…</p>;
  if (!session) return <LoginView appName={standaloneTitle} />;

  return (
    <div className="min-h-screen bg-panel text-ink font-app [--app-nav-w:0px]">
      <header className="sticky top-0 z-40 flex h-14 items-center gap-4 border-b border-line bg-panel px-4 text-sm">
        <a className="text-accent" href="https://apps.felixhome.tech/">Ứng dụng</a>
        <strong className="flex-1">{standaloneTitle}</strong>
        <button className="cursor-pointer" onClick={() => void signOut()}>Đăng xuất</button>
      </header>
      <main key={session.user.id} className={`workspace-continuous ${!blog && !isSecondaryCollapsed ? 'md:ml-[220px]' : ''}`}>
        <ModuleGate accessPath={blog ? ROUTE_OF.blog : '/hub/documents'}>
          <Suspense fallback={<p role="status">Đang tải…</p>}>
            <View />
          </Suspense>
        </ModuleGate>
      </main>
    </div>
  );
}
