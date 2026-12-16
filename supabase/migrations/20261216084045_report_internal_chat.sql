BEGIN;

CREATE TABLE public.report_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sender_id uuid NOT NULL DEFAULT auth.uid(),
  sender_name text NOT NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('master_admin','user_admin')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000 AND body ~ '[^[:space:]]'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  reply_to bigint REFERENCES public.report_messages(id),
  reply_name text,
  reply_text text
);

ALTER TABLE public.report_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT (body, reply_to) ON public.report_messages TO authenticated;
GRANT ALL ON public.report_messages TO service_role;

CREATE POLICY report_chat_read ON public.report_messages FOR SELECT TO authenticated
USING ((SELECT app_team.account_active() AND public.can_read_department_reports()));

CREATE POLICY report_chat_send ON public.report_messages FOR INSERT TO authenticated
WITH CHECK (sender_id = (SELECT auth.uid())
  AND (SELECT app_team.account_active() AND public.can_read_department_reports()));

CREATE FUNCTION app_team.stamp_report_message()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  SELECT coalesce(nullif(trim(r."FullName"), ''), CASE WHEN r."Role"='master_admin' THEN 'Admin' ELSE 'SRBO' END), r."Role"
    INTO NEW.sender_name, NEW.sender_role
    FROM public."UserRoles" r
    WHERE r."UserId" = (SELECT auth.uid()) AND r."Role" IN ('master_admin','user_admin');
  IF NOT FOUND OR NOT app_team.account_active() THEN
    RAISE EXCEPTION 'Bạn không có quyền gửi tin nhắn.' USING ERRCODE = '42501';
  END IF;
  IF NEW.reply_to IS NOT NULL THEN
    SELECT sender_name, left(body, 160) INTO STRICT NEW.reply_name, NEW.reply_text
      FROM public.report_messages WHERE id = NEW.reply_to;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_team.stamp_report_message() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER report_message_author BEFORE INSERT ON public.report_messages
  FOR EACH ROW EXECUTE FUNCTION app_team.stamp_report_message();

ALTER PUBLICATION supabase_realtime ADD TABLE public.report_messages;
NOTIFY pgrst, 'reload schema';
COMMIT;
