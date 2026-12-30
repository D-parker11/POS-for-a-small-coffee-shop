BEGIN;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS refund_count integer NOT NULL DEFAULT 0;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS cash_refund_khr bigint NOT NULL DEFAULT 0;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS refunded_khr bigint NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded jsonb NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS refunds(
 id serial PRIMARY KEY, token uuid NOT NULL UNIQUE, order_id integer NOT NULL REFERENCES orders(id),
 lines jsonb NOT NULL, amount bigint NOT NULL CHECK(amount>0), reason text NOT NULL,
 requested_by bigint NOT NULL REFERENCES staff(id), requested_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined')),
 decided_by bigint REFERENCES staff(id), decided_at timestamptz, shift_id integer REFERENCES shifts(id),
 restocked boolean NOT NULL DEFAULT false
);
DROP TRIGGER IF EXISTS refund_decision ON refunds;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS completed_by bigint REFERENCES staff(id);
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS restore_requested boolean NOT NULL DEFAULT false;
ALTER TABLE refunds DROP CONSTRAINT IF EXISTS refunds_status_check;
ALTER TABLE refunds ADD CONSTRAINT refunds_status_check CHECK(status IN ('pending','approved','completed','declined'));
-- Old approvals already posted to a shift. Do not replay their financial effects.
UPDATE refunds SET status='completed',completed_at=decided_at WHERE status='approved' AND shift_id IS NOT NULL;
DROP INDEX IF EXISTS pending_refund;
CREATE UNIQUE INDEX IF NOT EXISTS active_refund ON refunds(order_id) WHERE status IN ('pending','approved');
CREATE INDEX IF NOT EXISTS refunds_date ON refunds(decided_at);
CREATE OR REPLACE FUNCTION apply_refund() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE sale orders%ROWTYPE; item jsonb; idx text; qty integer; complete boolean;
BEGIN
 IF OLD.status='pending' AND NEW.status IN ('approved','declined') THEN RETURN NEW; END IF;
 IF OLD.status<>'approved' OR NEW.status<>'completed' THEN
  RAISE EXCEPTION 'Invalid refund transition' USING ERRCODE='P5002';
 END IF;
 SELECT * INTO STRICT sale FROM orders WHERE id=NEW.order_id FOR UPDATE;
 NEW.restocked:=OLD.restore_requested AND sale.stage='sent' AND EXISTS(SELECT 1 FROM order_usage WHERE order_id=sale.id);
 FOR item IN SELECT value FROM jsonb_array_elements(NEW.lines) LOOP
  idx:=item->>'idx';
  qty:=coalesce((sale.refunded->>idx)::int,0)+(item->>'qty')::int;
  IF qty>(sale.lines->(idx::int)->>'qty')::int THEN RAISE EXCEPTION 'Over refund' USING ERRCODE='P5002'; END IF;
  sale.refunded:=jsonb_set(sale.refunded,ARRAY[idx],to_jsonb(qty));
 END LOOP;
 complete:=NOT EXISTS(SELECT 1 FROM jsonb_array_elements(sale.lines) WITH ORDINALITY AS x(line,pos)
  WHERE (line->>'qty')::int>coalesce((sale.refunded->>((pos-1)::text))::int,0));
 UPDATE shifts SET refund_count=refund_count+1, refunded_khr=refunded_khr+NEW.amount,
  cash_refund_khr=cash_refund_khr+CASE WHEN sale.method='cash' THEN NEW.amount ELSE 0 END,
  sales_khr=sales_khr-NEW.amount WHERE id=NEW.shift_id AND opened_by=NEW.completed_by AND closed_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Shift unavailable' USING ERRCODE='P5001'; END IF;
 IF NEW.restocked THEN
   INSERT INTO stock_log(ingredient_id,delta,reason,staff_id,note)
    SELECT u.ingredient_id,sum(u.per_item*(l->>'qty')::int),'refund',NEW.completed_by,'Refund #'||NEW.id
    FROM order_usage u JOIN jsonb_array_elements(NEW.lines) l ON u.line_index=(l->>'idx')::int
    WHERE u.order_id=sale.id GROUP BY u.ingredient_id HAVING sum(u.per_item*(l->>'qty')::int)>0;
 END IF;
 UPDATE orders SET refunded=sale.refunded,version=version+1,
  stage=CASE WHEN complete THEN 'served' ELSE stage END WHERE id=sale.id;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS refund_decision ON refunds;
CREATE TRIGGER refund_decision BEFORE UPDATE ON refunds FOR EACH ROW EXECUTE FUNCTION apply_refund();
COMMIT;
