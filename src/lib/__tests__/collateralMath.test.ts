import { describe, it, expect } from 'vitest';
import {
  CREDIT_CAPACITY_ASSET_OPTIONS, defaultLtvForAssetType, getEffectiveLtv, maxLoanFromCollateral,
  isRestrictedAsset, isLtvException, isSavingsPassbook, cardProductCap,
  appraisalExpiryDate, appraisalStatus, usableCapacity, totalUsableCapacity, assetClassLabel,
} from '../collateralMath';
import { collateralAssetTypeValues, resolveCollateralAssetType } from '../collateralAssetOptions';
import type { Collateral } from '../../types';

describe('defaultLtvForAssetType', () => {
  it('theo đúng chính sách bất động sản', () => {
    expect(defaultLtvForAssetType('Loại 1')).toBe(80);
    expect(defaultLtvForAssetType('Loại 2')).toBe(70);
    expect(defaultLtvForAssetType('Loại 3')).toBe(60);
    expect(defaultLtvForAssetType('Loại 4')).toBe(55);
  });

  it('TÀI SẢN HẠN CHẾ NHẬN phải là 0%', () => {
    expect(defaultLtvForAssetType('Hạn chế nhận TS')).toBe(0);
    expect(defaultLtvForAssetType('BĐS - Hạn chế nhận TS')).toBe(0);
    expect(defaultLtvForAssetType('Hạn chế')).toBe(0);
  });

  it('bỏ tiền tố BĐS trước khi tra bảng', () => {
    expect(defaultLtvForAssetType('BĐS - Loại 3')).toBe(60);
    expect(defaultLtvForAssetType('BDS - Loại 4')).toBe(55);
    expect(defaultLtvForAssetType('BĐS Loại 1')).toBe(80);
  });

  it('Loại 3 luôn là 60%, không phải 50%', () => {
    expect(defaultLtvForAssetType('Loại 3')).toBe(60);
    expect(defaultLtvForAssetType('BĐS - Loại 3')).toBe(60);
  });

  it('khớp theo tiền tố cho các loại tài sản khác', () => {
    expect(defaultLtvForAssetType('Sổ tiết kiệm cùng hệ thống')).toBe(100);
    expect(defaultLtvForAssetType('STK khác hệ thống')).toBe(90);
    expect(defaultLtvForAssetType('Phương tiện vận tải')).toBe(70);
    expect(defaultLtvForAssetType('Máy móc thiết bị')).toBe(60);
    expect(defaultLtvForAssetType('Hàng hóa tồn kho')).toBe(50);
    expect(defaultLtvForAssetType('Quyền tài sản phát sinh')).toBe(50);
  });

  it('không rõ loại thì trả 80', () => {
    expect(defaultLtvForAssetType(null)).toBe(80);
    expect(defaultLtvForAssetType('')).toBe(80);
    expect(defaultLtvForAssetType('Loại lạ')).toBe(80);
  });

  it('CREDIT_CAPACITY_ASSET_OPTIONS khớp chuẩn ASSET_TYPE_LTV (xe 70%, STK nội bộ 100%, STK khác 90%)', () => {
    expect(CREDIT_CAPACITY_ASSET_OPTIONS.cat1.ltv).toBe(0.8);
    expect(CREDIT_CAPACITY_ASSET_OPTIONS.cat2.ltv).toBe(0.7);
    expect(CREDIT_CAPACITY_ASSET_OPTIONS.cat3.ltv).toBe(0.6);
    expect(CREDIT_CAPACITY_ASSET_OPTIONS.cat4.ltv).toBe(0.55);
    expect(CREDIT_CAPACITY_ASSET_OPTIONS.vehicle.ltv).toBe(0.7);
    expect(CREDIT_CAPACITY_ASSET_OPTIONS.stkInternal.ltv).toBe(1);
    expect(CREDIT_CAPACITY_ASSET_OPTIONS.stkExternal.ltv).toBe(0.9);
    expect(CREDIT_CAPACITY_ASSET_OPTIONS.other.ltv).toBe(0.5);
  });
});

describe('getEffectiveLtv', () => {
  it('GIỮ NGUYÊN LTV = 0 thay vì coi là giá trị trống', () => {
    const c = { LtvPercent: 0, AssetType: 'Hạn chế nhận TS' } as Collateral;
    expect(getEffectiveLtv(c)).toBe(0);
  });

  it('ưu tiên giá trị nhập tay khi có', () => {
    expect(getEffectiveLtv({ LtvPercent: 65, AssetType: 'Loại 1' } as Collateral)).toBe(65);
  });

  it('suy theo loại tài sản khi chưa nhập', () => {
    expect(getEffectiveLtv({ AssetType: 'Loại 3' } as Collateral)).toBe(60);
    expect(getEffectiveLtv({ LtvPercent: null, AssetType: 'Loại 2' } as unknown as Collateral)).toBe(70);
  });

  it('MỘT tài sản chỉ cho MỘT giá trị LTV', () => {
    const c = { AssetType: 'Loại 1' } as Collateral;
    expect(getEffectiveLtv(c)).toBe(80);
  });

  it('trả 80 khi không có tài sản', () => {
    expect(getEffectiveLtv(null)).toBe(80);
  });
});

describe('isRestrictedAsset / isLtvException', () => {
  it('nhận diện tài sản thuộc diện hạn chế nhận', () => {
    expect(isRestrictedAsset('Hạn chế nhận TS')).toBe(true);
    expect(isRestrictedAsset('BĐS - Hạn chế nhận TS')).toBe(true);
    expect(isRestrictedAsset('Loại 1')).toBe(false);
  });

  it('tài sản hạn chế ở LTV 0% là bình thường, KHÔNG phải ngoại lệ', () => {
    const c = { AssetType: 'Hạn chế nhận TS', LtvPercent: 0 } as Collateral;
    expect(isLtvException(c)).toBe(false);
  });

  it('tài sản hạn chế mà LTV > 0 là NGOẠI LỆ, phải được đánh dấu', () => {
    const c = { AssetType: 'Hạn chế nhận TS', LtvPercent: 50 } as Collateral;
    expect(isLtvException(c)).toBe(true);
  });

  it('tài sản thường có LTV cao không phải ngoại lệ', () => {
    expect(isLtvException({ AssetType: 'Loại 1', LtvPercent: 80 } as Collateral)).toBe(false);
  });
});

describe('maxLoanFromCollateral', () => {
  it('tính đúng hạn mức theo giá trị định giá và LTV', () => {
    const c = { AppraisedValue: 1_000_000_000, LtvPercent: 80 } as Collateral;
    expect(maxLoanFromCollateral(c)).toBe(800_000_000);
  });

  it('TÀI SẢN HẠN CHẾ NHẬN cho hạn mức bằng 0', () => {
    const c = { AppraisedValue: 5_000_000_000, LtvPercent: 0, AssetType: 'Hạn chế nhận TS' } as Collateral;
    expect(maxLoanFromCollateral(c)).toBe(0);
  });

  it('dùng Value khi thiếu AppraisedValue', () => {
    const c = { Value: 2_000_000_000, LtvPercent: 50 } as Collateral;
    expect(maxLoanFromCollateral(c)).toBe(1_000_000_000);
  });

  it('trả 0 khi không có giá trị định giá', () => {
    expect(maxLoanFromCollateral({ LtvPercent: 80 } as Collateral)).toBe(0);
    expect(maxLoanFromCollateral(null)).toBe(0);
  });
});

describe('Hiệu lực định giá', () => {
  const HOM_NAY = '2026-08-03';

  it('tính ngày hết hiệu lực từ ngày định giá và kỳ hạn', () => {
    expect(appraisalExpiryDate({ AppraisalDate: '2025-09-20', AppraisalTenorMonths: 12 } as Collateral))
      .toBe('2026-09-20');
    expect(appraisalExpiryDate({ AppraisalDate: '2025-09-20', AppraisalTenorMonths: 24 } as Collateral))
      .toBe('2027-09-20');
    expect(appraisalExpiryDate({ AppraisalDate: '2025-09-20', AppraisalTenorMonths: 6 } as Collateral))
      .toBe('2026-03-20');
  });

  it('mặc định 12 tháng khi chưa khai kỳ hạn', () => {
    expect(appraisalExpiryDate({ AppraisalDate: '2025-09-20' } as Collateral)).toBe('2026-09-20');
  });

  it('đọc được dấu thời gian đầy đủ của PostgREST', () => {
    expect(appraisalExpiryDate({
      AppraisalDate: '2025-09-20T00:00:00+00:00', AppraisalTenorMonths: 12,
    } as unknown as Collateral)).toBe('2026-09-20');
  });

  it('kẹp về ngày cuối tháng khi tháng đích ngắn hơn', () => {
    expect(appraisalExpiryDate({ AppraisalDate: '2025-08-31', AppraisalTenorMonths: 6 } as Collateral))
      .toBe('2026-02-28');
  });

  it('phân loại đúng trạng thái hiệu lực', () => {
    expect(appraisalStatus({ AppraisalDate: '2026-07-01', AppraisalTenorMonths: 12 } as Collateral, HOM_NAY))
      .toBe('valid');
    expect(appraisalStatus({ AppraisalDate: '2025-09-20', AppraisalTenorMonths: 12 } as Collateral, HOM_NAY))
      .toBe('expiring_soon');
    expect(appraisalStatus({ AppraisalDate: '2024-01-15', AppraisalTenorMonths: 12 } as Collateral, HOM_NAY))
      .toBe('expired');
    expect(appraisalStatus({ AppraisalDate: null } as Collateral, HOM_NAY)).toBe('missing');
  });

  it('định giá HẾT HIỆU LỰC thì khả năng bảo đảm bằng 0', () => {
    const hetHieuLuc = {
      Id: 1, AppraisedValue: 5_000_000_000, LtvPercent: 80,
      AppraisalDate: '2024-01-15', AppraisalTenorMonths: 12,
    } as Collateral;
    expect(maxLoanFromCollateral(hetHieuLuc)).toBe(4_000_000_000);
    expect(usableCapacity(hetHieuLuc, HOM_NAY)).toBe(0);
  });

  it('định giá còn hiệu lực thì dùng được đầy đủ', () => {
    const conHieuLuc = {
      Id: 1, AppraisedValue: 5_000_000_000, LtvPercent: 80,
      AppraisalDate: '2026-07-01', AppraisalTenorMonths: 12,
    } as Collateral;
    expect(usableCapacity(conHieuLuc, HOM_NAY)).toBe(4_000_000_000);
  });

  it('sắp hết hiệu lực vẫn dùng được, chỉ để cảnh báo', () => {
    const sapHet = {
      Id: 1, AppraisedValue: 1_000_000_000, LtvPercent: 80,
      AppraisalDate: '2025-09-20', AppraisalTenorMonths: 12,
    } as Collateral;
    expect(appraisalStatus(sapHet, HOM_NAY)).toBe('expiring_soon');
    expect(usableCapacity(sapHet, HOM_NAY)).toBe(800_000_000);
  });

  it('chưa có ngày định giá thì không tính vào khả năng bảo đảm', () => {
    expect(usableCapacity({ Id: 1, AppraisedValue: 2_000_000_000, LtvPercent: 80 } as Collateral, HOM_NAY)).toBe(0);
  });
});

describe('totalUsableCapacity — cộng khả năng bảo đảm của một nhóm tài sản', () => {
  const HOM_NAY = '2026-08-03';
  const conHieuLuc = {
    Id: 1, AppraisedValue: 5_000_000_000, LtvPercent: 80,
    AppraisalDate: '2026-07-01', AppraisalTenorMonths: 12,
  } as Collateral;
  const hetHieuLuc = {
    Id: 2, AppraisedValue: 5_000_000_000, LtvPercent: 80,
    AppraisalDate: '2024-01-15', AppraisalTenorMonths: 12,
  } as Collateral;

  it('cộng đúng phần còn hiệu lực và bỏ phần đã hết hiệu lực', () => {
    expect(totalUsableCapacity([conHieuLuc, hetHieuLuc], HOM_NAY)).toBe(4_000_000_000);
  });

  it('danh sách rỗng hoặc chưa nạp thì bằng 0', () => {
    expect(totalUsableCapacity([], HOM_NAY)).toBe(0);
    expect(totalUsableCapacity(null, HOM_NAY)).toBe(0);
    expect(totalUsableCapacity(undefined, HOM_NAY)).toBe(0);
  });

  it('bỏ qua phần tử rỗng thay vì hỏng cả tổng', () => {
    expect(totalUsableCapacity([conHieuLuc, null, undefined], HOM_NAY)).toBe(4_000_000_000);
  });
});

describe('assetClassLabel — nhãn xếp loại đồng bộ', () => {
  it('bỏ tiền tố BĐS', () => {
    expect(assetClassLabel('BĐS - Loại 1')).toBe('Loại 1');
    expect(assetClassLabel('BDS - Loại 3')).toBe('Loại 3');
    expect(assetClassLabel('BĐS Loại 2')).toBe('Loại 2');
  });

  it('bỏ phần chú thích trong ngoặc', () => {
    expect(assetClassLabel('Loại 1 (80%)')).toBe('Loại 1');
    expect(assetClassLabel('BĐS - Loại 3 (60%)')).toBe('Loại 3');
    expect(assetClassLabel('Loại 4 (55%)')).toBe('Loại 4');
  });

  it('tài sản hạn chế nhận rút gọn thành "Hạn chế"', () => {
    expect(assetClassLabel('Hạn chế nhận TS')).toBe('Hạn chế');
    expect(assetClassLabel('BĐS - Hạn chế nhận TS (LTV 0%)')).toBe('Hạn chế');
  });

  it('giữ nguyên các loại tài sản khác', () => {
    expect(assetClassLabel('Sổ tiết kiệm cùng hệ thống')).toBe('Sổ tiết kiệm cùng hệ thống');
    expect(assetClassLabel('Phương tiện vận tải')).toBe('Phương tiện vận tải');
  });

  it('rỗng thì mặc định Loại 1', () => {
    expect(assetClassLabel(null)).toBe('Loại 1');
    expect(assetClassLabel('')).toBe('Loại 1');
  });

  it('cho ra đúng năm nhãn chuẩn', () => {
    const nhan = ['Loại 1', 'Loại 2', 'Loại 3', 'Loại 4', 'Hạn chế nhận TS'].map(assetClassLabel);
    expect(nhan).toEqual(['Loại 1', 'Loại 2', 'Loại 3', 'Loại 4', 'Hạn chế']);
  });
});

describe('resolveCollateralAssetType — khớp đúng option chuẩn khi định giá lại', () => {
  it.each([
    'Hạn chế nhận TS',
    'BĐS - Hạn chế nhận TS',
    'BĐS - Hạn chế nhận TS (LTV 0%)',
    'Hạn chế',
  ])('giữ nguyên loại hạn chế nhận và LTV 0% cho "%s"', raw => {
    const resolved = resolveCollateralAssetType(raw);
    expect(resolved).toBe('Hạn chế nhận TS');
    expect(collateralAssetTypeValues).toContain(resolved);
    expect(defaultLtvForAssetType(resolved)).toBe(0);
    expect(isRestrictedAsset(resolved)).toBe(true);
    expect(isLtvException({ AssetType: resolved, LtvPercent: 50 } as Collateral)).toBe(true);
  });

  it('chuẩn hóa loại BĐS có tiền tố và giữ đúng tài sản phi BĐS', () => {
    expect(resolveCollateralAssetType('BĐS - Loại 2')).toBe('Loại 2');
    expect(resolveCollateralAssetType('BDS - Loại 3 (60%)')).toBe('Loại 3');
    expect(resolveCollateralAssetType('Sổ tiết kiệm / Tiền gửi nội bộ')).toBe('Sổ tiết kiệm / Tiền gửi nội bộ');
    expect(defaultLtvForAssetType(resolveCollateralAssetType('Sổ tiết kiệm / Tiền gửi nội bộ'))).toBe(100);
    expect(resolveCollateralAssetType('Phương tiện vận tải')).toBe('Phương tiện vận tải (Ô tô, Xe nâng...)');
    expect(defaultLtvForAssetType(resolveCollateralAssetType('Phương tiện vận tải'))).toBe(70);
    expect(resolveCollateralAssetType('Máy móc thiết bị')).toBe('Máy móc thiết bị, Dây chuyền sản xuất');
    expect(defaultLtvForAssetType(resolveCollateralAssetType('Máy móc thiết bị'))).toBe(60);
    expect(resolveCollateralAssetType(null)).toBe('Loại 1');
  });
});

describe('Tiền gửi / STK — khớp LTV và trần thẻ tín dụng 90%', () => {
  const HOM_NAY = '2026-08-03';

  it('khớp chính xác "Tiền gửi / STK" và các biến thể nội tệ/ngoại tệ mà không rơi về 80%', () => {
    expect(defaultLtvForAssetType('Tiền gửi / STK')).toBe(100);
    expect(defaultLtvForAssetType('Tiền gửi / Sổ tiết kiệm')).toBe(100);
    expect(defaultLtvForAssetType('Tiền gửi nội tệ')).toBe(100);
    expect(defaultLtvForAssetType('Tiền gửi (TG) VND')).toBe(100);
    expect(defaultLtvForAssetType('Tiền gửi Ngoại tệ')).toBe(90);
    expect(defaultLtvForAssetType('Tiền gửi ngoại tệ')).toBe(90);
    expect(defaultLtvForAssetType('Tiền gửi / STK ngoại tệ')).toBe(90);
    expect(defaultLtvForAssetType('Tiền gửi khác ngân hàng')).toBe(90);
    expect(defaultLtvForAssetType('Sổ tiết kiệm ngoại tệ')).toBe(90);
    expect(defaultLtvForAssetType('STK ngoại tệ')).toBe(90);
  });

  it('isSavingsPassbook nhận diện đủ "Tiền gửi / STK" và biến thể tiền gửi/STK', () => {
    expect(isSavingsPassbook('Tiền gửi / STK')).toBe(true);
    expect(isSavingsPassbook('Tiền gửi / Sổ tiết kiệm')).toBe(true);
    expect(isSavingsPassbook('Tiền gửi Ngoại tệ')).toBe(true);
    expect(isSavingsPassbook('Sổ tiết kiệm / Tiền gửi nội bộ')).toBe(true);
    expect(isSavingsPassbook('STK khác ngân hàng / Trái phiếu CP')).toBe(true);
    expect(isSavingsPassbook('Bất động sản đất ở')).toBe(false);
    expect(isSavingsPassbook('Phương tiện vận tải')).toBe(false);
    expect(isSavingsPassbook(null)).toBe(false);
  });

  it('cardProductCap áp đúng trần 90% cho "Tiền gửi / STK" và trả 0 khi định giá hết hạn', () => {
    const validDeposit = {
      Id: 10,
      AssetType: 'Tiền gửi / STK',
      AppraisedValue: 1_000_000_000,
      AppraisalDate: '2026-07-01',
      AppraisalTenorMonths: 12,
    } as Collateral;
    expect(cardProductCap(validDeposit, HOM_NAY)).toBe(900_000_000);

    const expiredDeposit = {
      ...validDeposit,
      AppraisalDate: '2024-01-01',
    } as Collateral;
    expect(cardProductCap(expiredDeposit, HOM_NAY)).toBe(0);

    const bds = { ...validDeposit, AssetType: 'Bất động sản đất ở' } as Collateral;
    expect(cardProductCap(bds, HOM_NAY)).toBeNull();
  });
});
