// Edge Function admin-users: quản lý tài khoản đăng nhập cho Admin.
// Giữ khóa service_role ở máy chủ; trình duyệt chỉ gọi hàm này bằng JWT của người đăng nhập.
// Mọi luật phân quyền được kiểm lại ở đây (rules.ts), giao diện chỉ để ẩn nút.
//
// Triển khai: supabase functions deploy admin-users   (verify_jwt phải BẬT, là mặc định)

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import {
  DELETE_BLOCKERS,
  buildInternalUserEmail,
  checkAdminAction,
  hasOtherActiveMasterAdmin,
  isAdminRole,
  isMissingTableError,
  isRole,
  isUserBanned,
  type Actor,
  type AdminAction,
  type Role,
} from './rules.ts';
import { normalizeUsername } from '../_shared/username.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

interface ReplyHelpers {
  json: (body: unknown, status?: number) => Response;
  fail: (error: string, status?: number) => Response;
}

const BAN_FOREVER = '876000h';

interface TargetSnapshot {
  role: Role | null;
  fullName: string | null;
  username: string | null;
  employeeCode: string | null;
  rboLevel: number | null;
  bannedUntil: string | null;
  hasRoleRow: boolean;
}

function describeAuthError(message: string): string {
  if (/already (been )?registered|already exists/i.test(message)) return 'Email này đã được dùng cho một tài khoản khác.';
  if (/password/i.test(message)) return 'Mật khẩu không đáp ứng yêu cầu bảo mật.';
  return 'Thao tác với dịch vụ xác thực thất bại.';
}

Deno.serve(async (req: Request) => {
  const cors = buildCorsHeaders(req, { methods: 'POST, OPTIONS', noStore: true });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  const fail = (error: string, status = 200) => json({ ok: false, error }, status);
  const reply: ReplyHelpers = { json, fail };

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('Chỉ hỗ trợ phương thức POST.', 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return fail('Edge Function chưa có cấu hình Supabase.', 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth, error: authErr } = await admin.auth.getUser(jwt);
    if (authErr || !auth.user) return fail('Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại.', 401);
    if (isUserBanned((auth.user as { banned_until?: string | null }).banned_until)) {
      return fail('Tài khoản đã bị khóa.', 403);
    }

    const { data: roleRow, error: roleErr } = await admin.from('UserRoles').select('Role').eq('UserId', auth.user.id).maybeSingle();
    if (roleErr) {
      console.error('[admin-users] role lookup failed:', roleErr);
      return fail('Không đọc được vai trò của bạn. Vui lòng thử lại.', 500);
    }
    const actor: Actor = { id: auth.user.id, role: isRole(roleRow?.Role) ? roleRow.Role : null, banned: false };
    if (!isAdminRole(actor.role)) return fail('Chỉ Admin được quản lý người dùng.', 403);

    const body = await req.json().catch(() => null);
    if (!body || typeof body.action !== 'string') return fail('Yêu cầu không hợp lệ.', 400);

    if (body.action === 'list') return await listUsers(admin, reply);

    const request = body as AdminAction;
    if (request.action !== 'create' && request.action !== 'update' && request.action !== 'delete') return fail('Hành động không hợp lệ.', 400);

    let target: TargetSnapshot | null = null;
    if (request.action !== 'create' && typeof request.userId === 'string' && request.userId.trim()) {
      const { data: found } = await admin.auth.admin.getUserById(request.userId);
      if (found?.user) {
        const { data: row } = await admin
          .from('UserRoles')
          .select('Role, FullName, Username, EmployeeCode, RboLevel')
          .eq('UserId', request.userId)
          .maybeSingle();
        target = {
          role: isRole(row?.Role) ? row.Role : null,
          fullName: row?.FullName ?? null,
          username: row?.Username ?? null,
          employeeCode: row?.EmployeeCode ?? null,
          rboLevel: row?.RboLevel ?? null,
          bannedUntil: (found.user as { banned_until?: string | null }).banned_until ?? null,
          hasRoleRow: Boolean(row),
        };
      }
    }

    const denied = checkAdminAction(actor, request, target);
    if (denied) return fail(denied, 403);

    if (request.action === 'create') return await createUser(admin, request, reply);
    if (request.action === 'update') return await updateUser(admin, request, target!, reply);
    return await deleteUser(admin, request.userId, target!, reply);
  } catch (err) {
    console.error('[admin-users] unhandled error:', err);
    return fail('Lỗi máy chủ khi xử lý yêu cầu quản lý tài khoản.', 500);
  }
});

type Admin = ReturnType<typeof createClient>;

async function ensureAnotherActiveMasterAdmin(
  admin: Admin,
  targetUserId: string,
): Promise<{ error: string; status: number } | null> {
  const { data: masterRows, error: masterErr } = await admin
    .from('UserRoles')
    .select('UserId, Role')
    .eq('Role', 'master_admin');
  if (masterErr) {
    console.error('[admin-users] master admin list failed:', masterErr);
    return { error: 'Không kiểm tra được danh sách Master Admin. Vui lòng thử lại.', status: 500 };
  }
  const candidates: Array<{ id: string; role: Role | null; bannedUntil?: string | null }> = [];
  for (const row of masterRows ?? []) {
    const uid = row.UserId as string;
    if (uid === targetUserId) continue;
    const { data: found, error: userErr } = await admin.auth.admin.getUserById(uid);
    if (userErr) {
      console.error('[admin-users] master admin status lookup failed:', userErr);
      return { error: 'Không kiểm tra được trạng thái Master Admin. Vui lòng thử lại.', status: 500 };
    }
    if (found?.user) {
      candidates.push({
        id: found.user.id,
        role: 'master_admin',
        bannedUntil: (found.user as { banned_until?: string | null }).banned_until ?? null,
      });
    }
  }
  if (!hasOtherActiveMasterAdmin(candidates, targetUserId)) {
    return { error: 'Không thể khóa, hạ quyền hoặc xóa Master Admin cuối cùng đang hoạt động.', status: 200 };
  }
  return null;
}

async function listUsers(admin: Admin, { json, fail }: ReplyHelpers) {
  const users: Array<{ id: string; email: string | null; created_at: string; last_sign_in_at?: string | null; banned_until?: string | null }> = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) {
      console.error('[admin-users] listUsers failed:', error);
      return fail('Không đọc được danh sách tài khoản. Vui lòng thử lại.', 500);
    }
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  const { data: roles, error } = await admin.from('UserRoles').select('UserId, Role, FullName, Username, EmployeeCode, RboLevel');
  if (error) {
    console.error('[admin-users] listRoles failed:', error);
    return fail('Không đọc được danh sách vai trò. Vui lòng thử lại.', 500);
  }
  const byId = new Map((roles ?? []).map((r) => [r.UserId as string, r]));
  const now = Date.now();

  return json({
    ok: true,
    data: users.map((u) => {
      const r = byId.get(u.id);
      return {
        id: u.id,
        email: u.email,
        username: r?.Username ?? null,
        fullName: r?.FullName ?? null,
        employeeCode: r?.EmployeeCode ?? null,
        rboLevel: r?.RboLevel ?? null,
        role: isRole(r?.Role) ? r.Role : null,
        disabled: isUserBanned(u.banned_until, now),
        lastSignInAt: u.last_sign_in_at ?? null,
        createdAt: u.created_at,
      };
    }),
  });
}

async function createUser(admin: Admin, req: Extract<AdminAction, { action: 'create' }>, { json, fail }: ReplyHelpers) {
  const username = normalizeUsername(req.username ?? req.email!.split('@')[0]);
  const email = typeof req.email === 'string' && req.email.trim()
    ? req.email.trim().toLowerCase()
    : buildInternalUserEmail(username);
  const fullName = req.fullName.trim();
  const { data: existing, error: usernameError } = await admin.from('UserRoles').select('UserId').eq('Username', username).maybeSingle();
  if (usernameError) {
    console.error('[admin-users] username lookup failed:', usernameError);
    return fail('Không kiểm tra được tên đăng nhập. Vui lòng thử lại.', 500);
  }
  if (existing) return fail('Tên đăng nhập đã được sử dụng.');
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: req.password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) {
    if (error) console.error('[admin-users] createUser failed:', error);
    return fail(error ? describeAuthError(error.message) : 'Không tạo được tài khoản.');
  }

  const { error: roleErr } = await admin.from('UserRoles').upsert({
    UserId: data.user.id,
    Role: req.role,
    FullName: fullName,
    Username: username,
    EmployeeCode: req.employeeCode?.trim() ?? null,
    RboLevel: req.rboLevel ?? null,
  }, { onConflict: 'UserId' });
  if (roleErr) {
    await admin.auth.admin.deleteUser(data.user.id);
    if (roleErr.code === '23505' && req.employeeCode && roleErr.message.includes('user_roles_employee_code_unique')) {
      return fail('Mã nhân sự đã được sử dụng.');
    }
    console.error('[admin-users] assign role failed:', roleErr);
    return fail('Không gán được vai trò nên đã hủy việc tạo tài khoản.', 500);
  }
  return json({ ok: true, data: { id: data.user.id } });
}

async function updateUser(
  admin: Admin,
  req: Extract<AdminAction, { action: 'update' }>,
  target: TargetSnapshot,
  { json, fail }: ReplyHelpers,
) {
  if (req.username !== undefined) {
    const { data: existing, error } = await admin.from('UserRoles').select('UserId').eq('Username', normalizeUsername(req.username)).neq('UserId', req.userId).maybeSingle();
    if (error) {
      console.error('[admin-users] username check failed:', error);
      return fail('Không kiểm tra được tên đăng nhập. Vui lòng thử lại.', 500);
    }
    if (existing) return fail('Tên đăng nhập đã được sử dụng.');
  }

  const losingMasterAdmin = target.role === 'master_admin'
    && (req.disabled === true || (req.role !== undefined && req.role !== 'master_admin'));
  if (losingMasterAdmin) {
    const guardError = await ensureAnotherActiveMasterAdmin(admin, req.userId);
    if (guardError) return fail(guardError.error, guardError.status);
  }

  const hasProfileUpdate = req.role !== undefined
    || req.fullName !== undefined
    || req.username !== undefined
    || req.employeeCode !== undefined
    || req.rboLevel !== undefined;

  if (hasProfileUpdate) {
    const role = req.role ?? target.role;
    const { error } = await admin
      .from('UserRoles')
      .upsert({
        UserId: req.userId,
        Role: role,
        FullName: req.fullName?.trim() ?? target.fullName,
        ...(req.username !== undefined ? { Username: normalizeUsername(req.username) } : {}),
        ...(req.employeeCode !== undefined ? { EmployeeCode: req.employeeCode?.trim() ?? null } : {}),
        ...(role !== 'user' ? { RboLevel: null } : req.rboLevel !== undefined ? { RboLevel: req.rboLevel } : {}),
      }, { onConflict: 'UserId' });
    if (error) {
      if (error.code === '23505' && error.message.includes('user_roles_employee_code_unique')) {
        return fail('Mã nhân sự đã được sử dụng.');
      }
      console.error('[admin-users] update UserRoles failed:', error);
      return fail('Không lưu được thông tin người dùng. Vui lòng thử lại.', 500);
    }
  }

  const attrs: { password?: string; ban_duration?: string } = {};
  if (req.newPassword !== undefined) attrs.password = req.newPassword;
  if (req.disabled !== undefined) attrs.ban_duration = req.disabled ? BAN_FOREVER : 'none';
  if (Object.keys(attrs).length > 0) {
    const { error } = await admin.auth.admin.updateUserById(req.userId, attrs);
    if (error) {
      if (hasProfileUpdate) {
        if (target.hasRoleRow) {
          await admin.from('UserRoles').upsert({
            UserId: req.userId,
            Role: target.role,
            FullName: target.fullName,
            Username: target.username,
            EmployeeCode: target.employeeCode,
            RboLevel: target.rboLevel,
          }, { onConflict: 'UserId' });
        } else {
          await admin.from('UserRoles').delete().eq('UserId', req.userId);
        }
      }
      console.error('[admin-users] updateUserById failed:', error);
      return fail(describeAuthError(error.message));
    }
  }

  return json({ ok: true, data: { id: req.userId } });
}

async function deleteUser(admin: Admin, userId: string, target: TargetSnapshot, { json, fail }: ReplyHelpers) {
  if (target.role === 'master_admin') {
    const guardError = await ensureAnotherActiveMasterAdmin(admin, userId);
    if (guardError) return fail(guardError.error, guardError.status);
  }

  const blockers: string[] = [];
  for (const b of DELETE_BLOCKERS) {
    const { count, error } = await admin.from(b.table).select('*', { count: 'exact', head: true }).eq(b.column, userId);
    if (error) {
      if (isMissingTableError(error)) continue;
      console.error('[admin-users] delete blocker check failed:', b.table, error);
      return fail('Không kiểm tra được dữ liệu liên quan của tài khoản. Vui lòng thử lại.', 500);
    }
    if (count && count > 0) blockers.push(`${count} ${b.label}`);
  }
  if (blockers.length > 0) {
    return fail(`Không xóa được vì tài khoản còn ${blockers.join(', ')}. Hãy khóa đăng nhập thay vì xóa, hoặc chuyển dữ liệu cho người khác trước.`);
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error('[admin-users] deleteUser failed:', error);
    return fail('Không xóa được tài khoản. Hãy khóa đăng nhập thay vì xóa hoặc kiểm tra dữ liệu liên quan.');
  }
  return json({ ok: true, data: { id: userId } });
}
