BEGIN;

CREATE TABLE IF NOT EXISTS app_deposits."TransferHistory" (
  "Id" bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "CustomerId" bigint NOT NULL,
  "PreviousCode" text,
  "NewCode" text NOT NULL,
  "TransferredBy" uuid NOT NULL,
  "TransferredAt" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app_deposits."TransferHistory" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_deposits."TransferHistory" FROM PUBLIC, anon, authenticated;
GRANT SELECT ON app_deposits."TransferHistory" TO service_role;

CREATE OR REPLACE FUNCTION public.deposit_assignment_codes()
RETURNS TABLE ("CustomerId" bigint, "OfficerCode" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT a."CustomerId", a."OfficerCode"
  FROM app_deposits."CustomerAssignments" a
  WHERE (SELECT public.has_module('credit'))
    AND (SELECT app_team.account_active())
    AND (SELECT public.can_use_workspace_feature('savings-pledge'))
    AND public.can_access_customer(a."CustomerId");
$$;

CREATE OR REPLACE FUNCTION public.deposit_transfer_recipients()
RETURNS TABLE ("Code" text, "Name" text, "UserId" uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT o."Code"::text, o."Name"::text, o."UserId"
  FROM public."LoanOfficers" o
  JOIN public."UserRoles" r ON r."UserId" = o."UserId"
  JOIN auth.users u ON u.id = o."UserId"
  LEFT JOIN public."UserModules" m ON m."UserId" = o."UserId"
  WHERE (SELECT public.is_master_admin())
    AND (SELECT app_team.account_active())
    AND (SELECT public.can_use_workspace_feature('savings-pledge'))
    AND o."Position" IN ('controller', 'teller_cashier')
    AND r."Role" = 'user' AND u.deleted_at IS NULL
    AND (u.banned_until IS NULL OR u.banned_until <= now())
    AND (m."UserId" IS NULL OR (
      m."Modules" && ARRAY['credit', 'deposit']::text[]
      AND NOT ('savings-pledge' = ANY(m."DisabledFeatures"))
    ));
$$;

CREATE OR REPLACE FUNCTION public.transfer_deposit_customer(
  p_customer_id bigint, p_previous_code text, p_new_code text, p_recipient uuid
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  current_code text;
BEGIN
  IF public.is_master_admin() IS NOT TRUE OR app_team.account_active() IS NOT TRUE
    OR public.can_use_workspace_feature('savings-pledge') IS NOT TRUE THEN
    RAISE EXCEPTION 'Bạn không có quyền chuyển giao khách hàng tiền gửi.' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public."Customers" c
    WHERE c."Id" = p_customer_id AND c."ArchivedAt" IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.customer_portfolio_classification_v2(ARRAY[p_customer_id]) c
    WHERE c."CustomerId" = p_customer_id AND c."HasDeposit"
  ) THEN
    RAISE EXCEPTION 'Khách hàng không còn trong danh sách tiền gửi đang hoạt động.';
  END IF;

  SELECT a."OfficerCode" INTO current_code FROM app_deposits."CustomerAssignments" a
    WHERE a."CustomerId" = p_customer_id FOR UPDATE;
  IF current_code IS DISTINCT FROM p_previous_code THEN
    RAISE EXCEPTION 'Phân công tiền gửi đã thay đổi. Vui lòng tải lại danh sách.';
  END IF;
  IF current_code = p_new_code THEN
    RAISE EXCEPTION 'Nhân sự này đang phụ trách tiền gửi của khách hàng.';
  END IF;

  PERFORM 1 FROM public."LoanOfficers" o
    WHERE o."Code" = p_new_code AND o."UserId" = p_recipient FOR SHARE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.deposit_transfer_recipients() r
    WHERE r."Code" = p_new_code AND r."UserId" = p_recipient
  ) THEN
    RAISE EXCEPTION 'Người nhận không đủ điều kiện quản lý tiền gửi.';
  END IF;

  INSERT INTO app_deposits."CustomerAssignments" ("CustomerId", "OfficerCode")
    VALUES (p_customer_id, p_new_code)
    ON CONFLICT ("CustomerId") DO UPDATE SET "OfficerCode" = EXCLUDED."OfficerCode";
  INSERT INTO app_deposits."TransferHistory" ("CustomerId", "PreviousCode", "NewCode", "TransferredBy")
    VALUES (p_customer_id, current_code, p_new_code, auth.uid());
  RETURN p_new_code;
END;
$$;

REVOKE ALL ON FUNCTION public.deposit_assignment_codes(), public.deposit_transfer_recipients(),
  public.transfer_deposit_customer(bigint, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.deposit_assignment_codes(), public.deposit_transfer_recipients(),
  public.transfer_deposit_customer(bigint, text, text, uuid) TO authenticated;

COMMIT;
