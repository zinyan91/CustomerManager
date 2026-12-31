import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

let db: PGlite;
const actor = async (id: number) => {
  await db.exec(`RESET ROLE; SET request.jwt.claim.sub='00000000-0000-4000-8000-00000000000${id}'; SET ROLE authenticated;`);
};

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE PUBLICATION supabase_realtime;
    CREATE SCHEMA auth; CREATE SCHEMA app_team;
    GRANT USAGE ON SCHEMA app_team,auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('request.jwt.claim.sub')::uuid $$;
    CREATE TABLE public."UserRoles" ("UserId" uuid PRIMARY KEY, "FullName" text, "Role" text);
    GRANT SELECT ON public."UserRoles" TO authenticated;
    INSERT INTO public."UserRoles" VALUES
      ('00000000-0000-4000-8000-000000000001','An','master_admin'),
      ('00000000-0000-4000-8000-000000000002','Bình','user_admin'),
      ('00000000-0000-4000-8000-000000000003','Chi','user'),
      ('00000000-0000-4000-8000-000000000004','Dũng','user_admin');
    CREATE FUNCTION app_team.account_active() RETURNS boolean LANGUAGE sql AS $$ SELECT right(auth.uid()::text,1)<>'4' $$;
    CREATE FUNCTION public.can_read_department_reports() RETURNS boolean LANGUAGE sql AS $$
      SELECT EXISTS(SELECT FROM public."UserRoles" WHERE "UserId"=auth.uid() AND "Role" IN ('master_admin','user_admin')) $$;
  `);
  await db.exec(readFileSync('supabase/migrations/20261216084045_report_internal_chat.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261216085103_report_chat_files.sql', 'utf8'));
  await actor(1);
  await db.exec("INSERT INTO public.report_messages(body) VALUES ('Xin chào')");
}, 30000);
afterAll(async () => { await db.close(); });

it('giới hạn cảm xúc theo người dùng và tin còn xem được', async () => {
  await db.exec('RESET ROLE');
  await db.exec(readFileSync('supabase/migrations/20261231130000_chat_reactions.sql', 'utf8'));
  await actor(1);
  const { rows: [row] } = await db.query<{ id: number }>("INSERT INTO public.report_messages(body) VALUES ('Emoji') RETURNING id");
  const react = (icon: string) => db.query('SELECT public.react_report_message($1,$2)', [row.id, icon]);
  await react('👍');
  await actor(2);
  await react('❤️');
  await react('😮');
  const values = async () => (await db.query('SELECT (SELECT count(*)::int FROM jsonb_each(reactions)) AS n FROM public.report_messages WHERE id=$1', [row.id])).rows;
  expect(await values()).toEqual([{ n: 2 }]);
  await react('😮');
  expect(await values()).toEqual([{ n: 1 }]);
  await expect(react('x')).rejects.toThrow(/hợp lệ/);
  await db.query('INSERT INTO public.report_hidden_messages(message_id) VALUES ($1)', [row.id]);
  await expect(react('👍')).rejects.toThrow(/khả dụng/);
  for (const id of [3, 4]) {
    await actor(id);
    await expect(react('👍')).rejects.toThrow(/quyền/);
  }
  await actor(1);
  await db.query('SELECT public.recall_report_message($1)', [row.id]);
  await expect(react('👍')).rejects.toThrow(/khả dụng/);
});

it('SRBO đọc và trả lời Admin, máy chủ gắn tên thật và trích dẫn', async () => {
  await actor(2);
  await db.exec("INSERT INTO public.report_messages(body,reply_to) VALUES ('Đã nhận',1)");
  await actor(1);
  expect((await db.query('SELECT sender_name,sender_role,reply_text FROM public.report_messages WHERE reply_to=1')).rows)
    .toEqual([{ sender_name: 'Bình', sender_role: 'user_admin', reply_text: 'Xin chào' }]);
});
it.each([3, 4])('chặn đọc và gửi với tài khoản không đủ quyền %i', async id => {
  await actor(id);
  expect((await db.query('SELECT * FROM public.report_messages')).rows).toEqual([]);
  await expect(db.exec("INSERT INTO public.report_messages(body) VALUES ('x')")).rejects.toThrow(/không có quyền/);
});
it('chặn giả danh, sửa, xóa và đọc ẩn danh', async () => {
  await actor(2);
  await expect(db.exec("INSERT INTO public.report_messages(body,sender_name) VALUES ('x','An')")).rejects.toThrow(/permission denied/);
  await expect(db.exec("UPDATE public.report_messages SET body='x'")).rejects.toThrow(/permission denied/);
  await expect(db.exec('DELETE FROM public.report_messages')).rejects.toThrow(/permission denied/);
  await db.exec('RESET ROLE; SET ROLE anon');
  await expect(db.query('SELECT * FROM public.report_messages')).rejects.toThrow(/permission denied/);
});

it('xóa riêng không làm mất tin của người còn lại', async () => {
  await actor(1);
  const { rows: [row] } = await db.query<{ id: number }>("INSERT INTO public.report_messages(body) VALUES ('Tin riêng') RETURNING id");
  await actor(2);
  await db.query('INSERT INTO public.report_hidden_messages(message_id) VALUES ($1)', [row.id]);
  expect((await db.query('SELECT * FROM public.report_messages WHERE id=$1', [row.id])).rows).toHaveLength(0);
  await actor(1);
  expect((await db.query('SELECT * FROM public.report_messages WHERE id=$1', [row.id])).rows).toHaveLength(1);
});

it('thu hồi chỉ dành cho tác giả và ẩn cả tệp lẫn trích dẫn', async () => {
  const key = '00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002';
  const insert = "INSERT INTO public.report_messages(body,file_key,file_name,file_size,file_type) VALUES ('Tệp',$1,'a.pdf',2,'application/pdf') RETURNING id";
  await actor(2);
  await expect(db.query(insert, [key])).rejects.toThrow(/không thuộc/);
  await actor(1);
  const { rows: [row] } = await db.query<{ id: number }>(insert, [key]);
  await actor(2);
  await db.query("INSERT INTO public.report_messages(body,reply_to) VALUES ('OK',$1)", [row.id]);
  const recall = 'SELECT public.recall_report_message($1) AS key';
  await expect(db.query(recall, [row.id])).rejects.toThrow(/người gửi/);
  await actor(1);
  expect((await db.query(recall, [row.id])).rows).toEqual([{ key }]);
  await actor(2);
  expect((await db.query('SELECT file_key,body FROM public.report_messages WHERE id=$1', [row.id])).rows)
    .toEqual([{ file_key: null, body: 'Tin nhắn đã được thu hồi' }]);
  expect((await db.query('SELECT reply_text FROM public.report_messages WHERE reply_to=$1', [row.id])).rows)
    .toEqual([{ reply_text: 'Tin nhắn đã được thu hồi' }]);
  await expect(db.query("INSERT INTO public.report_messages(body,reply_to) VALUES ('OK',$1)", [row.id])).rejects.toThrow(/không còn/);
});
