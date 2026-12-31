BEGIN;
ALTER TABLE public.report_messages ADD COLUMN reactions jsonb NOT NULL DEFAULT '{}';

CREATE FUNCTION public.react_report_message(target_id bigint, icon text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := auth.uid(); result jsonb;
BEGIN
  IF actor IS NULL OR (app_team.account_active() AND public.can_read_department_reports()) IS NOT TRUE THEN
    RAISE EXCEPTION 'Bạn không có quyền chat';
  END IF;
  IF icon IS NULL OR icon NOT IN ('❤️','👍','😂','😮','😢','😡') THEN
    RAISE EXCEPTION 'Cảm xúc không hợp lệ';
  END IF;
  UPDATE public.report_messages SET reactions = CASE
    WHEN reactions ->> actor::text = icon THEN reactions - actor::text
    ELSE reactions || jsonb_build_object(actor::text, icon) END
  WHERE id = target_id AND recalled_at IS NULL AND NOT EXISTS (
    SELECT FROM public.report_hidden_messages WHERE message_id = target_id AND user_id = actor
  ) RETURNING reactions INTO result;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tin nhắn không còn khả dụng'; END IF;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.react_report_message(bigint,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.react_report_message(bigint,text) TO authenticated;
COMMIT;
