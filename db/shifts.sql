BEGIN;
CREATE TABLE IF NOT EXISTS shifts(
 id serial PRIMARY KEY,
 opened_by bigint NOT NULL REFERENCES staff(id),
 opened_at timestamptz NOT NULL DEFAULT now(),
 opening_khr bigint NOT NULL CHECK(opening_khr>=0),
 opening_cents bigint NOT NULL CHECK(opening_cents>=0),
 received_khr bigint NOT NULL DEFAULT 0, received_cents bigint NOT NULL DEFAULT 0,
 change_khr bigint NOT NULL DEFAULT 0, change_cents bigint NOT NULL DEFAULT 0,
 paid_count integer NOT NULL DEFAULT 0, sales_khr bigint NOT NULL DEFAULT 0,
 closed_by bigint REFERENCES staff(id), closed_at timestamptz,
 counted_khr bigint CHECK(counted_khr>=0), counted_cents bigint CHECK(counted_cents>=0),
 note text NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_drawer ON shifts ((1)) WHERE closed_at IS NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shift_id integer REFERENCES shifts(id);
CREATE OR REPLACE FUNCTION post_shift_payment() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c jsonb;
BEGIN
 IF NEW.paid_at IS NULL OR (TG_OP='UPDATE' AND OLD.paid_at IS NOT NULL) THEN RETURN NEW; END IF;
 IF NEW.method='cash' THEN c:=NEW.cash_details; END IF;
 UPDATE shifts SET paid_count=paid_count+1, sales_khr=sales_khr+NEW.total,
  received_khr=received_khr+coalesce((c->>'riel')::bigint,0),
  received_cents=received_cents+coalesce((c->>'cents')::bigint,0),
  change_khr=change_khr+coalesce((c->>'changeRiel')::bigint,0),
  change_cents=change_cents+coalesce((c->>'changeCents')::bigint,0)
 WHERE id=NEW.shift_id AND opened_by=NEW.paid_by AND closed_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Shift unavailable' USING ERRCODE='P5001'; END IF;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS shift_payment ON orders;
CREATE TRIGGER shift_payment AFTER INSERT OR UPDATE OF paid_at ON orders FOR EACH ROW EXECUTE FUNCTION post_shift_payment();
COMMIT;
