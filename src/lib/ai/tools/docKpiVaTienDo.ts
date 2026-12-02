import { fetchKpiDashboard } from '../../api/kpiDashboardApi';
import { fetchProgress } from '../../api/loanProgressApi';
import { fetchOwnTeamMembership, fetchTeamMembers, fetchTeams } from '../../api/teamApi';
import { buildKpiDashboard, formatKpiAmount, formatKpiCompletion } from '../../kpiDashboard';
import type { AppRole } from '../../permissions';
import { teamPermissions } from '../../teamPermissions';
import { fmtMoney, todayIso } from '../../utils';
import type { ToolTable } from '../toolLoop';

export const TEN_CONG_CU_KPI = 'docTeamKpiVaTienDo';

export const KHAI_BAO_CONG_CU_KPI = {
  name: TEN_CONG_CU_KPI,
  description:
    'Đọc số liệu thật từ màn Team & KPI (/team-kpi) và Báo cáo tiến độ hồ sơ (/loan-progress) theo đúng quyền team của tài khoản hiện tại.',
  parameters: {
    type: 'OBJECT',
    properties: {
      thang: {
        type: 'STRING',
        description: 'Tháng cần xem theo định dạng YYYY-MM (mặc định tháng hiện tại).',
      },
      cheDo: {
        type: 'STRING',
        description: 'Kỳ số liệu: "month" (tháng, mặc định) hoặc "ytd" (lũy kế năm).',
      },
    },
  },
};

export interface KpiToolDeps {
  canReadKpi: boolean;
  userId?: string | null;
  userRole?: AppRole | null;
  today?: () => string;
}

export function taoCongCuKpiVaTienDo(deps: KpiToolDeps): ToolTable {
  const getToday = deps.today ?? todayIso;

  return {
    [TEN_CONG_CU_KPI]: async (args) => {
      if (!deps.canReadKpi) {
        return {
          khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền module Tín dụng để xem Team & KPI.',
        };
      }
      const userId = deps.userId;
      const role = deps.userRole;
      if (!userId || !role) {
        return { khongCoDuLieu: 'Chưa xác định được tài khoản đang đăng nhập để tra cứu KPI team.' };
      }

      const rawMonth = typeof args.thang === 'string' ? args.thang.trim() : '';
      const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : getToday().slice(0, 7);
      const mode = args.cheDo === 'ytd' ? 'ytd' : 'month';

      const [teams, ownMemberships] = await Promise.all([
        fetchTeams(),
        fetchOwnTeamMembership(userId, 'Tôi'),
      ]);
      const chosen =
        teams.find((t) => t.Id === ownMemberships[0]?.TeamId) ??
        teams.find((t) => t.IsActive) ??
        teams[0];
      if (!chosen) {
        return { noiDung: 'Hệ thống hiện chưa có team kinh doanh nào được cấu hình.' };
      }

      const own = ownMemberships.filter((m) => m.TeamId === chosen.Id);
      const perms = teamPermissions(role, userId, own);
      const members = perms.viewMembers ? await fetchTeamMembers(chosen.Id) : own;
      const [dashboardData, progressRows] = await Promise.all([
        fetchKpiDashboard(chosen.Id, month.slice(0, 4)),
        fetchProgress(month, [userId], mode === 'ytd', perms.viewMembers ? chosen.Id : undefined),
      ]);

      const model = buildKpiDashboard(dashboardData, members, month, mode, perms.viewMembers ? null : userId);
      const lines: string[] = [
        `### Báo cáo KPI ${perms.viewMembers ? `Team ${chosen.Name}` : 'cá nhân'} — Tháng ${month} (${mode === 'ytd' ? 'Lũy kế năm' : 'Trong tháng'})`,
      ];
      if (model.asOf) lines.push(`Số liệu cập nhật đến: ${model.asOf}`);

      if (model.cards.length === 0) {
        lines.push('- Chưa có chỉ tiêu KPI cho kỳ này.');
      } else {
        lines.push('| Chỉ tiêu | Thực hiện | Chỉ tiêu giao | Hoàn thành |');
        lines.push('| --- | --- | --- | --- |');
        for (const card of model.cards) {
          const act = formatKpiAmount(card.actual, card.definition.Unit);
          const tgt = formatKpiAmount(card.target, card.definition.Unit);
          lines.push(
            `| ${card.definition.Name} | ${act.value} ${act.unit}`.trimEnd() +
              ` | ${tgt.value} ${tgt.unit}`.trimEnd() +
              ` | ${formatKpiCompletion(card.completion)} |`
          );
        }
      }

      lines.push('', `### Báo cáo tiến độ hồ sơ (${progressRows.length} hồ sơ)`);
      if (progressRows.length === 0) {
        lines.push('- Chưa có hồ sơ tiến độ nào trong kỳ.');
      } else {
        const totalAmount = progressRows.reduce((s, r) => s + (r.Amount ?? 0), 0);
        lines.push(`- Tổng quy mô hồ sơ: **${fmtMoney(totalAmount)}**`);
        progressRows.slice(0, 20).forEach((r, i) => {
          lines.push(
            `${i + 1}. ${r.CustomerName} (${r.CustomerKind === 'new' ? 'KH mới' : 'Hiện hữu'}) | ${fmtMoney(r.Amount)} | ${r.Stage}${r.AssigneeName ? ` | CB: ${r.AssigneeName}` : ''}`
          );
        });
        if (progressRows.length > 20) lines.push(`*(Hiển thị 20/${progressRows.length} hồ sơ.)*`);
      }

      return {
        team: chosen.Name,
        thang: month,
        noiDung: lines.join('\n'),
      };
    },
  };
}
