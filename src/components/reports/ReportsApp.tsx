import { studioPath } from '../../lib/ai/studio';
import { useFelixGreeting } from '../../hooks/useFelixGreeting';
import { DashboardGreeting } from '../DashboardGreeting';
import { ExportContext } from '../../context/ReportExportContext';
import type { CurrentExport } from '../../lib/reports/exportReport';
import { ReportExportDialog } from './ReportExportDialog';
import { lazy, Suspense, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, Sparkles } from 'lucide-react';
import { useLocation } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { useModules } from '../../context/ModulesContext';
import { useUserScope } from '../../context/UserScopeContext';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { useNewRoomMessages } from '../../hooks/useNewRoomMessages';
import { canOpenPath } from '../../lib/modules';
import { reportPages } from '../../lib/reportPages';
import { Header } from '../Header';
import { LoginView } from '../LoginView';
import { ModuleGate } from '../ModuleGate';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import { ErrorState, LoadingState } from '../ui/FeedbackStates';
import { ReportsNavigation } from './ReportsNavigation';
import { ChatBell } from './ChatBell';
import { ReportsRoutes } from './ReportsRoutes';

const Felix = lazy(() => import('../ai/AiChatDialog').then(module => ({ default: module.AiChatDialog })));

export function ReportsApp() {
  const { session, loading, role, roleLoading } = useAuth();
  const { allowed, disabledFeatures, ready: modulesReady } = useModules();
  const { ready, scopeKey, error, refreshUsers } = useUserScope();
  const { pathname } = useLocation();
  const [registry] = useState(() => new Map<string, CurrentExport>());
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [assistant, setAssistant] = useState<{ path: string; user: string } | null>(null);
  const felixOpen = !!assistant && assistant.path === pathname && assistant.user === session?.user.id;
  const { date, time } = useFelixGreeting();
  const mobile = useIsMobile();
  const rolePages = reportPages(role);
  const pages = modulesReady
    ? rolePages.filter(page => canOpenPath(allowed, page.path, disabledFeatures))
    : rolePages;
  const inStudio = pathname.toLowerCase().replace(/\/+$/, '') === studioPath;
  const inChat = pathname.replace(/\/+$/, '') === '/chat';
  const unread = useNewRoomMessages(!roleLoading && pages.length && !inChat ? session?.user.id : undefined);
  if (loading || roleLoading) return <LoadingState />;
  if (!session) return <LoginView appName="Trung tâm điều hành" />;

  if (!rolePages.length) return (
    <div className="operations-shell min-h-screen bg-surface text-ink pt-[56px]">
      <Header appName="Trung tâm điều hành" showUserScope={false} />
      <p role="alert" className="p-6">Chỉ Admin và SRBO được truy cập Trung tâm điều hành.</p>
    </div>
  );

  const toggleFelix = () => {
    setDrawer(false);
    setAssistant(felixOpen ? null : { path: pathname, user: session.user.id });
  };
  const nav = <ReportsNavigation pages={pages} unread={unread} onSelect={() => { setDrawer(false); setAssistant(null); }} />;

  return (
    <ExportContext.Provider value={registry}>
    <div className="operations-shell reports-shell [--sidebar-width:252px] min-h-screen bg-panel text-ink font-app pt-[56px]">
      <Header appName="Trung tâm điều hành" showUserScope={pathname !== '/admin' && !pathname.startsWith('/admin/') && !inChat}
        clock={<time className="flex shrink-0 flex-col items-center text-xs tabular-nums text-ink-muted lg:flex-row lg:gap-2">
          <span className="font-semibold text-sm text-ink">{time}</span>
          <span className="hidden lg:inline">{date}</span>
          <span className="lg:hidden">{date.split(', ').at(-1)}</span>
        </time>}
        notifications={<>
          {ready && !error && pages.some(p => p.id === 'center') && <ReportExportDialog key={scopeKey + pathname} common tracking={pages.some(p => p.id === 'business')} />}
          {!inStudio && <button type="button" aria-label="Trợ lý Felix" aria-expanded={felixOpen} onClick={toggleFelix}
            className="inline-flex h-9 min-w-9 items-center justify-center gap-2 rounded-xl text-ink-muted cursor-pointer hover:bg-surface hover:text-accent aria-expanded:bg-accent-soft aria-expanded:text-accent focus-visible:outline-accent">
            <Sparkles size={18} aria-hidden="true" />
            <span className="hidden lg:inline text-menu font-semibold">Trợ lý Felix</span>
          </button>}
          <ChatBell unread={unread} onOpen={() => setAssistant(null)} />
        </>}
        isMobileMenuOpen={drawer} onToggleMobileMenu={() => setDrawer(open => !open)} />
      {mobile ? (
        <Dialog open={drawer} onOpenChange={setDrawer}>
          <DialogContent variant="drawer" aria-describedby={undefined}
            style={{ left: 0, right: 'auto', width: 'min(288px, 90vw)' }}>
            <DialogTitle className="px-5 pt-5">Trung tâm điều hành</DialogTitle>
            <div className="reports-drawer overflow-y-auto">{nav}</div>
          </DialogContent>
        </Dialog>
      ) : (
        <aside id="reports-sidebar" className={'fixed top-[56px] bottom-0 left-0 overflow-y-auto border-r border-line bg-panel ' +
          (collapsed ? 'w-12' : 'w-[var(--sidebar-width)]')}>
          <button type="button" aria-label={collapsed ? 'Hiện thanh điều hướng' : 'Ẩn thanh điều hướng'}
            aria-expanded={!collapsed} aria-controls="reports-sidebar-content" onClick={() => setCollapsed(value => !value)}
            className="reports-toggle absolute right-1.5 top-[17px]">
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <div id="reports-sidebar-content" hidden={collapsed}>{nav}</div>
        </aside>
      )}
      <main key={scopeKey} className={collapsed ? 'md:ml-12 min-w-0' : 'md:ml-[var(--sidebar-width)] min-w-0'}>
        <ModuleGate>
          {error ? <ErrorState message={error} onRetry={refreshUsers} /> :
            ready ? <>
              {pages.some(page => page.id === 'department' &&
                page.path === (pathname.replace(/\/+$/, '') || '/dashboard')) &&
                <DashboardGreeting />}
              <ReportsRoutes pages={pages} />
            </> : <LoadingState />}
        </ModuleGate>
      </main>
      {!inStudio && felixOpen && <aside aria-label="Trợ lý Felix" className="operations-felix" onPaste={event => event.stopPropagation()}>
        <Suspense fallback={<LoadingState />}>
          <Felix reportPrompts isOpen mode="drawer" onClose={() => setAssistant(null)} />
        </Suspense>
      </aside>}
    </div>
    </ExportContext.Provider>
  );
}
