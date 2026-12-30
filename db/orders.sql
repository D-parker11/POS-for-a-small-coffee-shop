CREATE TABLE IF NOT EXISTS orders (
 id serial PRIMARY KEY, token uuid UNIQUE NOT NULL,
 cashier bigint NOT NULL REFERENCES staff(id),
 kind text NOT NULL CHECK(kind IN ('dine','away')),
 label text NOT NULL,
 lines jsonb NOT NULL,
 total bigint NOT NULL,
 rate integer NOT NULL,
 stage text NOT NULL CHECK(stage IN ('held','waiting','sent','preparing','ready','served','cancelled')),
 method text CHECK(method IN ('cash','qr','card','other')),
 paid_by bigint REFERENCES staff(id), paid_at timestamptz,
 version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now()
);
BEGIN;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS business_day date;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS daily_no integer;
WITH ranked AS (
 SELECT id,(created_at AT TIME ZONE 'Asia/Phnom_Penh')::date AS day,
 row_number() OVER (PARTITION BY (created_at AT TIME ZONE 'Asia/Phnom_Penh')::date ORDER BY id) AS n
 FROM orders WHERE daily_no IS NULL
)
UPDATE orders o SET business_day=r.day,daily_no=r.n FROM ranked r WHERE o.id=r.id;
ALTER TABLE orders ALTER COLUMN daily_no SET NOT NULL;
ALTER TABLE orders ALTER COLUMN business_day SET NOT NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS parent_id integer REFERENCES orders(id);
CREATE UNIQUE INDEX IF NOT EXISTS root_day_number ON orders(business_day,daily_no) WHERE parent_id IS NULL;
DROP INDEX IF EXISTS orders_day_number;
CREATE INDEX IF NOT EXISTS orders_parent ON orders(parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS orders_paid_time ON orders(paid_at);
CREATE TABLE IF NOT EXISTS day_numbers(day date PRIMARY KEY, last_no integer NOT NULL);
INSERT INTO day_numbers SELECT business_day,max(daily_no) FROM orders GROUP BY business_day
ON CONFLICT(day) DO UPDATE SET last_no=greatest(day_numbers.last_no,excluded.last_no);
CREATE OR REPLACE FUNCTION assign_order_number() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.parent_id IS NOT NULL THEN
  SELECT daily_no,business_day,kind,label INTO NEW.daily_no,NEW.business_day,NEW.kind,NEW.label
  FROM orders WHERE id=NEW.parent_id AND parent_id IS NULL AND method IS NOT NULL
   AND stage IN ('sent','preparing','ready') FOR UPDATE;
  IF NOT FOUND OR NEW.stage<>'sent' THEN
   RAISE EXCEPTION 'Original order unavailable' USING ERRCODE='P5003';
  END IF;
  RETURN NEW;
 END IF;
 NEW.business_day := (NEW.created_at AT TIME ZONE 'Asia/Phnom_Penh')::date;
 INSERT INTO day_numbers VALUES(NEW.business_day,1)
 ON CONFLICT(day) DO UPDATE SET last_no=day_numbers.last_no+1
 RETURNING last_no INTO NEW.daily_no;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS number_order ON orders;
CREATE TRIGGER number_order BEFORE INSERT ON orders FOR EACH ROW EXECUTE FUNCTION assign_order_number();
COMMIT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cash_details jsonb;
