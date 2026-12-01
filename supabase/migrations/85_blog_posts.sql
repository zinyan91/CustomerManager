-- =====================================================================
-- Migration 85: Bảng BlogPosts (Blog nghiệp vụ nội bộ) + seed bài đối soát QĐ 192/2026
-- =====================================================================
-- Lưu bài viết nghiệp vụ, chính sách, báo cáo phân tích trong phân hệ Tra cứu.
-- Từ 30/10/2026 bảng mới trong public không tự được GRANT nên phải cấp GRANT rõ ràng.
-- Rollback: supabase/rollbacks/85_blog_posts_rollback.sql
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public."BlogPosts" (
  "Id"         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "Slug"       text UNIQUE NOT NULL,
  "Title"      text NOT NULL,
  "Category"   text NOT NULL DEFAULT 'Nghiệp vụ',
  "Summary"    text NOT NULL DEFAULT '',
  "Content"    text NOT NULL,
  "Tags"       text[] NOT NULL DEFAULT '{}',
  "IsPinned"   boolean NOT NULL DEFAULT false,
  "AuthorId"   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  "AuthorName" text NOT NULL DEFAULT '',
  "CreatedAt"  timestamptz NOT NULL DEFAULT now(),
  "UpdatedAt"  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public."BlogPosts" IS
  'Blog nghiệp vụ nội bộ trong phân hệ Tra cứu; mọi người dùng đã đăng nhập có thể đọc và đăng bài.';

CREATE OR REPLACE FUNCTION public.blog_posts_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."AuthorId" IS NULL THEN
      NEW."AuthorId" := auth.uid();
    END IF;
    NEW."CreatedAt" := coalesce(NEW."CreatedAt", now());
  END IF;
  NEW."UpdatedAt" := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_blog_posts_stamp ON public."BlogPosts";
CREATE TRIGGER trg_blog_posts_stamp
  BEFORE INSERT OR UPDATE ON public."BlogPosts"
  FOR EACH ROW EXECUTE FUNCTION public.blog_posts_stamp();

GRANT SELECT, INSERT, UPDATE, DELETE ON public."BlogPosts" TO authenticated, service_role;
REVOKE ALL ON public."BlogPosts" FROM anon;

ALTER TABLE public."BlogPosts" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "blog_posts_select" ON public."BlogPosts";
CREATE POLICY "blog_posts_select" ON public."BlogPosts"
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "blog_posts_insert" ON public."BlogPosts";
CREATE POLICY "blog_posts_insert" ON public."BlogPosts"
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND ("AuthorId" IS NULL OR "AuthorId" = auth.uid()));

DROP POLICY IF EXISTS "blog_posts_update" ON public."BlogPosts";
CREATE POLICY "blog_posts_update" ON public."BlogPosts"
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR "AuthorId" = auth.uid())
  WITH CHECK (public.is_admin() OR "AuthorId" = auth.uid());

DROP POLICY IF EXISTS "blog_posts_delete" ON public."BlogPosts";
CREATE POLICY "blog_posts_delete" ON public."BlogPosts"
  FOR DELETE TO authenticated
  USING (public.is_admin() OR "AuthorId" = auth.uid());

INSERT INTO public."BlogPosts" (
  "Slug", "Title", "Category", "Summary", "Content", "Tags", "IsPinned", "AuthorName", "CreatedAt", "UpdatedAt"
) VALUES (
  'doi-soat-quy-che-bao-dam-192-2026-qd-hdqt',
  'Đối soát toàn diện tiến trình cải cách Chính sách Bảo đảm tín dụng (QĐ 192/2026/QĐ-HĐQT)',
  'Chính sách TSBĐ',
  'Báo cáo đối soát & phân tích chuyên sâu giữa Quy chế Bảo đảm mới QĐ 192/2026/QĐ-HĐQT (hiệu lực 01/09/2026) với QĐ 57/2023, QĐ 83/2024, QĐ 104/2025 và QĐ 1692/2025/QĐ-TGĐ: Ma trận 37 điều, 27 thay đổi cốt lõi, khung LTV Nhóm 1–6 và 6 lưu ý tác nghiệp.',
  $$> **Kết luận đối soát then chốt:** Quyết định **192/2026/QĐ-HĐQT** đánh dấu sự **"nhất thể hóa"** toàn diện thể chế bảo đảm tại Vietbank. Hai nhánh văn bản riêng biệt trước đây (Nhánh 1: Quy chế nhận TSBĐ [QĐ 57/2023 & QĐ 104/2025]; Nhánh 2: Quy chế bảo đảm thực hiện nghĩa vụ [QĐ 83/2024]) đã được tích hợp trọn vẹn thành **01 văn bản duy nhất gồm 6 Chương, 37 Điều**; bãi bỏ toàn bộ các thủ tục trình chủ trương rườm rà; xóa bỏ cơ chế hạ bậc dự án liên kết; và phân cấp toàn bộ danh mục kỹ thuật cho Tổng Giám đốc điều hành theo **QĐ 1692/2025/QĐ-TGĐ**.

- **Hệ thống văn bản đối soát:** QĐ 192/2026/QĐ-HĐQT (Mới - Có hiệu lực) · QĐ 57/2023, QĐ 83/2024, QĐ 104/2025 (Hết hiệu lực) · QĐ 1692/2025/QĐ-TGĐ (Phân cấp điều hành)
- **Mốc hiệu lực chuyển tiếp:** **01/09/2026** (Áp dụng toàn diện cho hợp đồng mới & các sửa đổi, bổ sung hợp đồng cũ)
- **Phạm vi áp dụng:** Toàn hệ thống Vietbank (Hội sở, Khối QLRR, Trung tâm Định giá, ĐVKD)

## PHẦN I. HỆ THỐNG PHẢ HỆ VĂN BẢN VÀ BỐI CẢNH CẢI CÁCH BẢO ĐẢM TẠI VIETBANK

Để đánh giá chính xác các thay đổi trong chính sách quản trị TSBĐ của Vietbank, cần đặt trong bức tranh tiến trình phát triển và hoàn thiện thể chế qua 4 giai đoạn (từ năm 2023 đến 2026):

| Số hiệu văn bản | Ngày ban hành | Cơ quan ban hành | Tên văn bản & Phạm vi điều chỉnh | Tình trạng hiệu lực | Vai trò trong hệ thống |
| --- | --- | --- | --- | --- | --- |
| **QĐ 57/2023/QĐ-HĐQT** | 25/05/2023 | Hội đồng Quản trị | Ban hành **Quy chế nhận tài sản bảo đảm** (3 Chương, 30 Điều, 5 Phụ lục: 1, 2, 2A, 3, 4). | HẾT HIỆU LỰC (từ 01/09/2026) | Quy chế gốc điều chỉnh điều kiện nhận, định giá và LTV TSBĐ. |
| **QĐ 83/2024/QĐ-HĐQT** | 21/06/2024 | Hội đồng Quản trị | Ban hành **Quy chế bảo đảm thực hiện nghĩa vụ** (3 Chương, 16 Điều). Thay thế QĐ 507/2016. | HẾT HIỆU LỰC (từ 01/09/2026) | Quy chế gốc điều chỉnh biện pháp bảo đảm, đăng ký GDBĐ, quản lý, xử lý TSBĐ. |
| **QĐ 104/2025/QĐ-HĐQT** | 18/06/2025 | Hội đồng Quản trị | **Sửa đổi, bổ sung Quy chế nhận TSBĐ (QĐ 57)**: Bổ sung Điều 5a, 5b; bãi bỏ Phụ lục 2A; thay thế 4 Phụ lục. | HẾT HIỆU LỰC (từ 01/09/2026) | Bước chuyển tiếp năm 2025 nhằm giải quyết xung đột nhưng vẫn bị phân mảnh. |
| **QĐ 1692/2025/QĐ-TGĐ** | 18/06/2025 | Tổng Giám đốc | **Sửa đổi Quy định phân loại và định giá lại TSBĐ thuộc thẩm quyền TGĐ** (kèm QĐ 1623/2023). Phụ lục 1 - 11. | CÒN HIỆU LỰC (cấp điều hành) | Cơ sở kỹ thuật nghiệp vụ để TGĐ triển khai phân cấp theo Điều 37 Quy chế 192. |
| **QĐ 192/2026/QĐ-HĐQT** | 17/08/2026 | Hội đồng Quản trị | Ban hành **QUY CHẾ BẢO ĐẢM mới** (6 Chương, 37 Điều, 2 Phụ lục). Thay thế toàn bộ QĐ 57, 83, 104. | ĐANG HIỆU LỰC (từ 01/09/2026) | **Văn bản pháp quy cao nhất và duy nhất hiện nay về TSBĐ tại Vietbank.** |

### 1.1. Sự phân mảnh và trùng lặp trong giai đoạn 2023 - 2025

- **Tách rời nhân tạo quy trình quản lý tài sản:** Quy chế 57 điều chỉnh việc "Nhận tài sản" (điều kiện nhận, định giá, LTV), trong khi Quy chế 83 lại điều chỉnh "Thực hiện nghĩa vụ" (hợp đồng thế chấp, đăng ký GDBĐ, quản lý hồ sơ, giải chấp, xử lý nợ). Cán bộ tín dụng khi xử lý 01 khoản vay phải cùng lúc tra cứu 02 văn bản của HĐQT.
- **Trùng lặp và xung đột quy định:** Cả hai quy chế đều có điều khoản về nguyên tắc bảo đảm (Điều 3 QĐ 57 vs Điều 3 QĐ 83); giải thích từ ngữ (Điều 2 QĐ 57 vs Điều 2 QĐ 83); phương pháp định giá (Điều 23 QĐ 57 vs Điều 10 QĐ 83); quản lý TSBĐ (Điều 26 QĐ 57 vs Điều 13 QĐ 83). Năm 2025, QĐ 104 thêm Điều 5b về thứ tự rút TSBĐ nhưng sao chép gần nguyên vẹn Điều 3 và Điều 13 Quy chế 83.
- **Sự phức tạp của hệ thống Phụ lục:** Năm 2023, Quy chế 57 có tới 5 phụ lục (gồm Phụ lục 2A hạ bậc dự án liên kết, nhà tang lễ, lò mổ, hình dáng xấu...). Năm 2025, QĐ 104 bỏ Phụ lục 2A nhưng phân tán sang Phụ lục 1 và 2, đồng thời đóng cứng 63 tỉnh/thành tại Phụ lục 3 khiến HĐQT phải xử lý quá nhiều vấn đề tác nghiệp sự vụ.

### 1.2. Bước đột phá hợp nhất thể chế của Quyết định 192/2026/QĐ-HĐQT

1. **Hợp nhất thành 01 văn bản duy nhất:** Gộp toàn bộ từ khâu xác lập quan hệ bảo đảm, nhận tài sản, thẩm định, quản lý hồ sơ đến xử lý tài sản thành một mạch liên tục (6 Chương, 37 Điều).
2. **Bãi bỏ hoàn toàn 03 quyết định cũ:** QĐ 57/2023, QĐ 104/2025 và QĐ 83/2024 chấm dứt hiệu lực từ ngày **01/09/2026**.
3. **Phân định rõ thẩm quyền HĐQT và Ban Điều hành:** HĐQT chỉ giữ 02 Phụ lục khung cốt lõi (Phụ lục 01: Không nhận; Phụ lục 02: Khung LTV). Toàn bộ danh mục động (Hạn chế nhận, Phân loại BĐS địa bàn, Quy định mồ mả, Quy trình định giá lại) được phân cấp cho Tổng Giám đốc ban hành theo QĐ 1692/2025/QĐ-TGĐ dưới sự phê duyệt của Thường trực HĐQT.

---

## PHẦN II. MA TRẬN ÁNH XẠ ĐIỀU KHOẢN (MAPPING MATRIX) GIỮA QUY CHẾ CŨ VÀ MỚI

| Quy chế nhận TSBĐ 57/2023 & QĐ 104/2025 | Quy chế bảo đảm nghĩa vụ 83/2024 | Quy chế Bảo đảm mới 192/2026/QĐ-HĐQT | Bản chất xử lý & Cải cách |
| --- | --- | --- | --- |
| Điều 1 (Đối tượng & phạm vi) | Điều 1 (Phạm vi & đối tượng) | **Điều 1 (Phạm vi điều chỉnh & đối tượng)** | Hợp nhất phạm vi nhận TSBĐ và bảo đảm nghĩa vụ. |
| Điều 2 (Giải thích từ ngữ: 26 khoản) | Điều 2 (Giải thích từ ngữ & viết tắt) | **Điều 2 (Giải thích từ ngữ: 41 khoản)** | Gộp từ ngữ, bổ sung phân loại đất, nhà ở theo Luật 2024. |
| Điều 3 (Nguyên tắc nhận TSBĐ: 11 khoản) | Điều 3 (Nguyên tắc bảo đảm: 7 khoản) | **Điều 3 (Nguyên tắc chung: 8 khoản)** | Chuyển Bên bảo đảm sang Đ13, giải chấp sang Đ31. |
| Điều 5a (Thẩm quyền nhận TSBĐ - thêm ở 104) | Điều 3 Khoản 7 (Thẩm quyền phê duyệt) | **Điều 4 (Thẩm quyền phê duyệt nhận, định giá)** | Chuẩn hóa theo phân cấp thẩm quyền phán quyết tín dụng. |
| Phụ lục 3 (Nguyên tắc phân loại BĐS) | Chưa quy định nguyên tắc chung | **Điều 5 (Nguyên tắc phân loại TSBĐ)** | Bổ sung nguyên tắc phân loại cho TOÀN BỘ danh mục tài sản. |
| Chưa có điều khoản riêng | Điều 1 Khoản 1.b (Các biện pháp) | **Điều 6 (Các biện pháp bảo đảm)** | Cầm cố, thế chấp, ký quỹ, bảo lãnh... |
| Chưa có điều khoản riêng | Điều 7 (Phạm vi bảo đảm) | **Điều 7 (Quy định về nghĩa vụ bảo đảm)** | Nghĩa vụ hiện tại, tương lai, có điều kiện. |
| Điều 4 (Không nhận) & Điều 5 (Loại TSBĐ) | Điều 4, 5, 6 (Động sản, BĐS, HTTL) | **Điều 8 (Quy định loại TSBĐ nhận bảo đảm)** | Phân cấp Danh mục hạn chế cho TGĐ ban hành. |
| Chưa có điều khoản riêng | Điều 11 (Thủ tục nhận TSBĐ) | **Điều 9 (Quy định về thủ tục nhận TSBĐ)** | Lập văn bản theo mẫu, công chứng, đăng ký GDBĐ. |
| Chưa có điều khoản riêng | Điều 8 (Hiệu lực HĐ bảo đảm) | **Điều 10 (Hiệu lực của hợp đồng bảo đảm)** | Thời điểm công chứng, hiệu lực đối kháng bên thứ 3. |
| Chưa có điều khoản riêng | Điều 9 (Đăng ký giao dịch bảo đảm) | **Điều 11 (Hiệu lực đăng ký GDBĐ)** | Cập nhật theo Điều 45 Nghị định 99/2022/NĐ-CP. |
| Chưa có điều khoản riêng | Điều 15 (Chấm dứt biện pháp) | **Điều 12 (Chấm dứt biện pháp bảo đảm)** | Kế thừa nguyên vẹn từ Quy chế 83. |
| Rải rác tại Điều 8, 10, 11, 16, 19, 21, 22 | Chưa có điều khoản tập trung | **Điều 13 (Điều kiện đối với Bên bảo đảm)** | Gom về một mối; thêm con riêng, duyệt ngoại lệ tại Hội sở. |
| Điều 6, 7, 8 (Tiền gửi, GTCG, TPCP) | Chưa quy định chi tiết | **Điều 14, 15 (Tiền gửi, GTCG, TPCP)** | Bổ sung Tiền gửi & GTCG tại các TCTD khác. |
| Điều 9 (Vàng) | Chưa quy định chi tiết | **Điều 16 (Nhận bảo đảm đối với Vàng)** | Vàng miếng SJC lưu giữ tại kho Vietbank. |
| Điều 10 (Cổ phiếu, trái phiếu) | Chưa quy định chi tiết | **Điều 17 (Cổ phiếu, trái phiếu doanh nghiệp)** | Bãi bỏ hoàn toàn thủ tục trình chủ trương trước. |
| Điều 11, 12, 13, 14, 15 (BĐS, KCN, HTTL...) | Chưa quy định chi tiết | **Điều 18, 19, 20, 21, 22 (Bất động sản)** | Bỏ hạ bậc dự án liên kết; cập nhật bảo lãnh Luật KDBĐS. |
| Điều 16, 17 (Phương tiện vận tải) | Chưa quy định chi tiết | **Điều 23 (Phương tiện giao thông)** | Đổi tên thuật ngữ, đồng bộ Luật ATGT đường bộ. |
| Điều 18, 19 (Máy móc thiết bị) | Chưa quy định chi tiết | **Điều 24 (Máy móc thiết bị)** | Bỏ thủ tục trình chủ trương HĐTD trước thẩm định. |
| Điều 20, 21, 22 (Hàng hóa, phải thu) | Chưa quy định chi tiết | **Điều 25, 26, 27 (Hàng hóa, phải thu, TS khác)** | Bỏ thủ tục trình chủ trương HĐTDCC/HĐTD. |
| Chưa có điều khoản riêng | Điều 10 Khoản 1, 2 (Yêu cầu thẩm định) | **Điều 28 (Nguyên tắc thẩm định TSBĐ)** | Thêm quyền bề mặt, hưởng dụng; bỏ chi tiết kỹ thuật. |
| Điều 23 (Phương pháp định giá) | Điều 10 Khoản 3 (Phương pháp định giá) | **Điều 29 (Phương pháp xác định giá trị TSBĐ)** | Định giá cổ phiếu lấy giá thấp nhất giữa BQ 30 ngày & liền kề. |
| Điều 24 (Thuê tổ chức thẩm định giá) | Chưa có điều khoản riêng | **Điều 30 (Thuê Doanh nghiệp thẩm định giá)** | Trao quyền thuê ĐG độc lập cho cấp phê duyệt tín dụng. |
| Điều 26 của 57 & Điều 5b của QĐ 104 | Điều 13 (Quản lý, rút, hoán đổi TSBĐ) | **Điều 31 (Quản lý, rút, giải chấp, hoán đổi)** | Gộp nội dung, bổ sung thẩm quyền duyệt ngoại lệ Khoản 9. |
| Chưa có điều khoản riêng | Điều 12 (Mua bảo hiểm TSBĐ) | **Điều 32 (Mua bảo hiểm TSBĐ)** | Kế thừa từ Điều 12 Quy chế 83. |
| Chưa có điều khoản riêng | Điều 14 (Xử lý TSBĐ) | **Điều 33 (Xử lý tài sản bảo đảm)** | Kế thừa từ Điều 14 Quy chế 83. |
| Điều 27, 28, 29 (Khung LTV & xử lý vượt) | Chưa quy định chi tiết | **Điều 34, 35, 36 (Khung tỷ lệ LTV & xử lý)** | Quy định LTV tối đa, cảnh báo, xử lý theo Phụ lục 02. |
| Điều 30 (Điều khoản thi hành) | Điều 16 (Điều khoản thi hành) | **Điều 37 (Điều khoản thi hành & phân cấp TGĐ)** | Ủy quyền toàn diện cho TGĐ ban hành danh mục kỹ thuật. |

---

## PHẦN III. BẢNG SO SÁNH ĐỐI CHIẾU CHI TIẾT 27 NỘI DUNG THAY ĐỔI CỐT LÕI

Đối chiếu toàn diện 27 nội dung thay đổi theo Tóm tắt của Khối QLRR, đối chiếu với cả Quy chế 57, Quy chế 83, QĐ 104 và QĐ 1692:

| STT | Điều khoản / Nội dung | Quy định cũ (QĐ 57/2023, QĐ 83/2024, QĐ 104/2025) | Quy chế mới (QĐ 192/2026/QĐ-HĐQT) | Tác động & Cải cách |
| --- | --- | --- | --- | --- |
| 1 | **Điều 2: Diễn giải từ ngữ** | Tách rời tại Điều 2 Quy chế 57 (26 khoản) và Điều 2 Quy chế 83. Định nghĩa đất đai, nhà ở dựa trên các luật cũ trước 2024. | Hợp nhất thành Điều 2 với 41 khoản. Cập nhật khái niệm đất nông nghiệp/phi nông nghiệp theo Luật Đất đai 2024; nhà ở theo Luật Nhà ở 2023, Luật KDBĐS 2023; quyền bề mặt, quyền hưởng dụng. | **CẬP NHẬT LUẬT:** Chuẩn hóa thuật ngữ pháp lý toàn hệ thống. |
| 2 | **Điều 3: Nguyên tắc chung nhận TSBĐ** | Phân tán tại Điều 3 Quy chế 57 (11 khoản) và Điều 3 Quy chế 83 (7 khoản); chứa cả điều kiện Bên bảo đảm và thứ tự giải chấp. | Tích hợp nguyên tắc chung tại Điều 3 (8 khoản). Chuyển điều kiện Bên bảo đảm sang Điều 13; Chuyển nguyên tắc giải chấp, hoán đổi sang Điều 31. | **TINH GỌN:** Cấu trúc mạch lạc, tránh phân tán quy định. |
| 3 | **Điều 5: Nguyên tắc phân loại tài sản** | Chưa có nguyên tắc phân loại chung cho toàn bộ danh mục tài sản (trước đây chỉ có tiêu chí phân loại riêng đối với BĐS). | Bổ sung nguyên tắc phân loại cho TOÀN BỘ TSBĐ: dựa trên thanh khoản, mức độ biến động giá, khả năng quản lý. Phân chia 4 loại (Loại 1 đến Loại 4). | **BỔ SUNG MỚI:** Thiết lập khung phương pháp luận xếp loại TSBĐ toàn diện. |
| 4 | **Điều 8: Thẩm quyền ban hành danh mục TSBĐ** | Phụ lục 1 (không nhận) và Phụ lục 2 (hạn chế nhận) do HĐQT ban hành cứng kèm Quy chế 57 và QĐ 104. | HĐQT chỉ ban hành Phụ lục 01. Giao TT.HĐQT phê duyệt và TGĐ ban hành Danh mục TSBĐ không nhận theo khẩu vị rủi ro và Danh mục hạn chế nhận từng thời kỳ. | **PHÂN CẤP:** Linh hoạt thích ứng với thị trường, không xơ cứng chính sách. |
| 5 | **Điều 8 & Điều 23: Thuật ngữ phương tiện** | Dùng thuật ngữ "Phương tiện vận tải" (Quy chế 57, QĐ 104, QĐ 1692). | Sửa đổi thành "Phương tiện giao thông" (gồm đường bộ, đường thủy, đường sắt, hàng không). | **CHUẨN HÓA:** Thống nhất với Luật Giao thông đường bộ và đăng kiểm. |
| 6 | **Điều 11: Đăng ký thay đổi biện pháp bảo đảm** | Khoản 3 Điều 9 Quy chế 83: Mọi nội dung thay đổi chỉ có hiệu lực từ thời điểm cơ quan đăng ký ghi vào sổ/CSDL. | Cập nhật theo Nghị định 99/2022/NĐ-CP: Việc đăng ký thay đổi không làm thay đổi/chấm dứt hiệu lực đã có, trừ trường hợp bổ sung TSBĐ, bổ sung nghĩa vụ hoặc sai sót số khung do lỗi người nộp. | **AN TOÀN PHÁP LÝ:** Bảo vệ thứ tự ưu tiên thanh toán của ngân hàng. |
| 7 | **Điều 13: Mối quan hệ Bên bảo đảm cá nhân** | Quy chế 57 Điều 8: Liệt kê người thân ruột thịt. Chưa quy định rõ con riêng của vợ/chồng hoặc con ruột đồng sở hữu. Chưa rõ cấp duyệt ngoại lệ. | Bổ sung rõ: Con ruột là đồng sở hữu TSBĐ; Con riêng của vợ/chồng khách hàng. Bổ sung Khoản 8: Cấp phê duyệt tín dụng từ Ban Tín dụng Hội sở trở lên có thẩm quyền duyệt ngoại lệ. | **NỚI LỎNG:** Tháo gỡ vướng mắc cho vay cá nhân, xác lập rõ thẩm quyền ngoại lệ. |
| 8 | **Điều 15: Tiền gửi & GTCG nhận bảo đảm** | Điều 7, 8 Quy chế 57 chỉ quy định Tiền gửi tại Vietbank, GTCG do Vietbank phát hành, Trái phiếu Chính phủ. | Bổ sung nhận bảo đảm: Tiền gửi tại TCTD khác; Giấy tờ có giá do TCTD khác phát hành (NHTM Nhà nước, NHTMCP, chi nhánh ngân hàng nước ngoài...). | **MỞ RỘNG SP:** Cho phép cho vay cầm cố sổ tiết kiệm/GTCG liên ngân hàng. |
| 9 | **Điều 17: Cổ phiếu niêm yết, UPCoM, OTC** | Cổ phiếu niêm yết bên thứ ba phải trình HĐTD thông qua chủ trương (Đ10 QĐ 57). Cổ phiếu UPCoM, OTC phải trình HĐTDCC/HĐTD chủ trương trước khi thẩm định. | Bãi bỏ hoàn toàn việc trình chủ trương trước. Cổ phiếu UPCoM/OTC xếp vào nhóm TSBĐ hạn chế nhận và kiểm soát bằng LTV. Bỏ quy định hạn chế nhận cổ phiếu DN phát hành. | **CẮT GIẢM THỦ TỤC:** Bỏ khâu trung gian, rút ngắn thời gian xử lý hồ sơ. |
| 10 | **Điều 18: BĐS đã sang tên nhưng chủ cũ cư trú** | Khoản 1 Điều 11 Quy chế 57 bắt buộc: Cam kết nhận đủ tiền của chủ cũ, biên bản bàn giao nhà, hợp đồng cho ở nhờ... | Không quy định cứng nhắc các biểu mẫu giấy tờ này trong Quy chế HĐQT. Giao TGĐ quy định chi tiết theo từng thời kỳ. | **TINH GIẢN:** Giảm thủ tục hành chính tại cấp HĐQT. |
| 11 | **Bảng phân loại 63 Tỉnh/Thành đô thị hóa** | Khoản 3 Điều 11 Quy chế 57 và Phụ lục 3 quy định cứng bảng 63 tỉnh/thành chia 4 nhóm (Nhóm 1 đến Nhóm 4). | Bãi bỏ bảng phân loại 63 tỉnh thành cứng tại văn bản HĐQT. Đưa nguyên tắc chung vào Điều 5 và giao TGĐ ban hành chi tiết địa bàn (QĐ 1692). | **LINH HOẠT:** Phân cấp Ban Điều hành cập nhật theo tốc độ đô thị hóa. |
| 12 | **Điều 20: Thế chấp nhà ở dự án hình thành tương lai** | Khoản 3 Điều 13 Quy chế 57: Bắt buộc phải có văn bản cam kết bảo lãnh nghĩa vụ tài chính của Chủ đầu tư do NHTM phát hành (áp dụng cho mọi trường hợp). | Chỉ yêu cầu văn bản cam kết bảo lãnh của NHTM trong trường hợp "Bên mua lựa chọn có bảo lãnh khi ký HĐMB". Thẩm quyền duyệt ngoại lệ Biên bản 3 bên giao Cấp duyệt tín dụng. | **ĐỘT PHÁ:** Khớp Điều 26 Luật Kinh doanh BĐS 2023, gỡ điểm nghẽn dự án CĐT. |
| 13 | **Điều 28: Nguyên tắc thẩm định TSBĐ** | Khoản 1, 2 Điều 10 Quy chế 83: Liệt kê dàn trải chi tiết kỹ thuật thẩm định (tên, mã hiệu, hao mòn, máy móc, thời hạn...). | Tập trung thẩm định pháp lý: quyền sở hữu, sử dụng, định đoạt, quyền bề mặt, quyền hưởng dụng và khả năng thu hồi nợ. Chi tiết kỹ thuật giao TGĐ hướng dẫn. | **CHUẨN HÓA:** Tập trung vào an toàn pháp lý và khả năng thanh khoản. |
| 14 | **Điều 29: Phương pháp xác định giá trị TSBĐ** | Khoản 3 Điều 10 Quy chế 83: Phương pháp thông lệ quốc tế phải được Bộ Tài chính chấp thuận trước khi áp dụng. | Áp dụng các phương pháp định giá theo quy định pháp luật cho Doanh nghiệp TĐG và quy định của TGĐ ban hành từng thời kỳ. | **CẬP NHẬT:** Đồng bộ Luật Giá mới, bỏ thủ tục chấp thuận riêng của Bộ TC. |
| 15 | **Điều 29: Phương pháp định giá Cổ phiếu niêm yết** | Điều 23 Quy chế 57: Áp dụng giá khớp lệnh ngày giao dịch trước liền kề hoặc giao dịch phát sinh gần nhất. | Áp dụng **GIÁ THẤP NHẤT** giữa: (i) Giá bình quân 30 ngày trước liền kề và giá ngày trước liền kề; HOẶC (ii) Giá bình quân 30 ngày gần nhất và giá ngày gần nhất. | **SIẾT CHẶT RỦI RO:** Chống hiện tượng đẩy giá ảo, thổi giá trong phiên. |
| 16 | **Điều 30: Thuê Doanh nghiệp thẩm định giá ngoài** | Điều 24 Quy chế 57: Thuê khi phải định giá độc lập để trích lập DPRR. Trường hợp khác do TGĐ quyết định. | Bổ sung: Với tài sản phức tạp, khó xác định giá trị thì HĐĐGTS, TGĐ, Cấp phê duyệt cấp tín dụng được quyền quyết định thuê Doanh nghiệp TĐG độc lập. | **CHỦ ĐỘNG:** Trao quyền cho cấp phê duyệt tín dụng khi gặp tài sản phức tạp. |
| 17 | **Điều 31: Quản lý, giải chấp, hoán đổi TSBĐ** | Điều 13 Quy chế 83 và Điều 5b QĐ 104: Quy định cứng thứ tự rút TSBĐ: Chưa hoàn tất → Đã nhận; Bên thứ 3 → Của KH; Rủi ro cao → Thấp. | Kế thừa thứ tự ưu tiên, bổ sung Khoản 9: Cho phép Cấp phê duyệt tín dụng duyệt **NGOẠI LỆ** thứ tự giải chấp/hoán đổi nếu TSBĐ còn lại vẫn trong hạn mức thẩm quyền của cấp đó. | **CƠ CHẾ NGOẠI LỆ:** Thẩm quyền đi đôi với trách nhiệm quản trị rủi ro. |
| 18 | **Điều chỉnh chung về bố cục văn bản** | Nội dung quản lý TSBĐ và giải chấp phân tán tại nhiều văn bản (QĐ 57, QĐ 83, QĐ 104). | Gộp toàn bộ nội dung quản lý, lưu giữ hồ sơ, kiểm tra thực địa, giải chấp, hoán đổi TSBĐ vào Điều 31 Quy chế 192. | **ĐỒNG BỘ:** Dễ áp dụng cho cán bộ quản lý tín dụng và hỗ trợ tín dụng. |
| 19 | **Mối quan hệ chủ sở hữu TSBĐ với khách hàng** | Quy định rải rác điều kiện chủ sở hữu tại từng loại tài sản (Đ8, 10, 11, 16, 19, 21, 22 Quy chế 57). | Gom toàn bộ điều kiện về Bên bảo đảm về một đầu mối thống nhất tại Điều 13. | **THỐNG NHẤT:** Không bị mâu thuẫn giữa các loại TSBĐ. |
| 20 | **Thủ tục trình chủ trương trước khi thẩm định** | Bắt buộc trình chủ trương trước đối với cổ phiếu OTC/UPCoM (Đ10), máy móc (Đ19), hàng hóa (Đ22) tại Quy chế 57. | **BÃI BỎ HOÀN TOÀN** việc trình chủ trương trước đối với các loại TSBĐ. | **ĐỘT PHÁ:** Rút ngắn tối đa quy trình xử lý khoản vay tại ĐVKD. |
| 21 | **Phụ lục 2: Danh mục TSBĐ hạn chế nhận** | Ban hành kèm Quy chế HĐQT (Phụ lục 2 của QĐ 57 và QĐ 104 gồm 16–17 nhóm rủi ro, đường vào, diện tích...). | Bãi bỏ Phụ lục 2 ở cấp HĐQT. Chuyển giao toàn bộ cho Tổng Giám đốc ban hành theo từng thời kỳ (theo QĐ 1692/2025/QĐ-TGĐ). | **PHÂN CẤP:** Ban Điều hành chủ động điều chỉnh tiêu chí theo thực tiễn. |
| 22 | **Phụ lục 01: Nhóm TSBĐ không nhận theo luật** | Trước đây (Phụ lục 1 QĐ 57 & 104) chỉ liệt kê 39 trường hợp đơn lẻ không nhận bảo đảm. | Bổ sung Mục A: Quy định chung về TSBĐ không nhận theo luật (không có quyền sở hữu hợp pháp, đang tranh chấp kê biên, dự trữ quốc gia, DN giải thể...). | **CHẶT CHẼ:** Tách bạch rõ giữa "Luật cấm" và "Khẩu vị rủi ro Vietbank". |
| 23 | **Phụ lục 01 Mục 29: Đất lúa, NTTS không lối vào** | Quy chế cũ quy định đất không có lối vào thì không nhận, dẫn chiếu phức tạp sang Phụ lục 2 hạn chế nhận. | Quy định trực tiếp tại Phụ lục 01: Đất lúa/NTTS không bắt buộc có đường trên sổ, nhận bảo đảm và xếp Hạn chế nếu thực tế có bờ đê/bờ ruộng/kênh và rõ ranh giới bờ thửa. | **THÁO GỠ:** Mở rộng nhận TSBĐ đất nông nghiệp miền Tây Nam Bộ. |
| 24 | **Phụ lục 01 Mục 41: Quyền từ HĐMB nhà ở liên kết** | Phụ lục 2A (QĐ 57) và Phụ lục 1 (QĐ 104): Dự án liên kết bị HẠ 1 BẬC xếp loại TSBĐ. Dự án không liên kết xếp loại không nhận. | Dự án liên kết với Vietbank: **PHÂN LOẠI NHƯ CÁC BĐS KHÁC (KHÔNG BỊ HẠ BẬC NỮA)**. Dự án không liên kết trong danh mục TGĐ ban hành vẫn được nhận. | **ĐỘT PHÁ:** Tăng sức cạnh tranh vượt trội cho gói vay mua nhà dự án. |
| 25 | **Phụ lục 01: Footnote phân loại kết cấu công trình** | Quy định cũ chưa phân loại chi tiết giữa kiên cố, hợp khối, bán kiên cố, không kiên cố. | Chuẩn hóa footnote: Định nghĩa rõ công trình 1 tầng có gác lửng BTCT; công trình >1 tầng; bán kiên cố (2/3 kết cấu chính); không kiên cố (mái che, lán trại...). | **KỸ THUẬT:** Thống nhất định nghĩa giữa Thẩm định giá và Đơn vị KD. |
| 26 | **Phụ lục 02: LTV Phương tiện giao thông đường bộ mới** | Phụ lục 4 QĐ 57/104: LTV tối đa theo sản phẩm; nếu sản phẩm không quy định thì do TGĐ ban hành nhưng không quá 70%. | Quy định chuẩn: (a) Tối đa 70%; (b) Áp dụng LTV khác theo LTV của sản phẩm/chương trình tín dụng cụ thể đã được TT.HĐQT thông qua. | **THỐNG NHẤT:** Đồng bộ chặt chẽ giữa Quy chế Bảo đảm và gói sản phẩm xe. |
| 27 | **Phụ lục 02: LTV Máy móc thiết bị, khoản phải thu** | Phụ lục 4 QĐ 57/104: LTV tối đa theo sản phẩm; nếu không quy định thì do TGĐ ban hành không quá 50%. | Quy định chuẩn: (a) Tối đa 50%; (b) Áp dụng LTV khác theo LTV của sản phẩm/chương trình đã được TT.HĐQT thông qua. | **KIỂM SOÁT TRẦN:** Giữ trần an toàn vốn cho tài sản rủi ro hao mòn nhanh. |

---

## PHẦN IV. LỊCH SỬ TIẾN HÓA CỦA CÁC PHỤ LỤC & VAI TRÒ CỦA QUYẾT ĐỊNH 1692/2025/QĐ-TGĐ

### 4.1. Sự thay đổi cơ cấu Phụ lục từ QĐ 57 (2023) đến QĐ 192 (2026)

- **Năm 2023 (Quy chế 57):** HĐQT ban hành 05 Phụ lục rất cồng kềnh: Phụ lục 1 (39 trường hợp không nhận); Phụ lục 2 (diện tích/đường vào/mặt tiền & 17 nhóm rủi ro); Phụ lục 2A (8 trường hợp hạ bậc); Phụ lục 3 (63 tỉnh/thành); Phụ lục 4 (16 dòng LTV).
- **Năm 2025 (QĐ 104):** Bỏ Phụ lục 2A, chuyển vào Phụ lục 1 & 2 nhưng Phụ lục 2, 3 vẫn do HĐQT ban hành; TGĐ ban hành QĐ 1692/2025/QĐ-TGĐ (Phụ lục 1–11) gây song trùng giữa HĐQT và TGĐ.
- **Năm 2026 (QĐ 192):** HĐQT chỉ ban hành trực tiếp **02 Phụ lục khung**: **Phụ lục 01** (Danh mục TSBĐ không nhận bảo đảm: 44 trường hợp chia 4 Mục A, B, C, D) và **Phụ lục 02** (Khung tỷ lệ LTV Nhóm 1–6). Bãi bỏ hoàn toàn Phụ lục 2 và Phụ lục 3 ở cấp HĐQT.

### 4.2. Vai trò của Quyết định 1692/2025/QĐ-TGĐ trong cơ chế phân cấp mới (Khoản 2 Điều 37)

1. **Danh mục TSBĐ hạn chế nhận từng thời kỳ (Phụ lục 2 QĐ 1692):** Diện tích ≥ 15m², đường vào ≥ 1m tại Hà Nội và ≥ 1,5m tại các tỉnh khác, mặt tiền ≥ 2,5m – 2,8m, mặt tiền đường thủy miền Tây ≥ 15m; 16 trường hợp rủi ro (người bảo đảm > 85 tuổi, chung cư cũ > 30 năm, hụt diện tích > 10%, xe cũ...).
2. **Phân loại BĐS chi tiết 4 vùng miền (Phụ lục 3–6 QĐ 1692):** Miền Bắc (28 tỉnh/thành), Miền Trung (13 tỉnh/thành), HCM & Ven Sài Gòn (9 tỉnh/thành), Miền Tây (13 tỉnh/thành).
3. **Phân loại BĐS trên đất có mộ hoặc gần mộ (Phụ lục 7 QĐ 1692):** 6 trường hợp chi tiết về khoảng cách, số lượng mộ, vị trí tiếp giáp.
4. **Quy định và hướng dẫn định giá lại TSBĐ (Phụ lục 11 QĐ 1692):** BĐS ≤ 3 tỷ định giá lại **24 tháng/lần**, BĐS > 3 tỷ là **12 tháng/lần**; bắt buộc lưu tọa độ Google Maps khi đi khảo sát thực địa.

---

## PHẦN V. SO SÁNH KHUNG TỶ LỆ LTV QUA CÁC THỜI KỲ (QĐ 57 - QĐ 104 - QĐ 192)

| Nhóm | Loại tài sản bảo đảm | Quy chế 57 (2023) | QĐ 104 (2025) | Quy chế 192 (2026 - Mới nhất) |
| --- | --- | --- | --- | --- |
| **Nhóm 1** | Tiền gửi Vietbank cùng loại tiền | 100% | 100% | **100%** (Không áp LTV cảnh báo/xử lý) |
| **Nhóm 1** | Tiền gửi Vietbank khác loại tiền | 95% | 95% | **95%** (Cảnh báo 98%, Xử lý 100%) |
| **Nhóm 1** | Trái phiếu Chính phủ | 90% | 90% | **90%** (Cảnh báo 95%, Xử lý 100%) |
| **Nhóm 1** | Tiền gửi TCTD khác / Vàng SJC | 90% / 85% | 90% / 85% | **90% / 85%** (Cảnh báo 95%/90%) |
| **Nhóm 2** | BĐS Loại 1: Đô thị lớn, mặt tiền tốt | 80% | 80% | **80%** (Cảnh báo 95%, Xử lý 100%) |
| **Nhóm 2** | BĐS Loại 2: Đô thị vừa, ngõ ≥ 3m | 70% | 70% | **70%** (Cảnh báo 90%, Xử lý 100%) |
| **Nhóm 2** | BĐS Loại 3: Đô thị nhỏ, ngõ ≥ 1.5m | 60% | 60% | **60%** (Cảnh báo 85%, Xử lý 100%) |
| **Nhóm 3** | BĐS Loại 4: Nông thôn, miền núi, đất nông nghiệp | 55% | 55% | **55%** (Cảnh báo 80%, Xử lý 100%) |
| **Nhóm 3** | BĐS Hạn chế nhận bảo đảm | 50% | 50% | **50%** (Cảnh báo 70%, Xử lý 90%) |
| **Nhóm 4** | Phương tiện giao thông đường bộ mới | Theo SP / ≤ 70% | Theo SP / ≤ 70% | **Tối đa 70%** (Khác: TT.HĐQT duyệt gói SP) |
| **Nhóm 4** | Phương tiện GTĐB đã qua sử dụng | ≤ 65% | ≤ 65% | **65%** (Cảnh báo 70%, Xử lý 90%) |
| **Nhóm 4** | Phương tiện GTĐB loại hạn chế | 50% | 50% | **50%** (Cảnh báo 70%, Xử lý 90%) |
| **Nhóm 5** | Cổ phiếu, trái phiếu niêm yết, UPCoM, OTC | Theo QĐ TGĐ | Theo QĐ TGĐ | **Theo QĐ TGĐ** (Xử lý 100%) |
| **Nhóm 6** | Máy móc thiết bị, khoản phải thu, hàng tồn kho | Theo SP / ≤ 50% | Theo SP / ≤ 50% | **Tối đa 50%** (Khác: TT.HĐQT duyệt gói SP) |

---

## PHẦN VI. SÁU LƯU Ý TÁC NGHIỆP CỐT LÕI DÀNH CHO CẤP QUẢN LÝ VÀ ĐƠN VỊ KINH DOANH

1. **Thẩm quyền phê duyệt ngoại lệ tập trung tại Hội sở (Điều 13 & Điều 31):**
   - *Ngoại lệ Bên bảo đảm:* Chỉ duy nhất từ **Ban Tín dụng tại Hội sở trở lên** mới có quyền phê duyệt ngoại lệ về mối quan hệ Bên bảo đảm (Điều 13 Khoản 8). Chi nhánh, ĐVKD không tự ý nới lỏng.
   - *Ngoại lệ thứ tự giải chấp / hoán đổi (Điều 31 Khoản 9):* Cấp phê duyệt tín dụng được phép rút TSBĐ không theo thứ tự ưu tiên nhưng bắt buộc TSBĐ còn lại vẫn bảo đảm đủ dư nợ, trong hạn mức thẩm quyền cấp đó và không phát sinh ngoại lệ mới.
2. **Nới lỏng đột phá cho dự án nhà ở liên kết (Phụ lục 01 Mục 41):** Xóa bỏ quy định "hạ 1 bậc xếp loại" (trước đây mất 10% LTV). Quyền phát sinh từ HĐMB dự án liên kết được áp LTV tới **70% – 80%** như BĐS thông thường.
3. **Bảo lãnh HĐMB nhà ở tương lai theo Luật KDBĐS 2023 (Điều 20):** Không còn bắt buộc 100% phải có bảo lãnh NHTM. Hồ sơ nhận thế chấp chỉ bắt buộc có cam kết bảo lãnh nếu trong HĐMB các bên thỏa thuận có bảo lãnh; ngoại lệ Biên bản 3 bên do Cấp duyệt tín dụng quyết định trên cơ sở tham vấn Ban Pháp chế.
4. **Công thức mới định giá cổ phiếu niêm yết chống thao túng giá (Điều 29):** Lấy **GIÁ THẤP NHẤT** giữa (i) Giá bình quân 30 ngày trước liền kề và giá ngày trước liền kề; HOẶC (ii) Giá bình quân 30 ngày gần nhất và giá ngày gần nhất. Phải trích xuất bảng lịch sử giá 30 ngày từ HOSE/HNX lưu hồ sơ.
5. **Chu kỳ định giá lại TSBĐ và định vị Google Maps (QĐ 1692):**
   - BĐS ≤ 3 tỷ: tối thiểu **24 tháng/lần**; BĐS > 3 tỷ: tối thiểu **12 tháng/lần** (nếu nợ từ Nhóm 2 trở lên, Phòng Định giá Hội sở trực tiếp thẩm định lại).
   - Phương tiện giao thông, MMTB: tối thiểu **06 tháng/lần**. Hàng hóa: **01 tháng/lần**. Tiền gửi, GTCG, vàng: **Hàng ngày**.
   - Kiểm tra thực địa bắt buộc lưu tọa độ Google Maps, chụp hình đường vào/mặt tiền/hiện trạng và khảo sát yếu tố tâm linh/mồ mả bán kính ≤ 20m.
6. **Quy tắc chuyển tiếp hợp đồng bảo đảm cũ (Điều 37 Khoản 5):** HĐ thế chấp/cầm cố ký hợp pháp trước **01/09/2026** tiếp tục giữ hiệu lực; nhưng khi phát sinh bất kỳ sửa đổi, bổ sung nào thì toàn bộ nội dung sửa đổi, bổ sung đó **bắt buộc áp dụng toàn diện** theo QĐ 192/2026/QĐ-HĐQT.

---

## PHẦN VII. KẾT LUẬN VÀ LỘ TRÌNH TRIỂN KHAI CHO TOÀN HỆ THỐNG

- **Khối Quản lý Rủi ro & Ban Pháp chế:** Hoàn tất chuẩn hóa bộ mẫu biểu HĐ thế chấp, cầm cố, văn bản sửa đổi bổ sung, Biên bản 3 bên; rà soát cập nhật QĐ 1692/2025/QĐ-TGĐ vận hành liền mạch với Quy chế 192.
- **Các Đơn vị Kinh doanh (Chi nhánh, PGD, TTKD):** Chấm dứt lập tờ trình xin chủ trương đối với cổ phiếu UPCoM/OTC, MMTB, TSBĐ bên thứ ba; đẩy mạnh gói cho vay mua nhà dự án liên kết LTV 70%–80%; thiết lập theo dõi chu kỳ định giá lại (12/24 tháng) và lưu tọa độ Google Maps khi kiểm tra thực địa.$$,
  ARRAY['QĐ 192/2026', 'TSBĐ', 'LTV', 'QĐ 1692/2025', 'QLRRTD'],
  true,
  'Khối Quản lý Rủi ro · Phòng QLRRTD',
  TIMESTAMPTZ '2026-09-01T08:00:00Z',
  TIMESTAMPTZ '2026-09-01T08:00:00Z'
) ON CONFLICT ("Slug") DO NOTHING;

COMMIT;
