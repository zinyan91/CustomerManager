import { describe, it, expect, vi, beforeEach } from 'vitest';

const singleMock = vi.fn();
const selectMock = vi.fn();
const eqMock = vi.fn();
const updateMock = vi.fn();
const ilikeMock = vi.fn();
const neqMock = vi.fn();
const limitMock = vi.fn();
const fromMock = vi.fn();

vi.mock('../../supabase', () => ({
  supabase: { from: (...a: unknown[]) => fromMock(...a) },
}));

vi.mock('../../auditLog', () => ({
  logAudit: vi.fn(),
}));

import { saveContractAPI } from '../loanContractApi';

beforeEach(() => {
  vi.clearAllMocks();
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
