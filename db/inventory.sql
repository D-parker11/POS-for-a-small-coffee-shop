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
CREATE TABLE IF NOT EXISTS order_usage(
 order_id integer REFERENCES orders(id), line_index integer, ingredient_id integer REFERENCES ingredients(id),
 per_item numeric NOT NULL, PRIMARY KEY(order_id,line_index,ingredient_id)
);
CREATE OR REPLACE FUNCTION consume_recipe() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE skip_count integer:=0;
BEGIN
 IF NEW.stage <> 'sent' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND OLD.stage NOT IN ('held','waiting') THEN
  IF OLD.stage<>'sent' OR OLD.method IS NOT NULL OR jsonb_array_length(NEW.lines)<=jsonb_array_length(OLD.lines) THEN RETURN NEW; END IF;
  skip_count:=jsonb_array_length(OLD.lines);
 END IF;
 INSERT INTO order_usage
  SELECT DISTINCT ON (pos,r.ingredient_id) NEW.id,pos-1,r.ingredient_id,
   r.amount+r.per_shot*coalesce((line->>'shots')::int,0)
  FROM jsonb_array_elements(NEW.lines) WITH ORDINALITY AS items(line,pos)
  JOIN recipes r ON r.product_id=(line->>'id')::int
   AND (r.size='all' OR r.size=line->>'size')
  WHERE pos>skip_count
  ORDER BY pos,r.ingredient_id,(r.size='all')
 ON CONFLICT DO NOTHING;
 IF skip_count>0 THEN
  INSERT INTO stock_log(ingredient_id,delta,reason,staff_id,note)
   SELECT ingredient_id,-sum(per_item*(NEW.lines->line_index->>'qty')::int),'order',NEW.paid_by,'Additional items #'||NEW.daily_no
   FROM order_usage WHERE order_id=NEW.id AND line_index>=skip_count GROUP BY ingredient_id
   HAVING sum(per_item*(NEW.lines->line_index->>'qty')::int)>0;
  RETURN NEW;
 END IF;
 INSERT INTO stock_log(ingredient_id,delta,reason,order_id)
 SELECT ingredient_id,-sum(used),'order',NEW.id FROM (
  SELECT ingredient_id,per_item*(NEW.lines->line_index->>'qty')::int AS used FROM order_usage WHERE order_id=NEW.id
 ) parts GROUP BY ingredient_id HAVING sum(used)>0
 ON CONFLICT(order_id,ingredient_id) DO NOTHING;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS stock_on_send ON orders;
CREATE TRIGGER stock_on_send AFTER INSERT OR UPDATE OF stage ON orders
 FOR EACH ROW EXECUTE FUNCTION consume_recipe();
COMMIT;
