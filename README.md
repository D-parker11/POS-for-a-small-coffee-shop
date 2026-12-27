# POS-for-a-small-coffee-shop

# CoffeePOS • first practice screen

Use Node 22.12+ or Node 24/26. From this folder run `npm ci`, then `npm run dev`. Open http://127.0.0.1:5181 on the same computer. Run `npm test` for database checks and `npm run build` for the frontend bundle.

The default demo seeds db/setup.sql once into a persistent PGlite database under .coffee-data/. Run only one server against that folder. Stop with Ctrl+C before restarting or copying the folder. Create the first owner on localhost with a username and a private six-digit PIN. No PIN recovery is available yet. Use Employees to add or disable cashiers and baristas. Sessions expire after eight hours or server restart. One practice cart per account is stored in localStorage per browser and origin. Use one tab. Clearing site data removes it. Clear the cart before switching databases or changing prices. For a dedicated empty PostgreSQL development database, put DATABASE_URL in .env, run `npm run db:init` once and restart the server. This seeds eight sample items. Never use a live database for this demo.

## Follow the data

1. db/setup.sql defines shops, staff, categories and products. KHR prices stay fixed.
2. server/db.js reads active products for the demo shop. server/index.js exposes GET /api/menu.
3. src/main.jsx filters products and calculates a practice cart. USD is a display estimate.

Keep this on localhost. Barista tickets, shift control, persistent orders, manual payment confirmation, printer support and offline operation are future work. Do not record real transactions.
