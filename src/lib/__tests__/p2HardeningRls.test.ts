// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const readMigration = (file: string) => readFileSync(resolve(process.cwd(), 'supabase/migrations', file), 'utf8');
const P2_MIGRATION = readMigration('20261225131500_p2_hardening_and_fixes.sql');

const ID = {
  master: '00000000-0000-4000-8000-000000000001',
  srbo: '00000000-0000-4000-8000-000000000002',
  alice: '00000000-0000-4000-8000-000000000003',
  carol: '00000000-0000-4000-8000-000000000004',
} as const;

type Actor = 'anon' | 'service_role' | keyof typeof ID;

let db: PGlite;

async function actAs(who: Actor) {
  await db.exec('RESET ROLE');
  if (who === 'anon' || who === 'service_role') {
    await db.query(`SELECT set_config('request.jwt.claim.sub', '', false)`);
    await db.exec(`SET ROLE ${who}`);
    return;
  }
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [ID[who]]);
  await db.exec('SET ROLE authenticated');
}

async function asRole<T = Record<string, unknown>>(who: Actor, sql: string, params: unknown[] = []) {
  await actAs(who);
  try {
    return await db.query<T>(sql, params);
  } finally {
    await db.exec('RESET ROLE');
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;

    CREATE TABLE public."UserRoles" (
      "UserId" uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      "Role" text NOT NULL
    );

    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT EXISTS (SELECT 1 FROM public."UserRoles" WHERE "UserId" = auth.uid() AND "Role" = 'master_admin') $$;
    CREATE FUNCTION public.is_master_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $$ SELECT EXISTS (SELECT 1 FROM public."UserRoles" WHERE "UserId" = auth.uid() AND "Role" = 'master_admin') $$;
    CREATE FUNCTION public.can_read_department_reports() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT EXISTS (SELECT 1 FROM public."UserRoles" WHERE "UserId" = auth.uid() AND "Role" IN ('master_admin', 'user_admin')) $$;
    CREATE FUNCTION public.has_module(m text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT auth.uid() IS NOT NULL $$;
    CREATE FUNCTION public.can_use_workspace_feature(feature text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
      AS $$ SELECT auth.uid() IS NOT NULL $$;

    CREATE TABLE public."Customers" (
      "Id" bigint PRIMARY KEY,
      "CifKh" text,
      "FullName" text,
      "OwnerId" uuid REFERENCES auth.users(id),
      "MaritalStatus" text
    );
    CREATE FUNCTION public.can_access_customer(cid bigint) RETURNS boolean
      LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $$ SELECT public.is_admin() OR EXISTS (SELECT 1 FROM public."Customers" c WHERE c."Id" = cid AND c."OwnerId" = auth.uid()) $$;

    CREATE TABLE public."CreditContracts" (
      "Id" bigint PRIMARY KEY,
      "CustomerId" bigint REFERENCES public."Customers"("Id"),
      "HdtdNumber" text
    );
    CREATE TABLE public."LoanContracts" (
      "Id" bigint PRIMARY KEY,
      "CustomerId" bigint REFERENCES public."Customers"("Id"),
      "CreditContractId" bigint REFERENCES public."CreditContracts"("Id"),
      "ContractNumber" text,
      "IsSettled" boolean DEFAULT false,
      "DebtGroup" integer DEFAULT 1
    );
    CREATE TABLE public."RepaymentSchedules" (
      "Id" bigint PRIMARY KEY,
      "ContractId" bigint REFERENCES public."LoanContracts"("Id"),
      "DueDate" date,
      "IsPaid" boolean DEFAULT false
    );
    CREATE TABLE public."Collaterals" (
      "Id" bigint PRIMARY KEY,
      "CustomerId" bigint REFERENCES public."Customers"("Id")
    );

    CREATE FUNCTION public.can_access_contract(contract_id bigint) RETURNS boolean
      LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
      AS $$ SELECT public.is_admin() OR EXISTS (
        SELECT 1 FROM public."LoanContracts" lc JOIN public."Customers" c ON c."Id" = lc."CustomerId"
        WHERE lc."Id" = contract_id AND c."OwnerId" = auth.uid()
      ) $$;

    CREATE FUNCTION public.hdtd_number_of(contract_number text, note text) RETURNS text LANGUAGE sql IMMUTABLE
      AS $$
        SELECT COALESCE(
          NULLIF(btrim(substring(note FROM 'HĐTD:[[:space:]]*([^' || chr(10) || chr(13) || ']+)')), ''),
          NULLIF(btrim(split_part(contract_number, '/GNN-', 1)), ''),
          NULLIF(btrim(contract_number), ''),
          'HĐTD-CHÍNH'
        );
      $$;

    CREATE FUNCTION public.refresh_all_debt_groups() RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
      AS $$ SELECT 0 $$;

    INSERT INTO auth.users (id) VALUES
      ('${ID.master}'), ('${ID.srbo}'), ('${ID.alice}'), ('${ID.carol}');
    INSERT INTO public."UserRoles" ("UserId", "Role") VALUES
      ('${ID.master}', 'master_admin'),
      ('${ID.srbo}', 'user_admin'),
      ('${ID.alice}', 'user'),
      ('${ID.carol}', 'user');
    INSERT INTO public."Customers" ("Id", "CifKh", "FullName", "OwnerId", "MaritalStatus") VALUES
      (1, '000000123', 'Khách An', '${ID.alice}', NULL),
      (2, '000000234', 'Khách Bình', '${ID.carol}', NULL);

    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
  `);

  for (const file of [
    '37_hop_dong_the.sql',
    '38_ngan_hang_cau_hoi.sql',
    '42_chong_trung_theo_ca_lua_chon.sql',
    '76_huy_dong_cam_co.sql',
    '20261207180000_card_directory_import.sql',
    '20261217081939_income_visibility.sql',
    '20261217084850_docs_disbursements.sql',
  ]) {
    await db.exec(readMigration(file));
  }

  await db.exec(`
    GRANT SELECT, INSERT, UPDATE, DELETE ON public."CardContracts", public."CardSupplementaryHolders", public."QuizQuestions"
      TO authenticated, service_role;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
  `);

  await db.exec(P2_MIGRATION);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe.sequential('P2 migration: idempotency', () => {
  it('chạy lại migration P2 lần hai không lỗi', async () => {
    await db.exec('RESET ROLE');
    await expect(db.exec(P2_MIGRATION)).resolves.toBeDefined();
  });
});

describe.sequential('Med 8: record_pledge_repayment chặn đóng sổ đang cầm cố ở khoản vay khác', () => {
  it('chặn offset đóng sổ khi sổ còn bảo đảm cho khoản vay khác chưa tất toán; cho phép khi khoản vay kia đã tất toán', async () => {
    const bookRes = await asRole<{ Id: string }>(
      'alice',
      `INSERT INTO public."SavingsBooks" ("CustomerId", "BookNumber", "Amount", "InterestRate", "OpenDate", "Tenor", "TenorUnit", "MaturityDate")
       VALUES (1, 'STK-P2-001', 500000000, 5.2, '2026-04-01', 12, 'thang', '2027-04-01') RETURNING "Id"`,
    );
    const bookId = Number(bookRes.rows[0].Id);

    const loan1Res = await asRole<{ id: string }>(
      'alice',
      `SELECT public.save_pledge_loan($1::jsonb, $2::jsonb) AS id`,
      [
        JSON.stringify({ CustomerId: 1, ContractNumber: 'CC-P2-001', Amount: 200000000, InterestRate: 6.5, DisbursementDate: '2026-06-01', DueDate: '2027-02-01' }),
        JSON.stringify([{ SavingsBookId: bookId, PrincipalCovered: 200000000 }]),
      ],
    );
    const loan1 = Number(loan1Res.rows[0].id);

    const loan2Res = await asRole<{ id: string }>(
      'alice',
      `SELECT public.save_pledge_loan($1::jsonb, $2::jsonb) AS id`,
      [
        JSON.stringify({ CustomerId: 1, ContractNumber: 'CC-P2-002', Amount: 150000000, InterestRate: 6.5, DisbursementDate: '2026-06-15', DueDate: '2027-02-15' }),
        JSON.stringify([{ SavingsBookId: bookId, PrincipalCovered: 150000000 }]),
      ],
    );
    const loan2 = Number(loan2Res.rows[0].id);

    // Offset loan1 trong khi loan2 vẫn đang mở trên cùng sổ -> phải bị chặn
    await expect(
      asRole(
        'alice',
        `SELECT public.record_pledge_repayment($1, $2::jsonb, $3)`,
        [
          loan1,
          JSON.stringify({ RepaymentDate: '2026-10-15', Kind: 'offset', PrincipalPaid: 200000000, InterestPaid: 0, PenaltyPaid: 0, OffsetSavingsBookId: bookId }),
          1000000,
        ],
      ),
    ).rejects.toThrow(/cầm cố cho khoản vay khác/);

    const bookStillOpen = await asRole<{ IsClosed: boolean }>('alice', `SELECT "IsClosed" FROM public."SavingsBooks" WHERE "Id" = $1`, [bookId]);
    expect(bookStillOpen.rows[0].IsClosed).toBe(false);
    const loan1StillOpen = await asRole<{ IsClosed: boolean }>('alice', `SELECT "IsClosed" FROM public."PledgeLoans" WHERE "Id" = $1`, [loan1]);
    expect(loan1StillOpen.rows[0].IsClosed).toBe(false);

    // Tất toán loan2 bằng tiền mặt (full) -> giải chấp liên kết của loan2
    await asRole(
      'alice',
      `SELECT public.record_pledge_repayment($1, $2::jsonb, NULL)`,
      [loan2, JSON.stringify({ RepaymentDate: '2026-10-20', Kind: 'full', PrincipalPaid: 150000000, InterestPaid: 0, PenaltyPaid: 0 })],
    );

    // Giờ chỉ còn loan1 giữ sổ -> offset đóng sổ thành công
    await asRole(
      'alice',
      `SELECT public.record_pledge_repayment($1, $2::jsonb, $3)`,
      [
        loan1,
        JSON.stringify({ RepaymentDate: '2026-10-25', Kind: 'offset', PrincipalPaid: 200000000, InterestPaid: 0, PenaltyPaid: 0, OffsetSavingsBookId: bookId }),
        1250000,
      ],
    );

    const bookClosed = await asRole<{ IsClosed: boolean; ClosingInterest: string }>(
      'alice',
      `SELECT "IsClosed", "ClosingInterest"::text FROM public."SavingsBooks" WHERE "Id" = $1`,
      [bookId],
    );
    expect(bookClosed.rows[0]).toEqual({ IsClosed: true, ClosingInterest: '1250000' });
  });

  it('vẫn chặn cấn trừ nếu sổ đã ở trạng thái IsClosed = true', async () => {
    const bookRes = await asRole<{ Id: string }>(
      'alice',
      `INSERT INTO public."SavingsBooks" ("CustomerId", "BookNumber", "Amount") VALUES (1, 'STK-P2-002', 300000000) RETURNING "Id"`,
    );
    const bookId = Number(bookRes.rows[0].Id);
    const loanRes = await asRole<{ id: string }>(
      'alice',
      `SELECT public.save_pledge_loan($1::jsonb, $2::jsonb) AS id`,
      [
        JSON.stringify({ CustomerId: 1, ContractNumber: 'CC-P2-003', Amount: 200000000, InterestRate: 6.5, DisbursementDate: '2026-06-01', DueDate: '2027-02-01' }),
        JSON.stringify([{ SavingsBookId: bookId, PrincipalCovered: 200000000 }]),
      ],
    );
    const loanId = Number(loanRes.rows[0].id);

    await db.query(`UPDATE public."SavingsBooks" SET "IsClosed" = true WHERE "Id" = $1`, [bookId]);

    await expect(
      asRole(
        'alice',
        `SELECT public.record_pledge_repayment($1, $2::jsonb, 100)`,
        [
          loanId,
          JSON.stringify({ RepaymentDate: '2026-10-25', Kind: 'offset', PrincipalPaid: 200000000, InterestPaid: 0, PenaltyPaid: 0, OffsetSavingsBookId: bookId }),
        ],
      ),
    ).rejects.toThrow(/Sổ đã tất toán/);
  });
});

describe.sequential('Med 9 DB: card_directory_number_write chặn ghi thẻ đã đóng', () => {
  it('cho phép sửa ContractNumber trên thẻ đang mở, chặn hoàn toàn khi IsClosed = true (kể cả Admin)', async () => {
    await asRole(
      'master',
      `SELECT public.import_card_directory($1::jsonb, $2::text[])`,
      [
        JSON.stringify([
          { cardId: 'CARD01', cif: '000000123', customerName: 'Khách An' },
          { cardId: 'CARD02', cif: '000000123', customerName: 'Khách An' },
        ]),
        [],
      ],
    );
    await asRole('master', `SELECT public.import_card_directory('[]'::jsonb, ARRAY['CARD02']::text[])`);

    // Thẻ mở: RBO chủ sở hữu sửa được
    const openUpd = await asRole<{ CardId: string; ContractNumber: string }>(
      'alice',
      `UPDATE public."CardDirectory" SET "ContractNumber" = 'NAT/2026/001' WHERE "CardId" = 'CARD01' RETURNING "CardId", "ContractNumber"`,
    );
    expect(openUpd.rows).toEqual([{ CardId: 'CARD01', ContractNumber: 'NAT/2026/001' }]);

    // Thẻ đóng: RBO chủ sở hữu bị chặn
    const closedRbo = await asRole(
      'alice',
      `UPDATE public."CardDirectory" SET "ContractNumber" = 'NAT/2026/999' WHERE "CardId" = 'CARD02' RETURNING "CardId"`,
    );
    expect(closedRbo.rows).toEqual([]);

    // Thẻ đóng: Master Admin cũng bị chặn ở RLS policy
    const closedAdmin = await asRole(
      'master',
      `UPDATE public."CardDirectory" SET "ContractNumber" = 'NAT/2026/888' WHERE "CardId" = 'CARD02' RETURNING "CardId"`,
    );
    expect(closedAdmin.rows).toEqual([]);

    const check = await db.query<{ ContractNumber: string | null }>(
      `SELECT "ContractNumber" FROM public."CardDirectory" WHERE "CardId" = 'CARD02'`,
    );
    expect(check.rows[0].ContractNumber).toBeNull();
  });
});

describe.sequential('Low 6: import_quiz_questions so lech_dap_an theo nội dung đáp án đã chuẩn hóa', () => {
  it('không báo lech_dap_an giả khi đảo thứ tự lựa chọn (1 đáp án và nhiều đáp án), nhưng vẫn báo khi nội dung đáp án thật sự khác', async () => {
    const initial = await asRole<{ res: { da_nap: number } }>(
      'alice',
      `SELECT public.import_quiz_questions($1::jsonb) AS res`,
      [
        JSON.stringify([
          {
            question: 'LTV tối đa của sổ tiết kiệm cùng hệ thống là bao nhiêu?',
            options: [
              { id: 'A', text: 'Tối đa 70%' },
              { id: 'B', text: 'Tối đa 100%' },
            ],
            correct_answers: ['B'],
          },
          {
            question: 'Những tiêu chí nào được xét khi đánh giá rủi ro?',
            options: [
              { id: 'A', text: 'Thái độ trả nợ' },
              { id: 'B', text: 'Nguồn thu nhập' },
              { id: 'C', text: 'Tài sản bảo đảm' },
            ],
            correct_answers: ['A', 'C'],
          },
        ]),
      ],
    );
    expect(initial.rows[0].res.da_nap).toBe(2);

    // Đảo thứ tự lựa chọn + lệch hoa thường/khoảng trắng nhưng cùng nội dung đáp án -> KHÔNG lệch
    const shuffledSame = await asRole<{
      res: {
        da_nap: number;
        trung_trong_ngan_hang: unknown[];
        lech_dap_an: unknown[];
      };
    }>(
      'alice',
      `SELECT public.import_quiz_questions($1::jsonb) AS res`,
      [
        JSON.stringify([
          {
            question: 'LTV tối đa của sổ tiết kiệm cùng hệ thống là bao nhiêu?',
            options: [
              { id: 'A', text: '  tối đa  100% ' },
              { id: 'B', text: 'Tối đa 70%' },
            ],
            correct_answers: ['A'],
          },
          {
            question: 'Những tiêu chí nào được xét khi đánh giá rủi ro?',
            options: [
              { id: 'A', text: 'Nguồn thu nhập' },
              { id: 'B', text: 'Tài sản bảo đảm' },
              { id: 'C', text: 'thái độ   trả nợ' },
            ],
            correct_answers: ['B', 'C'],
          },
        ]),
      ],
    );
    expect(shuffledSame.rows[0].res.da_nap).toBe(0);
    expect(shuffledSame.rows[0].res.trung_trong_ngan_hang).toHaveLength(2);
    expect(shuffledSame.rows[0].res.lech_dap_an).toEqual([]);

    // Đảo thứ tự VÀ đổi sang nội dung đáp án khác thật ('Tối đa 70%') -> PHẢI báo lệch
    const genuineDiff = await asRole<{
      res: {
        trung_trong_ngan_hang: unknown[];
        lech_dap_an: Array<{ dap_an_co_san: string[]; dap_an_trong_file: string[] }>;
      };
    }>(
      'alice',
      `SELECT public.import_quiz_questions($1::jsonb) AS res`,
      [
        JSON.stringify([
          {
            question: 'LTV tối đa của sổ tiết kiệm cùng hệ thống là bao nhiêu?',
            options: [
              { id: 'A', text: 'Tối đa 100%' },
              { id: 'B', text: 'Tối đa 70%' },
            ],
            correct_answers: ['B'],
          },
        ]),
      ],
    );
    expect(genuineDiff.rows[0].res.trung_trong_ngan_hang).toHaveLength(1);
    expect(genuineDiff.rows[0].res.lech_dap_an).toHaveLength(1);
    expect(genuineDiff.rows[0].res.lech_dap_an[0]).toMatchObject({
      dap_an_co_san: ['B'],
      dap_an_trong_file: ['B'],
    });
  });
});

describe.sequential('Low 13: refresh_all_debt_groups bỏ qua bản ghi đã chuyển PledgeLoans và giữ REVOKE P0', () => {
  it('chỉ nâng DebtGroup cho KUNN chưa tất toán có MovedToPledgeLoanId IS NULL', async () => {
    const pledgeRow = await db.query<{ Id: string }>(
      `INSERT INTO public."PledgeLoans" ("CustomerId", "ContractNumber", "Amount", "InterestRate", "DisbursementDate", "DueDate")
       VALUES (1, 'CC-P2-MOVE', 100000000, 6.5, '2026-06-01', '2027-06-01') RETURNING "Id"`,
    );
    const pledgeId = Number(pledgeRow.rows[0].Id);

    await db.exec(`
      INSERT INTO public."CreditContracts" ("Id", "CustomerId", "HdtdNumber") VALUES (50, 1, 'HD-P2-50');
      INSERT INTO public."LoanContracts" ("Id", "CustomerId", "CreditContractId", "ContractNumber", "IsSettled", "DebtGroup", "MovedToPledgeLoanId") VALUES
        (501, 1, 50, 'KUNN-ACTIVE', false, 1, NULL),
        (502, 1, 50, 'KUNN-MOVED', false, 1, ${pledgeId});
      INSERT INTO public."RepaymentSchedules" ("Id", "ContractId", "DueDate", "IsPaid") VALUES
        (5001, 501, '2020-01-01', false),
        (5002, 502, '2020-01-01', false);
    `);

    const updated = await db.query<{ n: number }>(`SELECT public.refresh_all_debt_groups() AS n`);
    expect(updated.rows[0].n).toBe(1);

    const rows = await db.query<{ Id: number; DebtGroup: number }>(
      `SELECT "Id"::int, "DebtGroup" FROM public."LoanContracts" WHERE "Id" IN (501, 502) ORDER BY "Id"`,
    );
    expect(rows.rows).toEqual([
      { Id: 501, DebtGroup: 5 },
      { Id: 502, DebtGroup: 1 },
    ]);

    const priv = await db.query<{ anon_ok: boolean; auth_ok: boolean }>(
      `SELECT has_function_privilege('anon', 'public.refresh_all_debt_groups()', 'execute') AS anon_ok,
              has_function_privilege('authenticated', 'public.refresh_all_debt_groups()', 'execute') AS auth_ok`,
    );
    expect(priv.rows[0]).toEqual({ anon_ok: false, auth_ok: false });
  });
});

describe.sequential('Security L3: search_path cố định mà không làm gãy hàm dùng tên bảng không prefix', () => {
  it('pg_proc.proconfig được cố định đúng và fn_chan_qua_hai_the_phu / hdtd_number_of chạy bình thường', async () => {
    const emptySearchPathFns = [
      'public.can_access_customer(bigint)',
      'public.can_access_contract(bigint)',
      'public.hdtd_number_of(text,text)',
      'public.can_access_card_contract(bigint)',
      'public.quiz_normalize_text(text)',
      'public.quiz_duplicate_key(text,jsonb)',
      'public.fn_kiem_tra_cau_hoi()',
      'public.import_quiz_questions(jsonb)',
      'public.refresh_all_debt_groups()',
      'public.record_pledge_repayment(bigint,jsonb,numeric)',
      'public.can_access_pledge_loan(bigint)',
      'public.is_master_admin()',
    ];
    for (const fn of emptySearchPathFns) {
      const cfg = await db.query<{ proconfig: string[] | null }>(
        `SELECT proconfig FROM pg_catalog.pg_proc WHERE oid = to_regprocedure($1)`,
        [fn],
      );
      const hasEmptySearchPath = (cfg.rows[0]?.proconfig ?? []).some(
        (entry) => entry === 'search_path=' || entry === 'search_path=""',
      );
      expect(hasEmptySearchPath, fn).toBe(true);
    }

    for (const fn of ['public.fn_chan_qua_hai_the_phu()', 'public.save_pledge_loan(jsonb,jsonb)']) {
      const cfg = await db.query<{ proconfig: string[] | null }>(
        `SELECT proconfig FROM pg_catalog.pg_proc WHERE oid = to_regprocedure($1)`,
        [fn],
      );
      const hasPublicPgTemp = (cfg.rows[0]?.proconfig ?? []).some((entry) =>
        /^search_path=public,\s*pg_temp$/.test(entry),
      );
      expect(hasPublicPgTemp, fn).toBe(true);
    }

    // Kiểm chứng thực thi hàm không gãy: hdtd_number_of & trigger fn_chan_qua_hai_the_phu (chặn thẻ phụ thứ 3)
    const hdtd = await db.query<{ v: string }>(`SELECT public.hdtd_number_of('HD-01/GNN-01', NULL) AS v`);
    expect(hdtd.rows[0].v).toBe('HD-01');

    const cc = await asRole<{ Id: string }>(
      'alice',
      `INSERT INTO public."CardContracts" ("CustomerId", "CardContractNumber") VALUES (1, 'NAT/2026/777') RETURNING "Id"`,
    );
    const ccId = Number(cc.rows[0].Id);
    await asRole('alice', `INSERT INTO public."CardSupplementaryHolders" ("CardContractId", "FullName", "Relation") VALUES ($1, 'Phụ 1', 'Vợ'), ($1, 'Phụ 2', 'Con')`, [ccId]);
    await expect(
      asRole('alice', `INSERT INTO public."CardSupplementaryHolders" ("CardContractId", "FullName", "Relation") VALUES ($1, 'Phụ 3', 'Con')`, [ccId]),
    ).rejects.toThrow(/tối đa 2 thẻ phụ/);
  });
});

describe.sequential('Security L4: IncomeVisibility giới hạn 200 phần tử & docs_disbursements tự tăng revision/updated_at', () => {
  it('IncomeVisibility chấp nhận 0 và 200 phần tử, chặn 201 phần tử với lỗi 23514', async () => {
    const items200 = Array.from({ length: 200 }, (_, i) => `col:${i}`);
    const items201 = Array.from({ length: 201 }, (_, i) => `col:${i}`);

    await expect(
      asRole('alice', `INSERT INTO public."IncomeVisibility" ("UserId", "Hidden") VALUES ($1, '{}'::text[])`, [ID.alice]),
    ).resolves.toBeDefined();

    await expect(
      asRole('alice', `UPDATE public."IncomeVisibility" SET "Hidden" = $1 WHERE "UserId" = $2`, [items200, ID.alice]),
    ).resolves.toBeDefined();

    await expect(
      asRole('alice', `UPDATE public."IncomeVisibility" SET "Hidden" = $1 WHERE "UserId" = $2`, [items201, ID.alice]),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('docs_disbursements tự đóng dấu revision = OLD.revision + 1 và updated_at = now(), chặn giả mạo', async () => {
    const draftId = '11111111-1111-4111-8111-111111111111';
    const created = await asRole<{ id: string; revision: number; updated_at: string }>(
      'alice',
      `INSERT INTO public.docs_disbursements (id, payload)
       VALUES ($1, '{"common":{"borrower":"An"}}'::jsonb)
       RETURNING id, revision, updated_at::text`,
      [draftId],
    );
    expect(created.rows[0].revision).toBe(1);

    // Client cố tình gửi revision = 999 và updated_at quá khứ 2020
    const updated1 = await asRole<{ revision: number; updated_at: string }>(
      'alice',
      `UPDATE public.docs_disbursements
          SET payload = '{"common":{"borrower":"An 2"}}'::jsonb,
              revision = 999,
              updated_at = '2020-01-01T00:00:00Z'
        WHERE id = $1 AND revision = 1
       RETURNING revision, updated_at::text`,
      [draftId],
    );
    expect(updated1.rows[0].revision).toBe(2);
    expect(updated1.rows[0].updated_at.startsWith('2020-')).toBe(false);

    // Lần cập nhật tiếp theo tự tăng từ 2 lên 3 dù gửi revision = 1
    const updated2 = await asRole<{ revision: number }>(
      'alice',
      `UPDATE public.docs_disbursements
          SET payload = '{"common":{"borrower":"An 3"}}'::jsonb,
              revision = 1
        WHERE id = $1 AND revision = 2
       RETURNING revision`,
      [draftId],
    );
    expect(updated2.rows[0].revision).toBe(3);

    const priv = await db.query<{ anon_ok: boolean; auth_ok: boolean }>(
      `SELECT has_function_privilege('anon', 'public.stamp_docs_disbursements_update()', 'execute') AS anon_ok,
              has_function_privilege('authenticated', 'public.stamp_docs_disbursements_update()', 'execute') AS auth_ok`,
    );
    expect(priv.rows[0]).toEqual({ anon_ok: false, auth_ok: false });
  });
});
