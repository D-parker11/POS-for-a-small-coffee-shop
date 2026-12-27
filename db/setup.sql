BEGIN;
CREATE TABLE IF NOT EXISTS shops (
 id integer PRIMARY KEY, name text NOT NULL,
 khr_per_usd integer NOT NULL DEFAULT 4000 CHECK(khr_per_usd > 0)
);
CREATE TABLE IF NOT EXISTS staff (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 shop_id integer NOT NULL REFERENCES shops, username text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('owner','cashier','barista')),
 active boolean NOT NULL DEFAULT true, UNIQUE(shop_id,username)
);
CREATE TABLE IF NOT EXISTS categories (
 id integer PRIMARY KEY, shop_id integer NOT NULL REFERENCES shops,
 name text NOT NULL, kh text NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
 id integer PRIMARY KEY, category_id integer NOT NULL REFERENCES categories,
 name text NOT NULL, kh text NOT NULL, price_khr integer NOT NULL CHECK(price_khr >= 0),
 active boolean NOT NULL DEFAULT true
);
INSERT INTO shops VALUES (1,'CoffeePOS',4000) ON CONFLICT DO NOTHING;
INSERT INTO categories VALUES (1,1,'Hot coffee','កាហ្វេក្តៅ'),(2,1,'Iced coffee','កាហ្វេទឹកកក'),(3,1,'Tea','តែ'),(4,1,'Bakery','នំ') ON CONFLICT DO NOTHING;
INSERT INTO products(id,category_id,name,kh,price_khr) VALUES
(1,1,'Espresso','អេស្ព្រេសូ',5000),(2,1,'Americano','អាមេរិកាណូ',6000),
(3,2,'Iced latte','ឡាតេទឹកកក',8000),(4,2,'Coconut coffee','កាហ្វេដូង',10000),
(5,3,'Peach tea','តែផ្លែប៉ែស',7000),(6,3,'Matcha latte','ម៉ាចាឡាតេ',11000),
(7,4,'Croissant','នំក្រូសង់',6000),(8,4,'Chocolate cake','នំសូកូឡា',9000)
ON CONFLICT DO NOTHING;
COMMIT;
