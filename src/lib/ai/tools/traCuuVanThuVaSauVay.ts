import type { Customer, PostLoanControlRecord } from '../../../types';
import type { OfficialDoc } from '../../../types/officialDoc';
import { fetchCustomersStrictAPI } from '../../api/customerApi';
import { listDocIndex } from '../../api/officialDocApi';
import { fetchPostLoanControlRecordsAPI } from '../../api/postLoanApi';
import { categoryLabel } from '../../officialDoc/categories';
import { getActiveOwnerScope } from '../../ownerScopeStore';
import { foldSearch } from '../../textFold';
import { fmtDate, todayIso } from '../../utils';
import { describeDocFiles } from '../systemContext';
import type { ToolTable } from '../toolLoop';

export const TEN_CONG_CU_VAN_THU = 'traCuuVanThu';
export const TEN_CONG_CU_SAU_VAY = 'docKiemSoatSauVay';

export const KHAI_BAO_CONG_CU_VAN_THU = {
  name: TEN_CONG_CU_VAN_THU,
  description:
    'Tìm kiếm và liệt kê danh mục văn bản trong sổ Văn thư theo từ khóa, số hiệu, danh mục hoặc trạng thái hiệu lực (Văn bản, Hợp đồng, Công văn).',
  parameters: {
    type: 'OBJECT',
    properties: {
      tuKhoa: {
        type: 'STRING',
        description: 'Số hiệu hoặc từ khóa tiêu đề cần tìm (bỏ trống để liệt kê các văn bản mới nhất).',
      },
      danhMuc: {
        type: 'STRING',
        description: 'Lọc theo danh mục: "all" (mặc định), "van-ban", "hop-dong", "cong-van", hoặc "khac".',
      },
      hieuLuc: {
        type: 'STRING',
        description: 'Lọc hiệu lực: "tat-ca" (mặc định), "con-hieu-luc", hoặc "het-hieu-luc".',
      },
    },
  },
};

export const KHAI_BAO_CONG_CU_SAU_VAY = {
  name: TEN_CONG_CU_SAU_VAY,
  description:
    'Đọc nhật ký kiểm soát sau vay (/post-loan-control) trong phạm vi khách hàng của tài khoản hiện tại: kiểm tra mục đích, định kỳ và kiểm tra TSBĐ.',
  parameters: {
    type: 'OBJECT',
    properties: {
      tuKhoa: {
        type: 'STRING',
        description: 'Tên khách hàng, mã CIF, số HĐTD hoặc nội dung ghi nhận cần lọc.',
      },
      ketQua: {
        type: 'STRING',
        description: 'Lọc kết quả: "tat-ca" (mặc định), "pass" (Đạt), "watch" (Theo dõi), hoặc "fail" (Không đạt).',
      },
    },
  },
};

export interface VanThuToolDeps {
  canReadDispatches: boolean;
  today?: () => string;
  listDocs?: () => Promise<OfficialDoc[]>;
}

export interface SauVayToolDeps {
  canReadPostLoan: boolean;
  fetchRecords?: () => Promise<PostLoanControlRecord[]>;
  fetchCustomers?: () => Promise<Customer[]>;
}

const CONTROL_TYPE_LABELS: Record<PostLoanControlRecord['ControlType'], string> = {
  purpose: 'Kiểm tra mục đích vay',
  periodic: 'Kiểm tra định kỳ',
  collateral: 'Kiểm tra TSBĐ',
};

const CONTROL_RESULT_LABELS: Record<PostLoanControlRecord['Result'], string> = {
  pass: 'Đạt',
  watch: 'Theo dõi',
  fail: 'Không đạt',
};

export function taoCongCuVanThu(deps: VanThuToolDeps): ToolTable {
  const getToday = deps.today ?? todayIso;
  const getDocs = deps.listDocs ?? listDocIndex;

  return {
    [TEN_CONG_CU_VAN_THU]: async (args) => {
      if (!deps.canReadDispatches) {
        return {
          khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền module Văn thư để tra cứu sổ Văn thư.',
        };
      }

      const tuKhoa = typeof args.tuKhoa === 'string' ? args.tuKhoa.trim() : '';
      const kw = foldSearch(tuKhoa);
      const danhMuc = typeof args.danhMuc === 'string' ? args.danhMuc.trim() : 'all';
      const hieuLuc = typeof args.hieuLuc === 'string' ? args.hieuLuc.trim() : 'tat-ca';
      const today = getToday();

      const allDocs = await getDocs();
      const filtered = allDocs.filter((doc) => {
        if (danhMuc && danhMuc !== 'all' && doc.category !== danhMuc) return false;
        const expired = Boolean(doc.effectiveTo && doc.effectiveTo < today);
        if (hieuLuc === 'con-hieu-luc' && expired) return false;
        if (hieuLuc === 'het-hieu-luc' && !expired) return false;
        if (kw) {
          const hay = foldSearch(`${doc.docNumber} ${doc.title} ${categoryLabel(doc.category)}`);
          if (!hay.includes(kw)) return false;
        }
        return true;
      });

      const shown = filtered.slice(0, 30);
      const lines = [
        `### Sổ Văn thư (Tổng ${allDocs.length} văn bản | Khớp: ${filtered.length})`,
      ];
      if (shown.length === 0) {
        lines.push('- Không tìm thấy văn bản nào phù hợp.');
      } else {
        lines.push('| STT | Số hiệu | Tiêu đề | Danh mục | Ban hành | Hiệu lực | Tệp |');
        lines.push('| --- | --- | --- | --- | --- | --- | --- |');
        shown.forEach((doc, idx) => {
          const eff = doc.effectiveTo && doc.effectiveTo < today ? `Hết hiệu lực (${fmtDate(doc.effectiveTo)})` : 'Còn hiệu lực';
          lines.push(
            `| ${idx + 1} | ${doc.docNumber || '—'} | ${doc.title} | ${categoryLabel(doc.category)} | ${fmtDate(doc.issuedDate)} | ${eff} | ${describeDocFiles(doc.files)} |`
          );
        });
      }

      return {
        tongVanBan: allDocs.length,
        soLuongKhop: filtered.length,
        noiDung: lines.join('\n'),
      };
    },
  };
}

export function taoCongCuSauVay(deps: SauVayToolDeps): ToolTable {
  const getRecords = deps.fetchRecords ?? (() => fetchPostLoanControlRecordsAPI(getActiveOwnerScope()));
  const getCustomers = deps.fetchCustomers ?? (() => fetchCustomersStrictAPI({ includeArchived: true }, getActiveOwnerScope()));

  return {
    [TEN_CONG_CU_SAU_VAY]: async (args) => {
      if (!deps.canReadPostLoan) {
        return {
          khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền module Tín dụng để xem Kiểm soát sau vay.',
        };
      }

      const tuKhoa = typeof args.tuKhoa === 'string' ? args.tuKhoa.trim() : '';
      const kw = foldSearch(tuKhoa);
      const ketQua = typeof args.ketQua === 'string' ? args.ketQua.trim().toLowerCase() : 'tat-ca';

      const [records, customers] = await Promise.all([getRecords(), getCustomers()]);
      const customerMap = new Map(customers.map((c) => [c.Id, c]));

      const filtered = records.filter((rec) => {
        if (ketQua !== 'tat-ca' && rec.Result !== ketQua) return false;
        if (!kw) return true;
        const cust = customerMap.get(rec.CustomerId);
        const hay = foldSearch(
          `${cust?.FullName ?? ''} ${cust?.CifKh ?? ''} ${rec.MasterHdtd ?? ''} ${rec.Findings ?? ''} ${CONTROL_TYPE_LABELS[rec.ControlType]}`
        );
        return hay.includes(kw);
      });

      const passCount = filtered.filter((r) => r.Result === 'pass').length;
      const watchCount = filtered.filter((r) => r.Result === 'watch').length;
      const failCount = filtered.filter((r) => r.Result === 'fail').length;

      const lines = [
        `### Kiểm soát sau vay (${filtered.length}/${records.length} bản ghi — Đạt: ${passCount} | Theo dõi: ${watchCount} | Không đạt: ${failCount})`,
      ];
      if (filtered.length === 0) {
        lines.push('- Chưa có bản ghi kiểm soát sau vay nào phù hợp.');
      } else {
        lines.push('| Ngày thực hiện | Khách hàng | Loại kiểm tra | HĐTD | Kết quả | Ghi nhận |');
        lines.push('| --- | --- | --- | --- | --- | --- |');
        filtered.slice(0, 25).forEach((r) => {
          const cust = customerMap.get(r.CustomerId);
          const custLabel = cust ? `${cust.FullName} (${cust.CifKh})` : `KH #${r.CustomerId}`;
          lines.push(
            `| ${fmtDate(r.PerformedDate)} | ${custLabel} | ${CONTROL_TYPE_LABELS[r.ControlType]} (Kỳ ${r.PeriodIndex}) | ${r.MasterHdtd || '—'} | ${CONTROL_RESULT_LABELS[r.Result]} | ${r.Findings || '—'} |`
          );
        });
      }

      return {
        tongBanGhi: records.length,
        soLuongKhop: filtered.length,
        noiDung: lines.join('\n'),
      };
    },
  };
}
