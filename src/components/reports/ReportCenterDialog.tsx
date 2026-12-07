import { lazy, Suspense } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import { LoadingState } from '../ui/FeedbackStates';

const ReportCenterView = lazy(() => import('../views/ReportCenterView').then(module => ({ default: module.ReportCenterView })));

export function ReportCenterDialog({ onClose }: { onClose: () => void }) {
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent aria-describedby={undefined} size="full"
      className="h-[92dvh] max-h-[92dvh] max-w-[calc(100%-1rem)] overflow-hidden">
      <DialogHeader className="pr-12"><DialogTitle>Trung tâm báo cáo</DialogTitle></DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Suspense fallback={<LoadingState />}><ReportCenterView contextual /></Suspense>
      </div>
    </DialogContent>
  </Dialog>;
}
