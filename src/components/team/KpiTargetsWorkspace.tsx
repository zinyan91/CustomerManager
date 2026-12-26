import { useState } from 'react';
import { KpiMembersProvider } from '../../context/KpiMembersProvider';
import { useAuth } from '../../context/AuthContext';
import { useKpiTargets } from '../../hooks/useKpiTargets';
import { kpiTargetRows } from '../../lib/kpiTargets';
import type { Team, TeamMember } from '../../types/team';
import { KpiPeriodForm, KpiTargetForm } from './KpiTargetForms';
import { MemberTargetsPanel } from './MemberTargetsPanel';
import { KpiTargetsTable } from './KpiTargetsTable';
import { KpiImportPanel } from './KpiImportPanel';
import { KpiResultsPanel } from './KpiResultsPanel';
import { KpiPeriodStatusForm } from './KpiPeriodStatusForm';

export function KpiTargetsWorkspace({ teamId, members: currentMembers, manage, viewTeam, reportTeams }: {
  teamId: string; members: TeamMember[]; manage: boolean; viewTeam: boolean; reportTeams?: Team[];
}) {
  const { user } = useAuth();
  const controller = useKpiTargets(teamId, Boolean(reportTeams && viewTeam));
  const [revision, setRevision] = useState(0);
  const { data } = controller;
  const members = data?.periodMembers ?? currentMembers;
  const eligible = new Set(members.map(member => member.UserId));
  const assignable = currentMembers.filter(member => eligible.has(member.UserId));
  const period = data?.periods.find(item => item.Id === data.periodId);
  const content = <div className="space-y-5"><section className="rounded-lg border border-line bg-panel overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-line">
      <h2 className="font-semibold">Chỉ tiêu KPI</h2>
      {data && data.periods.length > 0 && <label className="flex items-center gap-2 text-sm">Kỳ
        <select className="rounded-md border border-line bg-surface px-3 py-2" value={data.periodId} onChange={event => controller.selectPeriod(event.target.value)}>
          {data.periods.map(item => <option key={item.Id} value={item.Id}>{item.Month.slice(5, 7)}/{item.Month.slice(0, 4)}{item.Status === 'closed' ? ' · Đã chốt' : ''}</option>)}
        </select>
      </label>}
    </div>
    {controller.error ? <div className="p-5 space-y-3">
      <p role="alert" className="text-sm text-red-700 dark:text-red-300">{controller.error}</p>
      <button className="text-sm font-medium cursor-pointer" onClick={controller.reload}>Thử lại</button>
    </div> : controller.loading ? <p role="status" className="p-8 text-center text-sm text-ink-muted">Đang tải chỉ tiêu…</p>
      : data && <>
        {!period && reportTeams && viewTeam && members.length > 0 && <MemberTargetsPanel targets={data} observations={[]} />}
        {manage && <div className="p-5 border-b border-line"><KpiPeriodForm onCreate={controller.create} /></div>}
        {period ? <>
          <KpiTargetsTable rows={kpiTargetRows(data, user?.id ?? '', viewTeam)} viewTeam={viewTeam} />
          {viewTeam && period.Status === 'open' && <KpiTargetForm key={period.Id} data={data} members={assignable} manageBudget={manage} onSave={controller.save} />}
          {manage && <KpiPeriodStatusForm key={`${period.Id}:${period.Status}`} period={period} onChange={controller.changeStatus} />}
        </> : <p className="p-8 text-center text-sm text-ink-muted">Chưa có kỳ KPI.</p>}
      </>}
  </section>
    {data && period && <KpiResultsPanel key={`results:${period.Id}`} teamId={teamId} targets={data} month={period.Month.slice(0, 7)}
      members={members} viewTeam={viewTeam} reportTeams={reportTeams} revision={revision} />}
    {manage && data && period?.Status === 'open' && <KpiImportPanel key={`import:${period.Id}`} periodId={period.Id} month={period.Month}
      definitions={data.definitions} members={members} onPublished={() => setRevision(value => value + 1)} />}
  </div>;
  return reportTeams && viewTeam ? <KpiMembersProvider members={members} month={period?.Month}>{content}</KpiMembersProvider> : content;
}
