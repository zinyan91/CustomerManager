import { afterEach, describe, expect, it, vi } from 'vitest';
import * as debtApi from '../../api/debtReportApi';
import * as disbursementApi from '../../api/disbursementReportApi';
import * as loanTrackingApi from '../../api/loanTrackingApi';
import * as creditMeasures from '../../reports/creditMeasures';
import { trendDeclaration, trendTools } from '../tools/phanTichBaoCao';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('phanTichBaoCao', () => {
  it('không đẩy kỳ báo cáo nợ rỗng sang flowMeasures', async () => {
    vi.spyOn(debtApi, 'fetchDebtReportsAPI').mockResolvedValue([
      { period: '2026-10-31', fileName: 't10.xlsx', rows: [], uploadedAt: '2026-10-31T00:00:00Z', uploadedBy: null },
      {
        period: '2026-11-30',
        fileName: 't11.xlsx',
        rows: [{
          customerCode: '005430448', customerName: 'An', selfGroup: 1, cicGroup: 1,
          totalDebt: 500, provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0,
          higherGroupLender: '', period: '2026-11-30',
        }],
        uploadedAt: '2026-11-30T00:00:00Z',
        uploadedBy: null,
      },
    ]);
    const flowSpy = vi.spyOn(creditMeasures, 'flowMeasures');
    const debtSpy = vi.spyOn(creditMeasures, 'debtMeasures');

    const tool = trendTools(true, '2026-12-01')[trendDeclaration.name];
    const res = await tool({ baoCao: 'no-nhom', cacKy: ['2026-10', '2026-11'] }) as {
      'no-nhom': { dienBien: Array<{ ky: string; chiTieu?: Array<{ ten: string; giaTri: number | null }> }> };
    };

    expect(flowSpy).not.toHaveBeenCalled();
    expect(debtSpy).toHaveBeenCalledTimes(2);
    expect(res['no-nhom'].dienBien[0].chiTieu).toEqual([]);
    expect(res['no-nhom'].dienBien[1].chiTieu?.[0]).toMatchObject({ ten: 'Tổng dư nợ', giaTri: 500 });
  });

  it('so khớp CIF không phân biệt hoa thường và nhất quán số 0 đầu trên các nguồn tín dụng', async () => {
    vi.spyOn(debtApi, 'fetchDebtReportsAPI').mockResolvedValue([{
      period: '2026-11-30',
      fileName: 't11.xlsx',
      rows: [
        {
          customerCode: 'CIF001', customerName: 'Khách chữ', selfGroup: 1, cicGroup: 1,
          totalDebt: 300, provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0,
          higherGroupLender: '', period: '2026-11-30',
        },
        {
          customerCode: '005430448', customerName: 'Khách số', selfGroup: 2, cicGroup: 2,
          totalDebt: 700, provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0,
          higherGroupLender: '', period: '2026-11-30',
        },
      ],
      uploadedAt: '2026-11-30T00:00:00Z',
      uploadedBy: null,
    }]);
    vi.spyOn(disbursementApi, 'fetchDisbursementReportsAPI').mockResolvedValue([{
      period: '2026-11-30',
      fileName: 'gn.xlsx',
      rows: [{
        customerCode: '005430448', customerName: 'Khách số', openingBalance: 100, disbursed: 50,
        collected: 20, closingBalance: 130, openDate: '2026-11-01', dueDate: '2027-05-01',
        limit: 500, loanType: 'TDCN', officerCode: '001',
      }],
      uploadedAt: '2026-11-30T00:00:00Z',
      uploadedBy: null,
    }]);
    vi.spyOn(loanTrackingApi, 'fetchLoanTrackingPeriods').mockResolvedValue([
      { period: '2026-11-30', rowCount: 1, uploadedAt: '2026-11-30T00:00:00Z' },
    ]);
    vi.spyOn(loanTrackingApi, 'fetchLoanTrackingRows').mockResolvedValue([{
      unitCode: '2002', customerCode: '5430448', customerName: 'Khách số', account: '0001',
      rate: 8.5, balance: 700, convertedBalance: 700, maturity: null, nextRateDate: null, nextDueDate: null,
    }]);

    const tool = trendTools(true, '2026-12-01')[trendDeclaration.name];

    const alpha = await tool({ baoCao: 'no-nhom', cacKy: ['2026-11'], tuKhoa: 'cif001' }) as {
      'no-nhom': { dienBien: Array<{ chiTieu?: Array<{ ten: string; giaTri: number | null }> }> };
    };
    expect(alpha['no-nhom'].dienBien[0].chiTieu?.[0]).toMatchObject({ ten: 'Tổng dư nợ', giaTri: 300 });

    const trimmedQuery = await tool({ baoCao: 'thu-no-giai-ngan', cacKy: ['2026-11'], tuKhoa: '5430448' }) as {
      'thu-no-giai-ngan': { dienBien: Array<{ chiTieu?: Array<{ ten: string; giaTri: number | null }> }> };
    };
    expect(trimmedQuery['thu-no-giai-ngan'].dienBien[0].chiTieu?.[1]).toMatchObject({ ten: 'Giải ngân', giaTri: 50 });

    const paddedQuery = await tool({ baoCao: 'khoan-vay', cacKy: ['2026-11'], tuKhoa: '005430448' }) as {
      'khoan-vay': { dienBien: Array<{ chiTieu?: Array<{ ten: string; giaTri: number | null }> }> };
    };
    expect(paddedQuery['khoan-vay'].dienBien[0].chiTieu?.[0]).toMatchObject({ ten: 'Số khoản vay', giaTri: 1 });
  });
});
