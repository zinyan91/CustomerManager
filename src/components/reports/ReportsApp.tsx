import { useState } from 'react';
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
import { ReportsRoutes } from './ReportsRoutes';

export function ReportsApp() {
  const { session, loading, role, roleLoading } = useAuth();
  const { ready, scopeKey, error, refreshUsers } = useUserScope();
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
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

  return (
    <div className="operations-shell min-h-screen bg-panel text-ink font-app pt-[56px]">
      <Header appName="Trung tâm điều hành" showUserScope={!pathname.startsWith('/admin/') && !inChat}
        isMobileMenuOpen={drawer} onToggleMobileMenu={() => setDrawer(open => !open)} />
      {mobile ? (
        <Dialog open={drawer} onOpenChange={setDrawer}>
          <DialogContent variant="drawer" aria-describedby={undefined}
            style={{ left: 0, right: 'auto', width: 'min(288px, 88vw)' }}>
            <DialogTitle className="px-5 pt-5">Trung tâm điều hành</DialogTitle>
            <div className="overflow-y-auto"><ReportsNavigation pages={pages} unread={unread} onSelect={() => setDrawer(false)} /></div>
          </DialogContent>
        </Dialog>
      ) : (
        <aside className="fixed top-[56px] bottom-0 left-0 w-[264px] overflow-y-auto border-r border-line bg-panel">
          <ReportsNavigation pages={pages} unread={unread} />
        </aside>
      )}
      <main key={scopeKey} className="md:ml-[264px] min-w-0">
        <ModulesReady>
          {error ? <ErrorState message={error} onRetry={refreshUsers} /> :
            ready ? <ReportsRoutes pages={pages} /> : <LoadingState />}
        </ModulesReady>
      </main>
    </div>
  );
}
