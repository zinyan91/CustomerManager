BEGIN;

UPDATE public."RatePrograms"
SET "EffectiveTo" = DATE '2026-12-15'
WHERE "Kind" IN ('cho_vay_ngan_han', 'cho_vay_trung_dai_han')
  AND "DocumentNumber" ~ '^(3177|3317)/2026/TB-TGĐ( |$)'
  AND "EffectiveFrom" < DATE '2026-12-16'
  AND ("EffectiveTo" IS NULL OR "EffectiveTo" >= DATE '2026-12-16');

DO $$
DECLARE
  pid integer;
BEGIN
  IF EXISTS (SELECT 1 FROM public."RatePrograms" WHERE "DocumentNumber" = '3743/2026/TB-TGĐ (ngắn hạn)') THEN
    RAISE NOTICE 'Da co 3743 ngan han, bo qua.';
    RETURN;
  END IF;

  INSERT INTO public."RatePrograms" (
    "Kind", "Name", "DocumentNumber", "DocumentDate", "EffectiveFrom", "EffectiveTo",
    "SourceVerified", "ScopeText", "TargetText", "Note"
  ) VALUES (
    'cho_vay_ngan_han',
    'Lãi suất cho vay ngắn hạn dành cho KHCN — Vay nhẹ gánh – Đón Tết sang (3743/2026/TB-TGĐ)',
    '3743/2026/TB-TGĐ (ngắn hạn)', DATE '2026-12-14', DATE '2026-12-16', NULL,
    true,
    'Sản phẩm: cho vay bổ sung vốn lưu động; cho vay lĩnh vực nông nghiệp, nông thôn; cho vay nuôi tôm dành cho KHCN; cho vay Phát triển kinh tế gia đình.',
    'Tất cả KHCN thuộc khai thác của Khối Bán lẻ.',
    'Lãi suất cố định suốt thời gian vay. COF theo công bố của Vietbank từng thời kỳ. Miễn phí trả nợ trước hạn. '
    || 'Lãi suất và biên độ là mức tối thiểu; sau thời gian hiệu lực áp dụng biểu LSCV thông thường theo QĐ 3828/2024/QĐ-TGĐ ngày 31/12/2024.'
  ) RETURNING "Id" INTO pid;

  INSERT INTO public."RateProgramTiers"
    ("ProgramId", "PackageCode", "Label", "FixedMonths", "MinTenorMonths", "MinFeeRatio", "RateAnnual", "SortOrder")
  VALUES
    (pid, 'LC1', 'Nhận nợ tối đa 05 tháng',        5,  NULL, 0.0080, 0.0940, 1),
    (pid, 'LC2', 'Nhận nợ trên 05 đến 06 tháng',   6,  6,    0.0100, 0.1010, 2),
    (pid, 'LC3', 'Nhận nợ trên 06 đến 09 tháng',   9,  7,    0.0150, 0.1040, 3),
    (pid, 'LC4', 'Nhận nợ trên 09 đến 12 tháng',   12, 10,   0.0200, 0.1130, 4);

  INSERT INTO public."RateProgramPrepaymentFees" ("ProgramId", "YearFrom", "YearTo", "FeeRatio", "Note")
  VALUES (pid, 1, NULL, 0.0000, 'Miễn phí trả nợ trước hạn.');

  INSERT INTO public."RateProgramFbeCodes"
    ("ProgramId", "Scope", "Applies", "RateIdCode", "Description", "RateIdValue", "SortOrder")
  VALUES
    (pid, 'co_dinh_suot_thoi_gian_vay', 'LC1 — nhận nợ tối đa 05 tháng',      '20168', 'NH_LC1_LSCVVNG', '9.4% (fix)',  1),
    (pid, 'co_dinh_suot_thoi_gian_vay', 'LC2 — nhận nợ trên 05 đến 06 tháng', '20169', 'NH_LC2_LSCVVNG', '10.1% (fix)', 2),
    (pid, 'co_dinh_suot_thoi_gian_vay', 'LC3 — nhận nợ trên 06 đến 09 tháng', '20170', 'NH_LC3_LSCVVNG', '10.4% (fix)', 3),
    (pid, 'co_dinh_suot_thoi_gian_vay', 'LC4 — nhận nợ trên 09 đến 12 tháng', '20171', 'NH_LC4_LSCVVNG', '11.3% (fix)', 4);

  INSERT INTO public."RateProgramConditions" ("ProgramId", "Heading", "Content", "SortOrder")
  VALUES
    (pid, 'Điều kiện tham gia', 'Đạt doanh số phí tối thiểu theo từng lựa chọn hoặc phong tỏa CASA bằng 0,5% số tiền giải ngân, tối thiểu 2 triệu đồng từ ngày giải ngân đến hết ngày đáo hạn giấy nhận nợ.', 1),
    (pid, 'Nông nghiệp, nông thôn', 'Lãi suất tối thiểu thấp hơn 0,3 điểm phần trăm so với từng lựa chọn.', 2),
    (pid, 'Phong tỏa CASA', 'Ký cam kết BM01 và duy trì khoản vay đến hạn. Nếu tất toán sớm, truy thu 0,5%/năm trên dư nợ thực tế theo số ngày hưởng ưu đãi chia 365. Đơn vị kinh doanh được miễn truy thu khi đã duy trì quá 2/3 thời hạn giấy nhận nợ.', 3),
    (pid, 'Doanh số phí', 'Tính phí khách hàng hoặc vợ/chồng đã trả từ ngày phê duyệt HĐTD lần này đến trước giải ngân, trừ phí trả nợ trước hạn. Phí tại quầy và tài khoản số đẹp tính trước VAT, loại trừ tài khoản số đẹp 12 số. Mỗi khoản phí chỉ ghi nhận cho một giấy nhận nợ.', 4);
END $$;

DO $$
DECLARE
  pid integer;
BEGIN
  IF EXISTS (SELECT 1 FROM public."RatePrograms" WHERE "DocumentNumber" = '3743/2026/TB-TGĐ (trung dài hạn)') THEN
    RAISE NOTICE 'Da co 3743 trung dai han, bo qua.';
    RETURN;
  END IF;

  INSERT INTO public."RatePrograms" (
    "Kind", "Name", "DocumentNumber", "DocumentDate", "EffectiveFrom", "EffectiveTo",
    "FloatingBaseLabel", "FloatingSpreadAnnual", "RateResetMonths",
    "SourceVerified", "ScopeText", "TargetText", "Note"
  ) VALUES (
    'cho_vay_trung_dai_han',
    'Lãi suất cho vay trung dài hạn dành cho KHCN — Vay nhẹ gánh – Đón Tết sang (3743/2026/TB-TGĐ)',
    '3743/2026/TB-TGĐ (trung dài hạn)', DATE '2026-12-14', DATE '2026-12-16', NULL,
    'LSCS kỳ hạn > 12 tháng', 0.0350, 3,
    true,
    'Sản phẩm: An Cư Thịnh Vượng; mua/nhận chuyển nhượng nhà dự án; SXKD trung dài hạn; An Gia Phát Lộc; An Tâm Tiêu Dùng; nông nghiệp, nông thôn; mua xe ô tô KHCN; trả nợ trước hạn khoản vay KHCN tại TCTD; Top-up KHCN hiện hữu; nuôi tôm; Phát triển kinh tế gia đình; tiêu dùng nhanh KHCN.',
    'Tất cả KHCN thuộc khai thác của Khối Bán lẻ.',
    'Điều kiện: KH phát sinh doanh số phí tối thiểu 2,0% trên số tiền giải ngân hoặc theo thông báo của Khối Bán lẻ từng thời kỳ. '
    || 'Sau thời gian cố định: LSCS kỳ hạn > 12 tháng + 3,5%, điều chỉnh 03 tháng/lần; COF theo biểu công bố Vietbank từng thời kỳ. '
    || 'Lãi suất và biên độ là mức tối thiểu; sau thời gian hiệu lực áp dụng biểu LSCV thông thường theo QĐ 3828/2024/QĐ-TGĐ ngày 31/12/2024.'
  ) RETURNING "Id" INTO pid;

  INSERT INTO public."RateProgramTiers"
    ("ProgramId", "PackageCode", "Label", "FixedMonths", "MinFeeRatio", "RateAnnual", "SortOrder")
  VALUES
    (pid, 'LC1', 'Cố định 06 tháng đầu', 6,  0.0200, 0.1100, 1),
    (pid, 'LC2', 'Cố định 12 tháng đầu', 12, 0.0200, 0.1150, 2);

  INSERT INTO public."RateProgramPrepaymentFees" ("ProgramId", "YearFrom", "YearTo", "FeeRatio", "Note")
  VALUES
    (pid, 1, 2, 0.0300, NULL),
    (pid, 3, 3, 0.0200, NULL),
    (pid, 4, 4, 0.0150, NULL),
    (pid, 5, 5, 0.0100, NULL),
    (pid, 6, NULL, 0.0000, 'Tính trên số tiền trả nợ trước hạn. Miễn phí nếu trả trong vòng 30 ngày trước ngày đến hạn GNN.');

  INSERT INTO public."RateProgramFbeCodes"
    ("ProgramId", "Scope", "Applies", "RateIdCode", "Description", "RateIdValue", "SortOrder")
  VALUES
    (pid, 'co_dinh_ky_dau', 'LC1 — 06 tháng đầu',          '20172', 'TDH_LC1_LSCVVNG_1', '11.0% (floating)',           1),
    (pid, 'co_dinh_ky_dau', 'LC1 — từ tháng thứ 7 trở đi', '20173', 'TDH_LC1_LSCVVNG_2', 'LSCS + 3.5% (floating)', 2),
    (pid, 'co_dinh_ky_dau', 'LC2 — 12 tháng đầu',          '20174', 'TDH_LC2_LSCVVNG_1', '11.5% (floating)',           3),
    (pid, 'co_dinh_ky_dau', 'LC2 — từ tháng thứ 13 trở đi', '20175', 'TDH_LC2_LSCVVNG_2', 'LSCS + 3.5% (floating)', 4);

  INSERT INTO public."RateProgramConditions" ("ProgramId", "Heading", "Content", "SortOrder")
  VALUES
    (pid, 'Doanh số phí', 'Tối thiểu 2% số tiền giải ngân hoặc theo thông báo của Khối Bán lẻ từng thời kỳ. Tính phí khách hàng hoặc vợ/chồng đã trả từ ngày phê duyệt HĐTD lần này đến trước giải ngân, trừ phí trả nợ trước hạn. Phí tại quầy và tài khoản số đẹp tính trước VAT, loại trừ tài khoản số đẹp 12 số. Mỗi khoản phí chỉ ghi nhận cho một giấy nhận nợ.', 1),
    (pid, 'Trả nợ trước hạn', 'Tính phí trên số tiền trả trước hạn. Miễn phí khi còn tối đa 30 ngày đến hạn giấy nhận nợ.', 2);
END $$;

COMMIT;
