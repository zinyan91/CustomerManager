BEGIN;

ALTER TABLE public.report_messages
  ADD COLUMN recalled_at timestamptz,
  ADD COLUMN file_key text,
  ADD COLUMN file_name text,
  ADD COLUMN file_size integer,
  ADD COLUMN file_type text,
  ADD CONSTRAINT report_file_valid CHECK (
    (file_key IS NULL AND file_name IS NULL AND file_size IS NULL AND file_type IS NULL) OR
    (file_key IS NOT NULL AND file_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$'
      AND file_name IS NOT NULL AND length(file_name) BETWEEN 1 AND 255
      AND file_size IS NOT NULL AND file_size BETWEEN 1 AND 26214400
      AND file_type IS NOT NULL AND length(file_type) BETWEEN 1 AND 128)
  );
CREATE INDEX report_message_replies ON public.report_messages(reply_to) WHERE reply_to IS NOT NULL;
CREATE UNIQUE INDEX report_message_files ON public.report_messages(file_key) WHERE file_key IS NOT NULL;
GRANT INSERT (file_key,file_name,file_size,file_type) ON public.report_messages TO authenticated;

CREATE TABLE public.report_hidden_messages (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  message_id bigint NOT NULL REFERENCES public.report_messages(id),
  PRIMARY KEY (user_id,message_id)
);
CREATE INDEX report_hidden_by_message ON public.report_hidden_messages(message_id);
ALTER TABLE public.report_hidden_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_hidden_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT(message_id) ON public.report_hidden_messages TO authenticated;
GRANT ALL ON public.report_hidden_messages TO service_role;
CREATE POLICY own_hidden ON public.report_hidden_messages TO authenticated
  USING (user_id=(SELECT auth.uid()) AND (SELECT app_team.account_active() AND public.can_read_department_reports()))
  WITH CHECK (user_id=(SELECT auth.uid()) AND (SELECT app_team.account_active() AND public.can_read_department_reports()));
CREATE POLICY report_hide_for_me ON public.report_messages AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT EXISTS (SELECT FROM public.report_hidden_messages h
    WHERE h.user_id=(SELECT auth.uid()) AND h.message_id=report_messages.id));

CREATE FUNCTION public.report_chat_user() RETURNS uuid
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $$ SELECT auth.uid() WHERE app_team.account_active() AND public.can_read_department_reports() $$;

CREATE FUNCTION app_team.check_report_attachment()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE source public.report_messages%ROWTYPE;
BEGIN
  IF NEW.file_key IS NOT NULL AND split_part(NEW.file_key,'/',1) <> auth.uid()::text THEN
    RAISE EXCEPTION 'Tệp không thuộc người gửi.';
  END IF;
  IF NEW.reply_to IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(NEW.reply_to);
    SELECT * INTO source FROM public.report_messages
      WHERE id=NEW.reply_to AND recalled_at IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Tin nhắn không còn khả dụng.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION app_team.check_report_attachment() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER report_attachment BEFORE INSERT ON public.report_messages
  FOR EACH ROW EXECUTE FUNCTION app_team.check_report_attachment();

CREATE FUNCTION app_team.recall_report_message(message_id bigint)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE old_key text;
BEGIN
  IF public.report_chat_user() IS NULL THEN RAISE EXCEPTION 'Không có quyền thu hồi.'; END IF;
  PERFORM pg_advisory_xact_lock(message_id);
  SELECT file_key INTO old_key FROM public.report_messages
    WHERE id=message_id AND sender_id=auth.uid() AND recalled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Chỉ người gửi được thu hồi tin nhắn của mình.'; END IF;
  UPDATE public.report_messages SET body='Tin nhắn đã được thu hồi', recalled_at=clock_timestamp(),
    file_key=NULL,file_name=NULL,file_type=NULL,file_size=NULL,reply_to=NULL,reply_text=NULL,reply_name=NULL WHERE id=message_id;
  UPDATE public.report_messages SET reply_text='Tin nhắn đã được thu hồi' WHERE reply_to=message_id;
  IF old_key IS NOT NULL AND NOT EXISTS (SELECT FROM public.report_messages WHERE file_key=old_key) THEN
    RETURN old_key;
  END IF;
  RETURN NULL;
END;
$$;
CREATE FUNCTION public.recall_report_message(message_id bigint)
RETURNS text LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT app_team.recall_report_message(message_id) $$;
REVOKE ALL ON FUNCTION public.report_chat_user(),app_team.recall_report_message(bigint),public.recall_report_message(bigint) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.report_chat_user(),app_team.recall_report_message(bigint),public.recall_report_message(bigint) TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
