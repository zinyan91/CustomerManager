BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public."CreditContracts"
  ADD COLUMN "IsUnsecured" boolean,
  ADD CONSTRAINT "credit_contract_unsecured_has_no_collateral"
    CHECK ("IsUnsecured" IS DISTINCT FROM true OR nullif(btrim("CollateralIds"), '') IS NULL);

COMMIT;
