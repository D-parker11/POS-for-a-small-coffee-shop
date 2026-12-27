BEGIN;
CREATE SEQUENCE IF NOT EXISTS product_ids START WITH 9;
ALTER TABLE products ALTER COLUMN id SET DEFAULT nextval('product_ids');
ALTER TABLE products ADD COLUMN IF NOT EXISTS photo text;
ALTER TABLE products ADD COLUMN IF NOT EXISTS medium_khr integer CHECK(medium_khr > 0);
ALTER TABLE products ADD COLUMN IF NOT EXISTS large_khr integer CHECK(large_khr > 0);
COMMIT;
