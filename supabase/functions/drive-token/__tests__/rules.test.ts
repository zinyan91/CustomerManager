import { generateKeyPairSync, createVerify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  DRIVE_SCOPE_READ, DRIVE_SCOPE_WRITE, TOKEN_URL, base64UrlEncode, buildJwtClaims, cleanPrivateKey, decideDriveAccess,
  isMissingColumnError, isMissingTableError, isTokenFresh, isUserBanned, jwtSigningInput, pemToPkcs8, refreshTokenBody,
  resolveDriveCredentials, resolveUserModulesRow, scopeOf,
} from '../rules';
import { buildCorsHeaders } from '../../_shared/cors';

describe('decideDriveAccess', () => {
  it('hai vai trò quản trị luôn nhận token ghi, kể cả khi dòng module rỗng', () => {
    for (const role of ['master_admin', 'user_admin'] as const) {
      expect(decideDriveAccess({ role, modules: [] })).toEqual({ allowed: true, access: 'write' });
      expect(decideDriveAccess({ role, modules: null })).toEqual({ allowed: true, access: 'write' });
    }
  });

  it('User chưa có dòng module (đủ module) nhận token ghi', () => {
    expect(decideDriveAccess({ role: 'user', modules: null })).toEqual({ allowed: true, access: 'write' });
  });

  it('User có module Kho lưu trữ nhận token ghi', () => {
    expect(decideDriveAccess({ role: 'user', modules: ['storage'] })).toEqual({ allowed: true, access: 'write' });
    expect(decideDriveAccess({ role: 'user', modules: ['credit', 'storage'] })).toEqual({ allowed: true, access: 'write' });
  });

  it('User chỉ có module Văn thư chỉ nhận token đọc', () => {
    expect(decideDriveAccess({ role: 'user', modules: ['dispatch'] })).toEqual({ allowed: true, access: 'read' });
  });

  it('User không có module Kho lưu trữ hay Văn thư thì bị từ chối', () => {
    for (const modules of [[], ['credit'], ['rates', 'quiz']]) {
      const d = decideDriveAccess({ role: 'user', modules });
      expect(d.allowed).toBe(false);
      expect((d as { reason: string }).reason).toMatch(/module/);
    }
  });

  it('chưa phân quyền hoặc bị khóa thì bị từ chối, kể cả khi là vai trò quản trị', () => {
    expect(decideDriveAccess({ role: null, modules: null })).toMatchObject({ allowed: false, reason: expect.stringMatching(/chưa được phân quyền/) });
    expect(decideDriveAccess({ role: 'master_admin', modules: null, banned: true })).toMatchObject({ allowed: false, reason: expect.stringMatching(/bị khóa/) });
  });

  it('user bị tắt storage trong DisabledFeatures thì không nhận quyền write, còn dispatch thì hạ xuống read', () => {
    expect(decideDriveAccess({ role: 'user', modules: null, disabledFeatures: ['storage'] })).toEqual({ allowed: true, access: 'read' });
    expect(decideDriveAccess({ role: 'user', modules: ['storage', 'dispatch'], disabledFeatures: ['storage'] })).toEqual({ allowed: true, access: 'read' });
    expect(decideDriveAccess({ role: 'user', modules: ['storage'], disabledFeatures: ['storage'] })).toMatchObject({ allowed: false });
  });

  it('user bị tắt dispatches hoặc dispatch trong DisabledFeatures thì không nhận quyền read qua Văn thư', () => {
    expect(decideDriveAccess({ role: 'user', modules: ['dispatch'], disabledFeatures: ['dispatches'] })).toMatchObject({ allowed: false });
    expect(decideDriveAccess({ role: 'user', modules: ['dispatch'], disabledFeatures: ['dispatch'] })).toMatchObject({ allowed: false });
    expect(decideDriveAccess({ role: 'user', modules: null, disabledFeatures: ['storage', 'dispatches'] })).toMatchObject({ allowed: false });
    expect(decideDriveAccess({ role: 'user', modules: ['storage', 'dispatch'], disabledFeatures: ['dispatches'] })).toEqual({ allowed: true, access: 'write' });
  });

  it('quản trị không bị chặn bởi DisabledFeatures', () => {
    for (const role of ['master_admin', 'user_admin'] as const) {
      expect(decideDriveAccess({ role, modules: [], disabledFeatures: ['storage', 'dispatches'] })).toEqual({ allowed: true, access: 'write' });
    }
  });
});

describe('resolveUserModulesRow (fail-closed)', () => {
  it('chỉ fallback null khi bảng UserModules chưa tồn tại (42P01 hoặc PGRST205)', () => {
    expect(resolveUserModulesRow({ data: null, error: { code: '42P01', message: 'relation does not exist' } })).toEqual({
      ok: true,
      modules: null,
      disabledFeatures: [],
    });
    expect(resolveUserModulesRow({ data: null, error: { code: 'PGRST205', message: 'table not in schema cache' } })).toEqual({
      ok: true,
      modules: null,
      disabledFeatures: [],
    });
    expect(isMissingTableError({ code: '42P01' })).toBe(true);
    expect(isMissingTableError({ code: 'PGRST205' })).toBe(true);
    expect(isMissingTableError({ code: '57014' })).toBe(false);
  });

  it('mọi lỗi DB hoặc mạng khác đều fail-closed thay vì fallback cấp quyền write', () => {
    for (const error of [
      { code: '08006', message: 'connection failure' },
      { code: '57014', message: 'statement timeout' },
      { code: '42501', message: 'permission denied' },
      { message: 'network error' },
    ]) {
      const res = resolveUserModulesRow({ data: null, error });
      expect(res.ok).toBe(false);
    }
  });

  it('nhận diện lỗi thiếu cột DisabledFeatures (42703 / PGRST204)', () => {
    expect(isMissingColumnError({ code: '42703' })).toBe(true);
    expect(isMissingColumnError({ code: 'PGRST204' })).toBe(true);
    expect(isMissingColumnError({ code: '42P01' })).toBe(false);
  });

  it('trích xuất đúng Modules và DisabledFeatures khi đọc thành công', () => {
    expect(resolveUserModulesRow({ data: null, error: null })).toEqual({ ok: true, modules: null, disabledFeatures: [] });
    expect(resolveUserModulesRow({ data: { Modules: ['dispatch'], DisabledFeatures: ['storage'] }, error: null })).toEqual({
      ok: true,
      modules: ['dispatch'],
      disabledFeatures: ['storage'],
    });
    expect(resolveUserModulesRow({ data: { Modules: [] }, error: null })).toEqual({
      ok: true,
      modules: [],
      disabledFeatures: [],
    });
  });
});

describe('isUserBanned', () => {
  const now = Date.parse('2026-06-01T00:00:00Z');
  it('trả true chỉ khi banned_until còn trong tương lai', () => {
    expect(isUserBanned('2026-06-01T00:00:01Z', now)).toBe(true);
    expect(isUserBanned('2026-06-01T00:00:00Z', now)).toBe(false);
    expect(isUserBanned('2025-01-01T00:00:00Z', now)).toBe(false);
    expect(isUserBanned(null, now)).toBe(false);
    expect(isUserBanned(undefined, now)).toBe(false);
    expect(isUserBanned('khong-hop-le', now)).toBe(false);
  });
});

describe('scopeOf', () => {
  it('ghi dùng quyền drive, đọc dùng drive.readonly', () => {
    expect(scopeOf('write')).toBe(DRIVE_SCOPE_WRITE);
    expect(scopeOf('read')).toBe(DRIVE_SCOPE_READ);
    expect(DRIVE_SCOPE_READ).toContain('readonly');
  });
});

describe('cleanPrivateKey', () => {
  const body = '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----'; // secret-scan-ok
  it('bỏ nháy, dấu phẩy cuối, đổi "\\n" chữ thành xuống dòng', () => {
    expect(cleanPrivateKey(`"${body.replace(/\n/g, '\\n')}",`)).toBe(body);
    expect(cleanPrivateKey(`'${body}'`)).toBe(body);
    expect(cleanPrivateKey(`  ${body}  `)).toBe(body);
  });
  it('chuỗi rỗng thì rỗng', () => {
    expect(cleanPrivateKey('')).toBe('');
  });
});

describe('pemToPkcs8', () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });

  it('đọc PEM PKCS#8 thật, kể cả khi viết "\\n" chữ như trong JSON', () => {
    const der = pemToPkcs8(privateKey);
    expect(der.length).toBeGreaterThan(1000);
    expect(der[0]).toBe(0x30);
    expect(Buffer.from(pemToPkcs8(privateKey.replace(/\n/g, '\\n'))).equals(Buffer.from(der))).toBe(true);
  });

  it('khóa không đúng dạng thì báo lỗi rõ', () => {
    expect(() => pemToPkcs8('khong-phai-khoa')).toThrow(/PKCS#8/);
    expect(() => pemToPkcs8('-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----')).toThrow(/PKCS#8/); // secret-scan-ok
    expect(() => pemToPkcs8('-----BEGIN PRIVATE KEY-----\n!!!\n-----END PRIVATE KEY-----')).toThrow(/ký tự không hợp lệ/); // secret-scan-ok
  });
});

describe('base64UrlEncode', () => {
  it('không có +, /, =', () => {
    expect(base64UrlEncode(new Uint8Array([251, 255, 254]))).toBe('-__-');
    expect(base64UrlEncode('a')).toBe('YQ');
  });
  it('mã hóa UTF-8 đúng', () => {
    expect(base64UrlEncode('Đ')).toBe(Buffer.from('Đ').toString('base64url'));
  });
});

describe('JWT', () => {
  const claims = buildJwtClaims('sa@du-an.iam.gserviceaccount.com', 'read', 1_000_000);

  it('claim đúng mẫu service account: iss, scope, aud, hạn 1 giờ', () => {
    expect(claims).toEqual({
      iss: 'sa@du-an.iam.gserviceaccount.com', scope: DRIVE_SCOPE_READ, aud: TOKEN_URL, iat: 1_000_000, exp: 1_003_600,
    });
  });

  it('phần cần ký là header.payload RS256, giải ra đúng claim', () => {
    const [h, p, extra] = jwtSigningInput(claims).split('.');
    expect(extra).toBeUndefined();
    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(JSON.parse(Buffer.from(p, 'base64url').toString())).toEqual(claims);
  });

  it('ký bằng Web Crypto với khóa PKCS#8 thì xác minh được bằng khóa công khai (đúng cách index.ts ký)', async () => {
    const pair = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
    const key = await crypto.subtle.importKey('pkcs8', pemToPkcs8(pair.privateKey), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const input = jwtSigningInput(claims);
    const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(input)));
    const verifier = createVerify('RSA-SHA256');
    verifier.update(input);
    expect(verifier.verify(pair.publicKey, Buffer.from(base64UrlEncode(sig), 'base64url'))).toBe(true);
  });
});

describe('isTokenFresh', () => {
  it('còn trên 5 phút thì dùng lại, sát hạn thì xin lại', () => {
    expect(isTokenFresh(1000 + 301, 1000)).toBe(true);
    expect(isTokenFresh(1000 + 300, 1000)).toBe(false);
    expect(isTokenFresh(900, 1000)).toBe(false);
  });
});

describe('resolveDriveCredentials', () => {
  const envOf = (vars: Record<string, string>) => (name: string) => vars[name];
  const OAUTH = { GDRIVE_OAUTH_CLIENT_ID: 'cid', GDRIVE_OAUTH_CLIENT_SECRET: 'sec', GDRIVE_OAUTH_REFRESH_TOKEN: 'rt' };
  const SA = { GDRIVE_SA_EMAIL: 'sa@x.iam', GDRIVE_SA_PRIVATE_KEY: 'pem', GDRIVE_SHARED_DRIVE_ID: 'DRV' };

  it('đủ ba secret OAuth thì dùng tài khoản Google, mặc định tạo kho ở gốc My Drive', () => {
    expect(resolveDriveCredentials(envOf(OAUTH))).toEqual({
      ok: true,
      credentials: { mode: 'oauth', clientId: 'cid', clientSecret: 'sec', refreshToken: 'rt', rootFolderId: 'root' },
    });
  });

  it('OAuth thắng service account khi đặt cả hai, và nhận thư mục cha riêng', () => {
    const r = resolveDriveCredentials(envOf({ ...SA, ...OAUTH, GDRIVE_ROOT_FOLDER_ID: ' F1 ' }));
    expect(r).toMatchObject({ ok: true, credentials: { mode: 'oauth', rootFolderId: 'F1' } });
  });

  it('đặt dở OAuth thì báo đúng secret còn thiếu, không lùi về service account', () => {
    expect(resolveDriveCredentials(envOf({ ...SA, GDRIVE_OAUTH_CLIENT_ID: 'cid', GDRIVE_OAUTH_REFRESH_TOKEN: '  ' }))).toEqual({
      ok: false,
      missing: ['GDRIVE_OAUTH_CLIENT_SECRET', 'GDRIVE_OAUTH_REFRESH_TOKEN'],
    });
  });

  it('chưa có OAuth thì vẫn chạy service account với Shared Drive', () => {
    expect(resolveDriveCredentials(envOf(SA))).toEqual({
      ok: true,
      credentials: { mode: 'service_account', email: 'sa@x.iam', privateKey: 'pem', rootFolderId: 'DRV' },
    });
  });

  it('không có gì thì chỉ cách đặt secret OAuth', () => {
    expect(resolveDriveCredentials(envOf({ GDRIVE_SA_EMAIL: 'sa@x.iam' }))).toEqual({ ok: false, missing: [...Object.keys(OAUTH)] });
  });
});

describe('refreshTokenBody', () => {
  it('xin token theo đúng phạm vi của mức quyền', () => {
    expect(refreshTokenBody('cid', 'sec', 'rt', 'write')).toEqual({
      grant_type: 'refresh_token', client_id: 'cid', client_secret: 'sec', refresh_token: 'rt', scope: DRIVE_SCOPE_WRITE,
    });
    expect(refreshTokenBody('cid', 'sec', 'rt', 'read').scope).toBe(DRIVE_SCOPE_READ);
  });
});

describe('drive-token CORS & Cache-Control', () => {
  it('chỉ cấp Access-Control-Allow-Origin cho miền cho phép, kèm Vary: Origin và Cache-Control: no-store', () => {
    const allowed = buildCorsHeaders(
      new Request('https://fixture.local/functions/v1/drive-token', {
        method: 'POST',
        headers: { Origin: 'https://office.felixhome.tech' },
      }),
      { methods: 'POST, OPTIONS', noStore: true },
    );
    expect(allowed['Access-Control-Allow-Origin']).toBe('https://office.felixhome.tech');
    expect(allowed.Vary).toBe('Origin');
    expect(allowed['Cache-Control']).toBe('no-store');

    const denied = buildCorsHeaders(
      new Request('https://fixture.local/functions/v1/drive-token', {
        method: 'POST',
        headers: { Origin: 'https://attacker.example' },
      }),
      { methods: 'POST, OPTIONS', noStore: true },
    );
    expect(denied['Access-Control-Allow-Origin']).toBeUndefined();
    expect(denied.Vary).toBe('Origin');
    expect(denied['Cache-Control']).toBe('no-store');
  });
});
