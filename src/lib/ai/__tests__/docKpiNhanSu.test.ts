import { expect, it, vi } from 'vitest';
import { compareStaffKpi } from '../../compareStaffKpi';
import { DEFAULT_FORMAT_SETTINGS } from '../../formatSettings';
import { staffKpiTools } from '../tools/docKpiNhanSu';

const api = vi.hoisted(() => ({ fetch: vi.fn(), teams: vi.fn() }));
vi.mock('../../api/kpiReconciliationApi', () => ({ fetchReconciliations: api.fetch }));
vi.mock('../../api/teamApi', () => ({ fetchTeams: api.teams }));

const labels = ['Họ và tên','Mã NV','Số CIF','TH - FX','Điểm - FX','% HT Kế hoạch'];
const reports = [
  { month: '2026-11', labels, data: [['Bảo','nv2','private',1,2,0.7],['Đỗ An','nv1','private',0,12,0.85]] },
  { month: '2026-09', labels, data: [['Đỗ An','nv1','private',100,5,0.8]] },
];
const compare = (months: string[], name: string) => compareStaffKpi(reports, months, name, DEFAULT_FORMAT_SETTINGS);

it('ghép theo mã dù vị trí dòng thay đổi, phân biệt mức thực hiện, điểm và tỷ lệ', () => {
  const result = compare([], 'do an');
  expect(result.nhanSu).toHaveLength(1);
  expect(result.nhanSu?.[0].theoThang[1]).toMatchObject({
    thang: '2026-11', soVoi: '2026-09',
    giaTri: { 'TH - FX': '0,00', 'Điểm - FX': '12,00' },
    chenhLech: { 'TH - FX': '-100,00', 'Điểm - FX': '7,00', '% HT Kế hoạch': '5,00 điểm %' },
  });
  expect(JSON.stringify(result)).not.toMatch(/nv1|private|Bảo|CIF/);
});

it('phân biệt người vắng với thiếu kỳ, không lấy số 0 thay thế', () => {
  const result = compare(['2026-09','2026-10','2026-11'], 'Bao');
  expect(result.thangChuaNap).toEqual(['2026-10']);
  expect(result.nhanSu?.[0].theoThang[0]).toHaveProperty('trangThai', 'Không có nhân sự trong kỳ');
  expect(result.nhanSu?.[0].theoThang[2]).not.toHaveProperty('chenhLech');
});

it('không gộp hai người cùng tên', () => {
  const result = compareStaffKpi([{ ...reports[0], data: [['An','A'],['An','B']] }], [], 'An', DEFAULT_FORMAT_SETTINGS);
  expect(result.canLamRoHoTen).toHaveLength(2);
});

it('chỉ cung cấp công cụ khi được phép và tra đúng team', async () => {
  expect(staffKpiTools(false)).toEqual({});
  api.teams.mockResolvedValue([{ Id: 't1', Name: 'Team A', IsActive: true }]);
  api.fetch.mockResolvedValue(reports);
  const result = await staffKpiTools(true).docKpiNhanSu({ hoTen: 'An', cacThang: ['2026-11'] });
  expect(api.fetch).toHaveBeenCalledWith('t1');
  expect(result).toMatchObject({ team: 'Team A', thang: ['2026-11'], nhanSu: [{ hoTen: 'Đỗ An' }] });
});
