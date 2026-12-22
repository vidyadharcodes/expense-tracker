-- Run once with psql against the upgraded PostgreSQL database, with the app stopped.
-- Example: psql -d expense_tracker -v tracker_owner=alice -f assign-legacy.sql
-- Only use this if ALL pre-account data belongs to this verified user.
\set ON_ERROR_STOP on
BEGIN;
SELECT set_config('tracker.legacy_owner', :'tracker_owner', true);

DO $$
DECLARE
    target_name text := current_setting('tracker.legacy_owner');
BEGIN
    IF NOT EXISTS (SELECT 1 FROM tracker_account WHERE username = target_name) THEN
        RAISE EXCEPTION 'Register and verify the target account before importing';
    END IF;

    UPDATE transactions SET owner_name = target_name WHERE owner_name IS NULL;
    UPDATE recurring_rule SET owner_name = target_name WHERE owner_name IS NULL;
    IF to_regclass('monthly_budget') IS NOT NULL THEN
        -- A conflicting month aborts the transaction instead of overwriting a budget.
        INSERT INTO account_budget (owner_name, period, amount)
            SELECT target_name, period, amount FROM monthly_budget;
        ALTER TABLE monthly_budget RENAME TO monthly_budget_imported;
    END IF;
END $$;
COMMIT;
