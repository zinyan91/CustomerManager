import { describe, it, expect, vi, beforeEach } from 'vitest';

const singleMock = vi.fn();
const selectMock = vi.fn();
const eqMock = vi.fn();
const updateMock = vi.fn();
const ilikeMock = vi.fn();
const neqMock = vi.fn();
const limitMock = vi.fn();
const fromMock = vi.fn();
const rpc = vi.fn();

vi.mock('../../supabase', () => ({
  supabase: { from: (...a: unknown[]) => fromMock(...a), rpc: (...a: unknown[]) => rpc(...a) },
}));

vi.mock('../../auditLog', () => ({
  logAudit: vi.fn(),
}));

import { saveContractAPI, saveKunnBundleAPI, deleteContractAPI } from '../loanContractApi';
import type { LoanContract } from '../../../types';

beforeEach(() => {
  vi.clearAllMocks();
});

it('gửi hợp đồng và lịch qua một RPC, không ghi tiếp khi máy chủ báo lỗi', async () => {
  const previous = { Id: 17, customer: { Id: 5 }, DebtGroup: 1 } as LoanContract;
  const error = { message: 'Lịch trả nợ đã thay đổi.', code: '40001' };
  rpc.mockResolvedValueOnce({ error });
  const contract = { Id: 17, DebtGroup: 2 };
  await expect(saveKunnBundleAPI({ previous, contract, before: [], changes: [], remove: [] })).rejects.toEqual(error);
  expect(rpc).toHaveBeenCalledExactlyOnceWith('save_kunn_bundle', {
    plan: { contract, previous: { Id: 17, DebtGroup: 1 }, before: [], changes: [], remove: [] },
  });
  expect(fromMock).not.toHaveBeenCalled();
});

it('chỉ gửi một yêu cầu xóa cả khế ước và lịch', async () => {
  rpc.mockResolvedValueOnce({error:null});
  await deleteContractAPI(17);
  expect(rpc).toHaveBeenCalledExactlyOnceWith('delete_kunn_with_schedule', { contract_id: 17 });
  expect(fromMock).not.toHaveBeenCalled();
});

it('dừng trước khi ghi nếu không thể kiểm tra trùng số KUNN', async () => {
  const error = { message: 'Không đọc được số KUNN.' };
  fromMock.mockReturnValueOnce({ select: () => ({ ilike: async () => ({ error }) }) });
  const contract = { CustomerId: 1, ContractNumber: 'K1' };
  await expect(saveKunnBundleAPI({ previous: null, contract, before: [], changes: [], remove: [] })).rejects.toEqual(error);
  expect(rpc).not.toHaveBeenCalled();
});

describe('saveContractAPI — #13 partial update không ghi đè ContractNumber rỗng', () => {
  it('khi cập nhật không truyền ContractNumber, giữ nguyên không gán "" và không gọi assertKunnNumberFree', async () => {
    const updatedRow = { Id: 1047, ContractNumber: 'GNN-01', DebtGroup: 2 };
    singleMock.mockResolvedValue({ data: updatedRow, error: null });
    selectMock.mockReturnValue({ single: singleMock });
    eqMock.mockReturnValue({ select: selectMock });
    updateMock.mockReturnValue({ eq: eqMock });

    limitMock.mockResolvedValue({ data: [], error: null });
    neqMock.mockReturnValue({ limit: limitMock });
    ilikeMock.mockReturnValue({ neq: neqMock, limit: limitMock });

    fromMock.mockImplementation(() => ({
      update: updateMock,
      select: () => ({ ilike: ilikeMock }),
    }));

    const result = await saveContractAPI({ Id: 1047, DebtGroup: 2 });

    expect(result).toEqual(updatedRow);
    expect(ilikeMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith({ Id: 1047, DebtGroup: 2 });
    const payload = updateMock.mock.calls[0][0];
    expect('ContractNumber' in payload).toBe(false);
  });
});
