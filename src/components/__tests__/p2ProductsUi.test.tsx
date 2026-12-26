// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { MdsdvTableView } from '../mdsdv/MdsdvTableView';
import { B01aFinancialPositionTab } from '../corporateFinancial/B01aFinancialPositionTab';
import { B01bBalanceSheetTab } from '../corporateFinancial/B01bBalanceSheetTab';
import { FinancialRatiosCard } from '../corporateFinancial/FinancialRatiosCard';
import { CardContractModal } from '../card/CardContractModal';
import { useCardPolicyController } from '../../hooks/useCardPolicyController';
import { createEmptyB01a, createEmptyB01b } from '../../lib/corporateFinancialDefaults';
import { computeB01a, computeB01b } from '../../lib/corporateFinancialFormulas';
import type { MdsdvEntry } from '../../lib/mdsdv';
import type { SupRow } from '../../hooks/useCardContractController';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('MdsdvTableView — nhãn THẤU CHI', () => {
  const baseEntry: MdsdvEntry = {
    code: 'CEA0111001',
    fbeName: 'A0111001-Bo sung von luu dong',
    detailCode: '01',
    purposeName: 'Bo sung von luu dong',
    level1Code: 'CEA',
    level1Name: 'NÔNG NGHIỆP',
    level2Code: null,
    level2Name: null,
    level3Code: null,
    level3Name: null,
    level4Code: null,
    level4Name: null,
    level5Code: 'CEA01110',
    level5Name: 'Trồng lúa',
    allowsOverdraft: true,
  };

  it('hiển thị nhãn THẤU CHI đúng cho mã được phép thấu chi và tách khỏi vùng select-all', () => {
    const items: MdsdvEntry[] = [
      baseEntry,
      { ...baseEntry, code: 'CEA0111099', fbeName: 'A0111099-Khac', allowsOverdraft: false },
    ];
    render(<MdsdvTableView items={items} />);

    const badges = screen.getAllByText('THẤU CHI');
    expect(badges).toHaveLength(1);
    const fbeCell = screen.getByText('A0111001-Bo sung von luu dong');
    expect(fbeCell.className).toContain('select-all');
    expect(fbeCell.textContent).not.toContain('THẤU CHI');
  });
});

describe('B01a & B01b — cảnh báo lệch cân đối kỳ đầu năm', () => {
  it('B01a hiển thị cảnh báo lệch số đầu năm dù số cuối năm đã khớp', () => {
    const st = createEmptyB01a(2026);
    const cash = st.items.find(i => i.code === '110')!;
    const debt = st.items.find(i => i.code === '311')!;
    const cap = st.items.find(i => i.code === '411')!;
    cash.currentPeriod = 1000;
    debt.currentPeriod = 400;
    cap.currentPeriod = 600;
    cash.previousPeriod = 900;
    debt.previousPeriod = 400;
    cap.previousPeriod = 400;

    render(<B01aFinancialPositionTab statement={computeB01a(st)} onChange={() => {}} />);
    expect(screen.getByText(/Số đầu năm chưa cân đối/)).toBeTruthy();
    expect(screen.queryByText(/Cân đối kế toán khớp/)).toBeNull();
  });

  it('B01b hiển thị cảnh báo lệch số đầu năm dù số cuối năm đã khớp', () => {
    const st = createEmptyB01b(2026);
    const cash = st.items.find(i => i.code === '110')!;
    const debt = st.items.find(i => i.code === '310')!;
    const cap = st.items.find(i => i.code === '410')!;
    cash.currentPeriod = 1000;
    debt.currentPeriod = 400;
    cap.currentPeriod = 600;
    cash.previousPeriod = 950;
    debt.previousPeriod = 400;
    cap.previousPeriod = 400;

    render(<B01bBalanceSheetTab statement={computeB01b(st)} onChange={() => {}} />);
    expect(screen.getByText(/Số đầu năm chưa cân đối/)).toBeTruthy();
    expect(screen.queryByText(/Cân đối khớp/)).toBeNull();
  });
});

describe('FinancialRatiosCard — hiển thị gạch ngang khi VCSH âm', () => {
  it('hiển thị — cho debtToEquity và roe khi null', () => {
    render(
      <FinancialRatiosCard
        ratios={{
          currentRatio: 1.5,
          quickRatio: 1.1,
          cashRatio: 0.4,
          debtToAssets: 70,
          debtToEquity: null,
          inventoryTurnover: 5,
          grossMargin: 20,
          operatingMargin: 10,
          netProfitMargin: 8,
          roa: 12,
          roe: null,
        }}
      />
    );
    expect(screen.getByText('12% / —')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.queryByText(/null/)).toBeNull();
  });
});

describe('CardContractModal — placeholder NAT/..., cập nhật bất biến và ô RelationNote', () => {
  const baseProps = {
    isOpen: true,
    editingId: null,
    fNumber: '',
    setFNumber: () => {},
    fHolderSide: 'KH' as const,
    setFHolderSide: () => {},
    fHolderName: 'Nguyễn Văn A',
    setFHolderName: () => {},
    fProducts: ['Vietbank Visa Luxury'],
    toggleProduct: () => {},
    fLimit: '50.000.000',
    setFLimit: () => {},
    fCollateralKind: 'KHONG_TSBD' as const,
    setFCollateralKind: () => {},
    fPolicyKey: 'B6',
    setFPolicyKey: () => {},
    fCollateralId: '' as const,
    setFCollateralId: () => {},
    fIssueDate: '2026-08-01',
    setFIssueDate: () => {},
    fNote: '',
    setFNote: () => {},
    fClosed: false,
    setFClosed: () => {},
    laGhiNo: false,
    policiesForKind: [],
    collaterals: [],
    loading: false,
    onSave: () => {},
    onClose: () => {},
  };

  it('hiển thị placeholder VD: NAT/2026/001 và cập nhật sups bất biến, hiện RelationNote khi chọn Khác', () => {
    const originalSup: SupRow = { FullName: 'Cũ', Relation: 'Khác', RelationNote: '' };
    const initialSups: SupRow[] = [originalSup];
    const setSups = vi.fn();

    render(<CardContractModal {...baseProps} sups={initialSups} setSups={setSups} />);

    expect(screen.getByPlaceholderText('VD: NAT/2026/001')).toBeTruthy();
    const noteInput = screen.getByPlaceholderText('Ghi rõ mối quan hệ');
    expect(noteInput).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Họ và tên chủ thẻ phụ *'), {
      target: { value: 'Nguyễn Thị Mới' },
    });
    expect(setSups).toHaveBeenCalledTimes(1);
    const nextSups = setSups.mock.calls[0][0] as SupRow[];
    expect(nextSups[0].FullName).toBe('Nguyễn Thị Mới');
    expect(originalSup.FullName).toBe('Cũ');
    expect(nextSups[0]).not.toBe(originalSup);
  });

  it('ẩn ô RelationNote khi quan hệ không phải Khác', () => {
    render(
      <CardContractModal
        {...baseProps}
        sups={[{ FullName: 'A', Relation: 'Bố/Mẹ', RelationNote: '' }]}
        setSups={() => {}}
      />
    );
    expect(screen.queryByPlaceholderText('Ghi rõ mối quan hệ')).toBeNull();
  });
});

describe('useCardPolicyController — không dùng window.alert', () => {
  it('đặt formError thay vì gọi alert khi thiếu thông tin bắt buộc và xoá lỗi khi sửa form', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const { result } = renderHook(() => useCardPolicyController());

    act(() => {
      result.current.openAddModal();
    });
    act(() => {
      result.current.handleSaveModal();
    });

    expect(alertSpy).not.toHaveBeenCalled();
    expect(result.current.formError).toContain('Loại thẻ');
    expect(result.current.modalOpen).toBe(true);

    act(() => {
      result.current.setFormData(prev => ({ ...prev, cardType: 'Visa Luxury' }));
    });
    expect(result.current.formError).toBeNull();
  });
});
