BEGIN;
CREATE TABLE IF NOT EXISTS ingredients(
 id serial PRIMARY KEY, name text NOT NULL, unit text NOT NULL CHECK(unit IN ('g','ml','pcs')),
 threshold numeric(18,3) NOT NULL CHECK(threshold>=0)
);
CREATE UNIQUE INDEX IF NOT EXISTS ingredient_name ON ingredients(lower(name));
CREATE TABLE IF NOT EXISTS recipes(
 product_id integer REFERENCES products(id), ingredient_id integer REFERENCES ingredients(id),
 size text CHECK(size IN ('all','S','M','L')),
 amount numeric(18,3) NOT NULL CHECK(amount>=0),
 per_shot numeric(18,3) NOT NULL CHECK(per_shot>=0),
 PRIMARY KEY(product_id,ingredient_id,size)
);
CREATE TABLE IF NOT EXISTS stock_log(
 id bigserial PRIMARY KEY, ingredient_id integer NOT NULL REFERENCES ingredients(id),
 delta numeric(24,3) NOT NULL, reason text NOT NULL, staff_id bigint REFERENCES staff(id),
 order_id integer REFERENCES orders(id), note text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(), request_id uuid UNIQUE,
 UNIQUE(order_id,ingredient_id)
);
CREATE INDEX IF NOT EXISTS stock_by_ingredient ON stock_log(ingredient_id);
CREATE OR REPLACE VIEW stock_balance AS
 SELECT i.*,coalesce(sum(l.delta),0) AS balance
 FROM ingredients i LEFT JOIN stock_log l ON i.id=l.ingredient_id GROUP BY i.id;
CREATE OR REPLACE FUNCTION consume_recipe() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.stage <> 'sent' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND OLD.stage NOT IN ('held','waiting') THEN RETURN NEW; END IF;
 INSERT INTO stock_log(ingredient_id,delta,reason,order_id)
 SELECT ingredient_id,-sum(used),'order',NEW.id FROM (
  SELECT DISTINCT ON (pos,r.ingredient_id) pos,r.ingredient_id,
   (r.amount+r.per_shot*coalesce((line->>'shots')::int,0))*(line->>'qty')::int AS used
  FROM jsonb_array_elements(NEW.lines) WITH ORDINALITY AS items(line,pos)
  JOIN recipes r ON r.product_id=(line->>'id')::int
   AND (r.size='all' OR r.size=line->>'size')
  ORDER BY pos,r.ingredient_id,(r.size='all')
 ) parts GROUP BY ingredient_id HAVING sum(used)>0
 ON CONFLICT(order_id,ingredient_id) DO NOTHING;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS stock_on_send ON orders;
CREATE TRIGGER stock_on_send AFTER INSERT OR UPDATE OF stage ON orders
 FOR EACH ROW EXECUTE FUNCTION consume_recipe();
COMMIT;
