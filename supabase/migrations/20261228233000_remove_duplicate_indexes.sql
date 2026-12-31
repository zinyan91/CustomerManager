BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '10s';

DO $$
DECLARE
  pair record;
  old_idx regclass;
BEGIN
  FOR pair IN SELECT * FROM (VALUES
    ('IX_Collaterals_CustomerId', 'idx_collaterals_customer_id'),
    ('idx_collaterals_customer', 'idx_collaterals_customer_id'),
    ('idx_credit_contracts_customer', 'idx_credit_contracts_customer_id'),
    ('IX_LoanContracts_CustomerId', 'idx_loan_contracts_customer_id'),
    ('idx_loancontracts_customer', 'idx_loan_contracts_customer_id'),
    ('idx_loan_contracts_credit_contract', 'idx_loan_contracts_credit_contract_id')
  ) AS pairs(obsolete, retained)
  LOOP
    old_idx := to_regclass(format('public.%I', pair.obsolete));
    CONTINUE WHEN old_idx IS NULL;
    IF NOT EXISTS (
      SELECT FROM pg_index a JOIN pg_index k ON k.indrelid = a.indrelid
      WHERE a.indexrelid = old_idx
        AND k.indexrelid = to_regclass(format('public.%I', pair.retained))
        AND k.indisvalid AND k.indisready AND k.indislive
        AND NOT (a.indisunique OR a.indisclustered OR a.indisreplident OR a.indisexclusion)
        AND replace(pg_get_indexdef(a.indexrelid), format('CREATE INDEX %I ON ', pair.obsolete), 'ON ')
          = replace(pg_get_indexdef(k.indexrelid), format('CREATE INDEX %I ON ', pair.retained), 'ON ')
    ) THEN
      RAISE EXCEPTION 'Cannot safely replace % with %', pair.obsolete, pair.retained;
    END IF;
    EXECUTE format('DROP INDEX public.%I RESTRICT', pair.obsolete);
  END LOOP;
END $$;
COMMIT;
