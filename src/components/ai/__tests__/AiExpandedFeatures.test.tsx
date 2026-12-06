// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AiWriteProposal } from '../../../types/ai';
import { AiActionProposalCard } from '../AiActionProposalCard';
import { AiMemoryPanel } from '../AiMemoryPanel';

afterEach(cleanup);

describe('AiMemoryPanel', () => {
  it('cho phép thêm mới, xóa từng mục và xóa tất cả ghi chú bộ nhớ', () => {
    const onAdd = vi.fn();
    const onRemove = vi.fn();
    const onClearAll = vi.fn();
    const onClose = vi.fn();

    render(
      <AiMemoryPanel
        memories={[
          { id: 'm1', content: 'Trả lời ngắn gọn', source: 'user', createdAt: '', updatedAt: '' },
        ]}
        canSave={true}
        onAdd={onAdd}
        onRemove={onRemove}
        onClearAll={onClearAll}
        onClose={onClose}
      />
    );

    const input = screen.getByLabelText('Ghi chú bộ nhớ mới');
    fireEvent.change(input, { target: { value: 'Đơn vị mặc định: triệu đồng' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(onAdd).toHaveBeenCalledWith('Đơn vị mặc định: triệu đồng');

    fireEvent.click(screen.getByLabelText('Xóa ghi chú Trả lời ngắn gọn'));
    expect(onRemove).toHaveBeenCalledWith('m1');

    fireEvent.click(screen.getByRole('button', { name: 'Xóa tất cả' }));
    expect(onClearAll).toHaveBeenCalled();
  });
});

describe('AiActionProposalCard', () => {
  const sampleProposal: AiWriteProposal = {
    id: 'act_1',
    target: 'khach-hang',
    targetLabel: 'Khách hàng',
    mode: 'update',
    title: 'Cập nhật khách hàng: Nguyễn Văn A (123)',
    fields: [
      { key: 'Phone', label: 'Số điện thoại', value: '0909111222', previousValue: '0901000000', editable: true },
    ],
    payload: { Id: 1, Phone: '0909111222' },
    status: 'pending',
    summary: null,
    error: null,
    createdAt: '',
  };

  it('hiển thị giá trị cũ -> mới, cho sửa trực tiếp và gọi xác nhận / hủy bỏ', () => {
    const onEditField = vi.fn();
    const onConfirm = vi.fn();
    const onDismiss = vi.fn();

    render(
      <AiActionProposalCard
        proposal={sampleProposal}
        onEditField={onEditField}
        onConfirm={onConfirm}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText(/Cũ: 0901000000/)).toBeTruthy();
    const phoneInput = screen.getByLabelText('Số điện thoại');
    fireEvent.change(phoneInput, { target: { value: '0988777666' } });
    expect(onEditField).toHaveBeenCalledWith('act_1', 'Phone', '0988777666');

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận lưu' }));
    expect(onConfirm).toHaveBeenCalledWith('act_1');

    fireEvent.click(screen.getByRole('button', { name: 'Hủy bỏ' }));
    expect(onDismiss).toHaveBeenCalledWith('act_1');
  });

  it('hiển thị lỗi lưu để người dùng sửa và thử lại', () => {
    render(
      <AiActionProposalCard
        proposal={{ ...sampleProposal, status: 'error', error: 'Mã CIF đã tồn tại' }}
        onEditField={vi.fn()}
        onConfirm={vi.fn()}
        onDismiss={vi.fn()}
      />
    );

    expect(screen.getByRole('alert').textContent).toContain('Mã CIF đã tồn tại');
    expect(screen.getByRole('button', { name: 'Xác nhận lưu' })).toBeTruthy();
  });
});
