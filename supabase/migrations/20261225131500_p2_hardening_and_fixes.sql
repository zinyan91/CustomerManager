BEGIN;

SET LOCAL lock_timeout = '5s';

-- =====================================================================
-- 1. Med 8: record_pledge_repayment khóa sổ tiết kiệm đang mở và chặn
--    đóng sổ còn cầm cố cho khoản vay khác chưa tất toán
-- =====================================================================
CREATE OR REPLACE FUNCTION public.record_pledge_repayment(
  p_loan_id bigint,
  p_repayment jsonb,
  p_book_closing_interest numeric
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_loan        record;
  v_book        record;
  v_kind        text    := p_repayment->>'Kind';
  v_date        date    := (p_repayment->>'RepaymentDate')::date;
  v_principal   numeric := coalesce((p_repayment->>'PrincipalPaid')::numeric, 0);
  v_book_id     bigint  := nullif(p_repayment->>'OffsetSavingsBookId', '')::bigint;
  v_outstanding numeric;
  v_last        date;
  v_id          bigint;
BEGIN
  SELECT * INTO v_loan FROM public."PledgeLoans" WHERE "Id" = p_loan_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy khoản vay %', p_loan_id;
  END IF;
  IF v_loan."IsClosed" THEN
    RAISE EXCEPTION 'Khoản vay đã tất toán';
  END IF;

  SELECT v_loan."Amount" - coalesce(sum("PrincipalPaid"), 0),
         greatest(v_loan."DisbursementDate", max("RepaymentDate"))
    INTO v_outstanding, v_last
    FROM public."PledgeLoanRepayments"
   WHERE "PledgeLoanId" = p_loan_id;

  IF v_kind = 'due' THEN
    v_date := v_loan."DueDate";
  END IF;
  IF v_date IS NULL OR v_date < v_last THEN
    RAISE EXCEPTION 'Ngày trả phải từ ngày % trở đi', v_last;
  END IF;

  IF v_kind = 'partial' THEN
    IF v_principal <= 0 OR v_principal >= v_outstanding THEN
      RAISE EXCEPTION 'Gốc trả trước một phần phải lớn hơn 0 và nhỏ hơn dư nợ (%)', v_outstanding;
    END IF;
  ELSIF v_principal <> v_outstanding THEN
    RAISE EXCEPTION 'Tất toán khoản vay phải trả hết dư nợ (%)', v_outstanding;
  END IF;

  IF v_kind = 'offset' THEN
    IF v_book_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public."PledgeLoanSavingsBooks"
       WHERE "PledgeLoanId" = p_loan_id
         AND "SavingsBookId" = v_book_id
         AND "ReleasedDate" IS NULL
    ) THEN
      RAISE EXCEPTION 'Sổ tất toán để cấn trừ phải là sổ đang bảo đảm cho khoản vay';
    END IF;

    SELECT "Id", "IsClosed" INTO v_book
      FROM public."SavingsBooks"
     WHERE "Id" = v_book_id
     FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Không tìm thấy sổ tiết kiệm %', v_book_id;
    END IF;
    IF v_book."IsClosed" THEN
      RAISE EXCEPTION 'Sổ đã tất toán, không cấn trừ lần nữa được';
    END IF;

    IF EXISTS (
      SELECT 1
        FROM public."PledgeLoanSavingsBooks" pls
        JOIN public."PledgeLoans" pl ON pl."Id" = pls."PledgeLoanId"
       WHERE pls."SavingsBookId" = v_book_id
         AND pls."PledgeLoanId" <> p_loan_id
         AND pls."ReleasedDate" IS NULL
         AND NOT pl."IsClosed"
    ) THEN
      RAISE EXCEPTION 'Sổ tiết kiệm đang cầm cố cho khoản vay khác chưa tất toán, không thể đóng sổ để cấn trừ';
    END IF;
  END IF;

  INSERT INTO public."PledgeLoanRepayments" (
    "PledgeLoanId", "RepaymentDate", "Kind", "PrincipalPaid",
    "InterestPaid", "PenaltyPaid", "OffsetSavingsBookId", "Note"
  )
  VALUES (
    p_loan_id, v_date, v_kind, v_principal,
    coalesce((p_repayment->>'InterestPaid')::numeric, 0),
    coalesce((p_repayment->>'PenaltyPaid')::numeric, 0),
    v_book_id, p_repayment->>'Note'
  )
  RETURNING "Id" INTO v_id;

  IF v_kind <> 'partial' THEN
    UPDATE public."PledgeLoans"
       SET "IsClosed" = true, "ClosedDate" = v_date, "ClosedHow" = v_kind
     WHERE "Id" = p_loan_id;
    UPDATE public."PledgeLoanSavingsBooks"
       SET "ReleasedDate" = v_date
     WHERE "PledgeLoanId" = p_loan_id AND "ReleasedDate" IS NULL;
  END IF;

  IF v_kind = 'offset' THEN
    UPDATE public."SavingsBooks"
       SET "IsClosed" = true, "ClosedDate" = v_date, "ClosingInterest" = p_book_closing_interest
     WHERE "Id" = v_book_id;
  END IF;

  RETURN v_id;
END;
$fn$;

REVOKE ALL ON FUNCTION public.record_pledge_repayment(bigint, jsonb, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_pledge_repayment(bigint, jsonb, numeric) TO authenticated, service_role;

-- =====================================================================
-- 2. Med 9 DB: Chặn cập nhật ContractNumber trên CardDirectory đã đóng
-- =====================================================================
DROP POLICY IF EXISTS card_directory_number_write ON public."CardDirectory";
CREATE POLICY card_directory_number_write ON public."CardDirectory"
  FOR UPDATE TO authenticated
  USING (
    NOT "IsClosed"
    AND (
      (SELECT public.is_admin())
      OR EXISTS (
        SELECT 1 FROM public."Customers" c
        WHERE c."OwnerId" = (SELECT auth.uid())
          AND ltrim(btrim(c."CifKh"), '0') = "CardDirectory"."Cif"
      )
    )
  )
  WITH CHECK (
    NOT "IsClosed"
    AND (
      (SELECT public.is_admin())
      OR EXISTS (
        SELECT 1 FROM public."Customers" c
        WHERE c."OwnerId" = (SELECT auth.uid())
          AND ltrim(btrim(c."CifKh"), '0') = "CardDirectory"."Cif"
      )
    )
  );

-- =====================================================================
-- 3. Low 6: import_quiz_questions so lech_dap_an theo nội dung đáp án
--    đã chuẩn hóa thay vì mã chữ cái A/B/C/D
-- =====================================================================
CREATE OR REPLACE FUNCTION public.import_quiz_questions(p_questions jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  r                       jsonb;
  noi_dung                text;
  khoa                    text;
  ma_lua_chon             text[];
  dap_an                  text[];
  id_co_san               bigint;
  lua_chon_co_san         jsonb;
  dap_an_co_san           text[];
  noi_dung_dap_an_co_san  text[];
  noi_dung_dap_an_moi     text[];
  da_thay                 text[] := '{}';
  so_nap                  integer := 0;
  trung_ngan_hang         jsonb := '[]'::jsonb;
  trung_trong_file        jsonb := '[]'::jsonb;
  khong_hop_le            jsonb := '[]'::jsonb;
  lech_dap_an             jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Phải đăng nhập mới nạp được câu hỏi.';
  END IF;

  IF jsonb_typeof(p_questions) <> 'array' THEN
    RAISE EXCEPTION 'Tham số phải là mảng jsonb các câu hỏi.';
  END IF;

  FOR r IN SELECT * FROM jsonb_array_elements(p_questions)
  LOOP
    noi_dung := btrim(coalesce(r->>'question', ''));

    IF noi_dung = '' OR jsonb_typeof(r->'options') <> 'array'
       OR jsonb_array_length(r->'options') < 1 THEN
      khong_hop_le := khong_hop_le || jsonb_build_object(
        'cau', left(noi_dung, 120),
        'ly_do', 'Thiếu nội dung câu hỏi hoặc thiếu lựa chọn');
      CONTINUE;
    END IF;

    khoa := public.quiz_duplicate_key(noi_dung, r->'options');

    IF khoa = ANY (da_thay) THEN
      trung_trong_file := trung_trong_file || jsonb_build_object('cau', left(noi_dung, 120));
      CONTINUE;
    END IF;
    da_thay := da_thay || khoa;

    SELECT q."Id", q."Options", q."CorrectAnswers"
      INTO id_co_san, lua_chon_co_san, dap_an_co_san
      FROM public."QuizQuestions" q
     WHERE public.quiz_duplicate_key(q."QuestionText", q."Options") = khoa
     LIMIT 1;

    IF id_co_san IS NOT NULL THEN
      dap_an := ARRAY(SELECT jsonb_array_elements_text(coalesce(r->'correct_answers', '[]'::jsonb)));

      trung_ngan_hang := trung_ngan_hang || jsonb_build_object(
        'cau', left(noi_dung, 120), 'id_co_san', id_co_san);

      SELECT coalesce(
        array_agg(DISTINCT coalesce(
          (SELECT public.quiz_normalize_text(o->>'text')
             FROM jsonb_array_elements(coalesce(lua_chon_co_san, '[]'::jsonb)) AS o
            WHERE o->>'id' = d
            LIMIT 1),
          E'\x03' || d
        )),
        '{}'::text[]
      )
        INTO noi_dung_dap_an_co_san
        FROM unnest(coalesce(dap_an_co_san, '{}'::text[])) AS d;

      SELECT coalesce(
        array_agg(DISTINCT coalesce(
          (SELECT public.quiz_normalize_text(o->>'text')
             FROM jsonb_array_elements(coalesce(r->'options', '[]'::jsonb)) AS o
            WHERE o->>'id' = d
            LIMIT 1),
          E'\x03' || d
        )),
        '{}'::text[]
      )
        INTO noi_dung_dap_an_moi
        FROM unnest(coalesce(dap_an, '{}'::text[])) AS d;

      IF NOT (noi_dung_dap_an_moi <@ noi_dung_dap_an_co_san AND noi_dung_dap_an_co_san <@ noi_dung_dap_an_moi) THEN
        lech_dap_an := lech_dap_an || jsonb_build_object(
          'cau', left(noi_dung, 120),
          'id_co_san', id_co_san,
          'dap_an_co_san', to_jsonb(dap_an_co_san),
          'dap_an_trong_file', to_jsonb(dap_an));
      END IF;

      id_co_san := NULL;
      lua_chon_co_san := NULL;
      dap_an_co_san := NULL;
      CONTINUE;
    END IF;

    BEGIN
      SELECT array_agg(o->>'id' ORDER BY ord) INTO ma_lua_chon
        FROM jsonb_array_elements(r->'options') WITH ORDINALITY AS t(o, ord);

      dap_an := ARRAY(SELECT jsonb_array_elements_text(coalesce(r->'correct_answers', '[]'::jsonb)));

      INSERT INTO public."QuizQuestions"
        ("QuestionText", "Options", "CorrectAnswers", "Sources", "Topic", "CreatedBy")
      VALUES (
        noi_dung,
        r->'options',
        dap_an,
        coalesce(ARRAY(SELECT jsonb_array_elements_text(coalesce(r->'sources', '[]'::jsonb))), '{}'),
        nullif(btrim(coalesce(r->>'topic', '')), ''),
        auth.uid());

      so_nap := so_nap + 1;

    EXCEPTION WHEN others THEN
      khong_hop_le := khong_hop_le || jsonb_build_object(
        'cau', left(noi_dung, 120), 'ly_do', SQLERRM);
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'da_nap', so_nap,
    'trung_trong_ngan_hang', trung_ngan_hang,
    'trung_trong_file', trung_trong_file,
    'khong_hop_le', khong_hop_le,
    'lech_dap_an', lech_dap_an);
END;
$fn$;

REVOKE ALL ON FUNCTION public.import_quiz_questions(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_quiz_questions(jsonb) TO authenticated;

-- =====================================================================
-- 4. Low 13: refresh_all_debt_groups bỏ qua KUNN đã chuyển PledgeLoans
-- =====================================================================
CREATE OR REPLACE FUNCTION public.refresh_all_debt_groups()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  n integer;
BEGIN
  WITH maxo AS (
    SELECT c."Id" AS cid,
      COALESCE(MAX(CASE WHEN s."IsPaid" IS NOT TRUE AND s."DueDate" < today
                        THEN today - s."DueDate" END), 0) AS d
    FROM public."LoanContracts" c
    LEFT JOIN public."RepaymentSchedules" s ON s."ContractId" = c."Id"
    WHERE c."IsSettled" IS NOT TRUE
      AND c."MovedToPledgeLoanId" IS NULL
    GROUP BY c."Id"
  ),
  grp AS (
    SELECT cid,
      CASE
        WHEN d BETWEEN 10 AND 90  THEN 2
        WHEN d BETWEEN 91 AND 180 THEN 3
        WHEN d BETWEEN 181 AND 360 THEN 4
        WHEN d > 360 THEN 5
        ELSE 1
      END AS g
    FROM maxo
  )
  UPDATE public."LoanContracts" c
  SET "DebtGroup" = GREATEST(COALESCE(c."DebtGroup", 1), grp.g)
  FROM grp
  WHERE c."Id" = grp.cid
    AND c."MovedToPledgeLoanId" IS NULL
    AND GREATEST(COALESCE(c."DebtGroup", 1), grp.g) IS DISTINCT FROM c."DebtGroup";
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$fn$;

REVOKE ALL ON FUNCTION public.refresh_all_debt_groups() FROM PUBLIC, anon, authenticated;

-- =====================================================================
-- 5. Security L3: Cố định search_path cho các hàm cũ
--    - SET search_path = '' chỉ áp cho hàm đã kiểm 100% qualified
--    - SET search_path = public, pg_temp cho hàm còn tên bảng không prefix
-- =====================================================================
DO $p2$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.can_access_customer(bigint)',
    'public.can_access_contract(bigint)',
    'public.sync_collateral_latest_appraisal()',
    'public.can_access_collateral(integer)',
    'public.hdtd_number_of(text,text)',
    'public.can_access_card_contract(bigint)',
    'public.quiz_normalize_text(text)',
    'public.quiz_duplicate_key(text,jsonb)',
    'public.fn_kiem_tra_cau_hoi()',
    'public.seed_quiz_bank(jsonb)',
    'public.clone_rate_program(integer,text,text,date,date,date)',
    'public.mortgage_link_same_customer()',
    'public.mortgage_block_owner_change()',
    'public.mortgage_block_delete_unreleased()',
    'public.is_master_admin()',
    'public.get_user_customer_counts()',
    'public.customer_transfer_counts(integer[],uuid)',
    'public.customer_transfer_preview(uuid,integer[])',
    'public.transfer_customers(uuid,uuid,integer[])',
    'public.update_storage_repo(bigint,text,text)',
    'public.can_access_pledge_loan(bigint)',
    'public.business_result_stamp()',
    'public.can_use_report_center()',
    'public.loan_officers_stamp()',
    'public.rate_program_guard()',
    'public.rate_program_child_guard()'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_proc p WHERE p.oid = to_regprocedure(fn)) THEN
      EXECUTE format($sql$ALTER FUNCTION %s SET search_path = ''$sql$, fn);
    END IF;
  END LOOP;

  FOREACH fn IN ARRAY ARRAY[
    'public.fn_chan_qua_hai_the_phu()',
    'public.save_pledge_loan(jsonb,jsonb)',
    'public.chan_dong_hdtd_con_du_no()'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_proc p WHERE p.oid = to_regprocedure(fn)) THEN
      EXECUTE format($sql$ALTER FUNCTION %s SET search_path = public, pg_temp$sql$, fn);
    END IF;
  END LOOP;
END $p2$;

-- =====================================================================
-- 6. Security L4: Ràng buộc độ dài IncomeVisibility & trigger đóng dấu
--    revision / updated_at trên docs_disbursements
-- =====================================================================
DO $p2$
BEGIN
  IF to_regclass('public."IncomeVisibility"') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM pg_catalog.pg_constraint c
       WHERE c.conrelid = 'public."IncomeVisibility"'::regclass
         AND c.conname = 'income_visibility_hidden_max_200'
     ) THEN
    ALTER TABLE public."IncomeVisibility"
      ADD CONSTRAINT income_visibility_hidden_max_200
      CHECK (array_length("Hidden", 1) IS NULL OR array_length("Hidden", 1) <= 200);
  END IF;
END $p2$;

CREATE OR REPLACE FUNCTION public.stamp_docs_disbursements_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  NEW.revision := OLD.revision + 1;
  NEW.updated_at := now();
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.stamp_docs_disbursements_update() FROM PUBLIC, anon, authenticated;

DO $p2$
BEGIN
  IF to_regclass('public.docs_disbursements') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_stamp_docs_disbursements_update ON public.docs_disbursements;
    CREATE TRIGGER trg_stamp_docs_disbursements_update
      BEFORE UPDATE ON public.docs_disbursements
      FOR EACH ROW
      EXECUTE FUNCTION public.stamp_docs_disbursements_update();
  END IF;
END $p2$;

NOTIFY pgrst, 'reload schema';

COMMIT;
