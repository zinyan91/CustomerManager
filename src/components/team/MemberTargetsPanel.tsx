import { useKpiMembers } from '../../context/KpiMembersContext';
import { memberCompletion, memberActuals } from '../../lib/memberCompletion';
import type { KpiObservation, KpiTargetsData } from '../../types/kpi';
import { ErrorState, LoadingState } from '../ui/FeedbackStates';
import { MemberKpiCard } from './MemberKpiCard';

export function MemberTargetsPanel({ targets, observations }: {
  targets: KpiTargetsData; observations: KpiObservation[];
}) {
  const directory = useKpiMembers();
  if (!directory) return null;
  const { loading, error, reload, rows } = directory;
  if (loading) return <LoadingState />;
  if (error) return <div role="alert"><ErrorState message={error} onRetry={reload} /></div>;
  const month = targets.periods.find(item => item.Id === targets.periodId)?.Month.slice(0, 7) ?? '';
  return <section className="min-w-0 space-y-3">
    <h2 className="font-semibold">KPI từng RBO</h2>
    {!rows.length && <p className="text-sm text-ink-muted">Chưa có thành viên RBO.</p>}
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,34rem),1fr))] items-start gap-4">
      {rows.map(member => <MemberKpiCard key={member.userId} member={member} month={month}
        actuals={memberActuals(member, targets, observations)} result={memberCompletion(member, targets, observations)} />)}
    </div>
  </section>;
}
