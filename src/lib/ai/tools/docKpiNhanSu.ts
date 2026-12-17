import { fetchReconciliations } from '../../api/kpiReconciliationApi';
import { fetchTeams } from '../../api/teamApi';
import { compareStaffKpi } from '../../compareStaffKpi';
import { loadFormatSettings } from '../../formatSettings';
import { foldSearch } from '../../textFold';
import type { ToolTable } from '../toolLoop';

export const staffKpiDeclaration = {
  name: 'docKpiNhanSu',
  description: 'Đọc Số liệu và Điểm KPI đối soát theo nhân sự, so sánh tháng. Có thể gọi nhiều lần cho nhiều người.',
  parameters: {
    type: 'OBJECT',
    properties: {
      hoTen: { type: 'STRING', description: 'Tên một người, có thể không dấu. Bỏ trống khi hỏi cả team.' },
      tenTeam: { type: 'STRING', description: 'Tên team nếu có nhiều team.' },
      cacThang: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Các kỳ YYYY-MM. Bỏ trống lấy 3 kỳ mới nhất đã lưu.' },
    },
  },
};

export function staffKpiTools(allowed: boolean): ToolTable {
  if (!allowed) return {};
  return {
    [staffKpiDeclaration.name]: async ({ hoTen, tenTeam, cacThang }) => {
      const months = cacThang ?? [];
      if (!Array.isArray(months) || months.some(m => typeof m !== 'string' || !/^\d{4}-(0[1-9]|1[012])$/.test(m)))
        return { loi: 'Cần danh sách tháng theo dạng YYYY-MM.' };
      const teamName = foldSearch(String(tenTeam ?? ''));
      const teams = (await fetchTeams()).filter(team => team.IsActive);
      const matches = teams.filter(team => !teamName || foldSearch(team.Name) === teamName);
      if (matches.length !== 1) return { canChonTeam: teams.map(team => team.Name) };
      const team = matches[0];
      const reports = await fetchReconciliations(team.Id);
      if (!reports.length) return { thongBao: 'Không có kỳ KPI đối soát được phép đọc.' };
      return { team: team.Name, ...compareStaffKpi(reports, months, String(hoTen ?? ''), loadFormatSettings()) };
    },
  };
}
