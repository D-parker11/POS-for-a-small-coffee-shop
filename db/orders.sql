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
