import { lazy, Suspense, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useLocation } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { useUserScope } from '../../context/UserScopeContext';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { useNewRoomMessages } from '../../hooks/useNewRoomMessages';
import { reportPages } from '../../lib/reportPages';
import { Header } from '../Header';
import { LoginView } from '../LoginView';
import { ModulesReady } from '../ModuleGate';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import { ErrorState, LoadingState } from '../ui/FeedbackStates';
import { ReportsNavigation } from './ReportsNavigation';
import { ChatBell } from './ChatBell';
import { ReportsRoutes } from './ReportsRoutes';

const Felix = lazy(() => import('../ai/AiChatDialog').then(module => ({ default: module.AiChatDialog })));

export function ReportsApp() {
  const { session, loading, role, roleLoading } = useAuth();
  const { ready, scopeKey, error, refreshUsers } = useUserScope();
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [assistant, setAssistant] = useState<{ path: string; user: string } | null>(null);
  const felixOpen = !!assistant && assistant.path === pathname && assistant.user === session?.user.id;
  const mobile = useIsMobile();
  const pages = reportPages(role);
  const inChat = pathname.replace(/\/+$/, '') === '/chat';
  const unread = useNewRoomMessages(!roleLoading && pages.length && !inChat ? session?.user.id : undefined);
  if (loading || roleLoading) return <LoadingState />;
  if (!session) return <LoginView appName="Trung tâm điều hành" />;

  if (!pages.length) return (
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
    <div className="operations-shell [--sidebar-width:232px] min-h-screen bg-panel text-ink font-app pt-[56px]">
      <Header appName="Trung tâm điều hành" showUserScope={pathname !== '/admin' && !pathname.startsWith('/admin/') && !inChat}
        notifications={<>
          <button type="button" aria-label="Trợ lý Felix" aria-expanded={felixOpen} onClick={toggleFelix}
            className="inline-flex h-9 min-w-9 items-center justify-center gap-2 rounded-xl text-ink-muted cursor-pointer hover:bg-surface hover:text-accent aria-expanded:bg-accent-soft aria-expanded:text-accent focus-visible:outline-accent">
            <Sparkles size={18} aria-hidden="true" />
            <span className="hidden lg:inline text-menu font-semibold">Trợ lý Felix</span>
          </button>
          <ChatBell unread={unread} onOpen={() => setAssistant(null)} />
        </>}
        isMobileMenuOpen={drawer} onToggleMobileMenu={() => setDrawer(open => !open)} />
      {mobile ? (
        <Dialog open={drawer} onOpenChange={setDrawer}>
          <DialogContent variant="drawer" aria-describedby={undefined}
            style={{ left: 0, right: 'auto', width: 'min(248px, 88vw)' }}>
            <DialogTitle className="px-5 pt-5">Trung tâm điều hành</DialogTitle>
            <div className="overflow-y-auto">{nav}</div>
          </DialogContent>
        </Dialog>
      ) : (
        <aside className="fixed top-[56px] bottom-0 left-0 w-[var(--sidebar-width)] overflow-y-auto border-r border-line bg-panel">
          {nav}
        </aside>
      )}
      <main key={scopeKey} className="md:ml-[var(--sidebar-width)] min-w-0">
        <ModulesReady>
          {error ? <ErrorState message={error} onRetry={refreshUsers} /> :
            ready ? <ReportsRoutes pages={pages} /> : <LoadingState />}
        </ModulesReady>
      </main>
      {felixOpen && <aside aria-label="Trợ lý Felix" className="operations-felix" onPaste={event => event.stopPropagation()}>
        <Suspense fallback={<LoadingState />}>
          <Felix isOpen mode="drawer" onClose={() => setAssistant(null)} />
        </Suspense>
      </aside>}
    </div>
  );
}
