import { useCallback, useEffect, useState } from 'react';
import {
  addLoanOfficerAPI, deleteLoanOfficerAPI, listLoanOfficersAPI, updateLoanOfficerAPI,
} from '../lib/api/loanOfficerApi';
import { normalizeOfficerInput, officerInputError, type LoanOfficer, type StaffDetails } from '../lib/disbursementReport/officers';
import { reportErrorMessage } from '../lib/reports/errorMessage';

const byCode = (a: LoanOfficer, b: LoanOfficer) => a.code.localeCompare(b.code);

/** Danh mục cán bộ quản lý cho trang quản trị: tải, thêm, sửa tên, xóa. Trả về true khi lưu được. */
export function useLoanOfficerAdmin() {
  const [officers, setOfficers] = useState<LoanOfficer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOfficers(await listLoanOfficersAPI());
    } catch (err) {
      setError(`Không tải được danh mục cán bộ: ${reportErrorMessage(err)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = async (key: string, action: () => Promise<void>): Promise<boolean> => {
    setError(null);
    setBusy(key);
    try {
      await action();
      return true;
    } catch (err) {
      setError(reportErrorMessage(err));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const add = (rawCode: string, rawName: string, details: StaffDetails) => {
    const { code, name } = normalizeOfficerInput(rawCode, rawName);
    const invalid = officerInputError(code, name, details.employeeCode);
    if (invalid) {
      setError(invalid);
      return Promise.resolve(false);
    }
    if (officers.some(o => o.code === code)) {
      setError(`Mã ${code} đã có trong danh mục.`);
      return Promise.resolve(false);
    }
    return run('add', async () => {
      const saved = await addLoanOfficerAPI(code, name, details);
      setOfficers(list => [...list, saved].sort(byCode));
    });
  };

  const update = (code: string, rawName: string, details: StaffDetails) => {
    const { name } = normalizeOfficerInput(code, rawName);
    const invalid = officerInputError(code, name, details.employeeCode);
    if (invalid) {
      setError(invalid);
      return Promise.resolve(false);
    }
    return run(code, async () => {
      const saved = await updateLoanOfficerAPI(code, name, details);
      setOfficers(list => list.map(o => (o.code === code ? saved : o)));
    });
  };

  const remove = (code: string) => run(code, async () => {
    await deleteLoanOfficerAPI(code);
    setOfficers(list => list.filter(o => o.code !== code));
  });

  return { officers, loading, error, busy, reload, add, update, remove };
}
