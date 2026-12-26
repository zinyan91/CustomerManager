import { describe, expect, it } from 'vitest';
import {
  DELETE_BLOCKERS,
  buildInternalUserEmail,
  checkAdminAction,
  hasOtherActiveMasterAdmin,
  isAdminRole,
  isMissingTableError,
  isRole,
  isUserBanned,
  isValidEmail,
  passwordError,
  type Actor,
  type AdminAction,
} from '../rules';

describe('admin-users isUserBanned', () => {
  const now = Date.parse('2026-06-01T12:00:00Z');

  it('trả true khi banned_until còn hạn trong tương lai', () => {
    expect(isUserBanned('2026-06-01T12:00:01Z', now)).toBe(true);
    expect(isUserBanned('2126-01-01T00:00:00Z', now)).toBe(true);
  });

  it('trả false khi banned_until đã qua, đúng mốc hiện tại, null, rỗng hoặc sai định dạng', () => {
    expect(isUserBanned('2026-06-01T12:00:00Z', now)).toBe(false);
    expect(isUserBanned('2025-12-31T23:59:59Z', now)).toBe(false);
    expect(isUserBanned(null, now)).toBe(false);
    expect(isUserBanned(undefined, now)).toBe(false);
    expect(isUserBanned('   ', now)).toBe(false);
    expect(isUserBanned('not-a-date', now)).toBe(false);
  });
});

describe('admin-users role & checkAdminAction', () => {
  const admin: Actor = { id: 'admin-1', role: 'master_admin' };

  it('chỉ master_admin có quyền quản trị người dùng', () => {
    expect(isRole('master_admin')).toBe(true);
    expect(isRole('user_admin')).toBe(true);
    expect(isRole('user')).toBe(true);
    expect(isRole('unknown')).toBe(false);
    expect(isRole(null)).toBe(false);

    expect(isAdminRole('master_admin')).toBe(true);
    expect(isAdminRole('user_admin')).toBe(false);
    expect(isAdminRole('user')).toBe(false);
    expect(isAdminRole(null)).toBe(false);
  });

  it('từ chối thao tác khi tài khoản gọi đang bị khóa, kể cả master_admin', () => {
    const bannedAdmin: Actor = { id: 'admin-1', role: 'master_admin', banned: true };
    expect(checkAdminAction(bannedAdmin, { action: 'delete', userId: 'u2' }, { role: 'user' })).toMatch(/bị khóa/);
    expect(
      checkAdminAction(
        bannedAdmin,
        { action: 'create', username: 'nv01', fullName: 'Nguyễn Văn A', role: 'user', password: 'password123' },
        null,
      ),
    ).toMatch(/bị khóa/);
  });

  it('từ chối tài khoản không phải master_admin', () => {
    expect(checkAdminAction({ id: 'u1', role: 'user_admin' }, { action: 'delete', userId: 'u2' }, { role: 'user' })).toMatch(/Chỉ Admin/);
    expect(checkAdminAction({ id: 'u1', role: 'user' }, { action: 'delete', userId: 'u2' }, { role: 'user' })).toMatch(/Chỉ Admin/);
    expect(checkAdminAction({ id: 'u1', role: null }, { action: 'delete', userId: 'u2' }, { role: 'user' })).toMatch(/Chỉ Admin/);
  });

  it('cho phép master_admin không bị khóa thao tác hợp lệ và chặn tự khóa/tự xóa', () => {
    expect(checkAdminAction(admin, { action: 'delete', userId: 'u2' }, { role: 'user' })).toBeNull();
    expect(checkAdminAction(admin, { action: 'delete', userId: 'admin-1' }, { role: 'master_admin' })).toMatch(/tự xóa/);
    expect(checkAdminAction(admin, { action: 'update', userId: 'admin-1', disabled: true }, { role: 'master_admin' })).toMatch(/tự khóa/);
  });

  it('từ chối đầu vào không phải chuỗi cho password, fullName, username, email và userId', () => {
    expect(passwordError([1, 2, 3, 4, 5, 6, 7, 8])).toMatch(/tối thiểu 8/);
    expect(passwordError({ length: 12 })).toMatch(/tối thiểu 8/);
    expect(passwordError(null)).toMatch(/tối thiểu 8/);
    expect(isValidEmail(12345)).toBe(false);
    expect(isValidEmail(null)).toBe(false);

    expect(
      checkAdminAction(
        admin,
        { action: 'create', username: 'nv01', fullName: 123 as unknown as string, role: 'user', password: 'password123' },
        null,
      ),
    ).toMatch(/Nhập họ tên/);

    expect(
      checkAdminAction(
        admin,
        {
          action: 'create',
          username: 'nv01',
          fullName: 'Nguyễn Văn A',
          role: 'user',
          password: [1, 2, 3, 4, 5, 6, 7, 8] as unknown as string,
        },
        null,
      ),
    ).toMatch(/tối thiểu 8/);

    expect(
      checkAdminAction(
        admin,
        { action: 'create', username: ['nv01'] as unknown as string, fullName: 'A', role: 'user', password: 'password123' },
        null,
      ),
    ).toMatch(/Tên đăng nhập/);

    expect(
      checkAdminAction(
        admin,
        { action: 'update', userId: 'u2', fullName: { a: 1 } as unknown as string },
        { role: 'user' },
      ),
    ).toMatch(/Nhập họ tên/);

    expect(
      checkAdminAction(
        admin,
        { action: 'update', userId: 'u2', newPassword: { length: 10 } as unknown as string },
        { role: 'user' },
      ),
    ).toMatch(/tối thiểu 8/);

    expect(
      checkAdminAction(
        admin,
        { action: 'update', userId: 123 as unknown as string, fullName: 'A' } as unknown as AdminAction,
        { role: 'user' },
      ),
    ).toMatch(/Không tìm thấy/);
  });
});

describe('admin-users buildInternalUserEmail & hasOtherActiveMasterAdmin', () => {
  it('sinh email nội bộ kèm hậu tố ngẫu nhiên thay vì username@app.local đoán được', () => {
    const email1 = buildInternalUserEmail(' Thanh.Tung ');
    const email2 = buildInternalUserEmail(' Thanh.Tung ');
    expect(email1).toMatch(/^thanh\.tung\.[a-z0-9]{16}@app\.local$/);
    expect(email1).not.toBe('thanh.tung@app.local');
    expect(email1).not.toBe(email2);
    expect(buildInternalUserEmail('nv01', 'abc-123-def')).toBe('nv01.abc123def@app.local');
  });

  it('loại trừ master_admin đang bị ban khi kiểm tra còn master_admin hoạt động khác không', () => {
    const now = Date.parse('2026-08-01T12:00:00Z');
    expect(
      hasOtherActiveMasterAdmin(
        [
          { id: 'm1', role: 'master_admin', bannedUntil: null },
          { id: 'm2', role: 'master_admin', bannedUntil: '2099-01-01T00:00:00Z' },
        ],
        'm1',
        now,
      ),
    ).toBe(false);

    expect(
      hasOtherActiveMasterAdmin(
        [
          { id: 'm1', role: 'master_admin', bannedUntil: null },
          { id: 'm2', role: 'master_admin', bannedUntil: '2026-07-01T00:00:00Z' },
        ],
        'm1',
        now,
      ),
    ).toBe(true);

    expect(
      hasOtherActiveMasterAdmin(
        [
          { id: 'm1', role: 'master_admin', bannedUntil: null },
          { id: 'm2', role: 'user_admin', bannedUntil: null },
        ],
        'm1',
        now,
      ),
    ).toBe(false);
  });
});

describe('admin-users DELETE_BLOCKERS & isMissingTableError (L4)', () => {
  it('bao phủ đủ các bảng có khóa ngoại ON DELETE RESTRICT / NO ACTION tới auth.users', () => {
    const pairs = DELETE_BLOCKERS.map((b) => `${b.table}.${b.column}`);
    for (const required of [
      'Customers.OwnerId',
      'CollateralAppraisals.PerformedBy',
      'PostLoanControlRecords.PerformedBy',
      'QuizQuestions.CreatedBy',
      'TeamMemberships.UserId',
      'KpiPeriods.CreatedBy',
      'MemberKpiTargets.UserId',
      'KpiObservations.UserId',
      'KpiInputBatches.PublishedBy',
      'KpiAuditLog.ChangedBy',
      'LoanProgressEntries.OwnerId',
      'LoanProgressEntries.AssigneeId',
      'LoanProgressHistory.ChangedBy',
      'docs_disbursements.owner_id',
      'docs_leases.owner_id',
      'docs_repairs.owner_id',
      'docs_card_dossiers.owner_id',
    ]) {
      expect(pairs, required).toContain(required);
    }
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it('nhận diện đúng mã lỗi thiếu bảng 42P01 và PGRST205', () => {
    expect(isMissingTableError({ code: '42P01' })).toBe(true);
    expect(isMissingTableError({ code: 'PGRST205' })).toBe(true);
    expect(isMissingTableError({ code: '42501' })).toBe(false);
    expect(isMissingTableError(null)).toBe(false);
  });
});
