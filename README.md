# CoffeePOS

A bilingual coffee shop register for Cambodia. Cashiers take orders and collect KHR or USD. Baristas prepare tickets. Owners manage the shop and review sales.

**New to the project?** Open the [file guide](docs/PROJECT-GUIDE.md) to find the code for a specific feature. In VS Code, press Cmd+P on Mac or Ctrl+P on Windows and type the file name.

## Run the app

Open the CoffeePOS folder in VS Code. Use Node.js 22.12+ or 24/26. In Terminal → New Terminal, install dependencies once after cloning.

```sh
npm ci
```

Start the local server from the same folder.

```sh
npm run dev
```

Open [CoffeePOS](http://127.0.0.1:5181/) on the same computer. Leave the terminal running. Press Ctrl+C to stop it. If port 5181 is busy, check the existing page before launching another copy.

On Mac, double-click `Start-CoffeePOS.command` for manual startup. The optional `Enable-AutoStart.command` and `Disable-AutoStart.command` manage startup at login. Use one server per database.

## Try a sample sale

1. In a fresh demo database, create the owner with a private six-digit PIN. There is no PIN recovery screen. Add a cashier and barista under Employees.
2. Use separate browser profiles for the two accounts. Tabs in one profile share the same sign-in.
3. Open a cashier shift, choose an iced latte and select **Pay later**. The barista sees the ticket. The sale is still unpaid.
4. As barista, select **Start preparing** and then **Ready**. As cashier, open **Open orders**, mark the order served and collect payment through **Unpaid → Checkout**.
5. Find the receipt in **Sales**. For KHQR, check the shop bank account manually before confirming. CoffeePOS does not contact the bank.

## Find your way around

| Folder | What belongs here |
| --- | --- |
| [src](src/) | React screens, browser API client and styles |
| [server](server/) | Node.js server, permissions, API routes and database connection |
| [shared](shared/) | Pricing and cash calculations used by the browser and server |
| [db](db/) | SQL definitions and sample menu |
| [public/menu](public/menu/) | Default product photos |
| [tests](tests/) | Automated checks using test data |
| [docs](docs/) | Developer guide and workflow diagram |

## Protect the shop data

The default database lives in `.coffee-data/`. Keep it in place. Stop CoffeePOS before copying the entire folder for backup. GitHub does not contain this data. A browser also stores unfinished cart drafts locally, so clearing browser data may remove them.

Local startup needs no `.env` file. For a separate empty development PostgreSQL database, put `DATABASE_URL` in a private `.env`, run `npm run db:init` once and restart. Never point the setup command at a live shop database. Keep the application on localhost until network access is configured and tested.

## Verify changes

Run `npm test` to check behavior and `npm run build` to compile the frontend. Restart the server after backend or SQL edits. Do not edit generated files in `dist/` or dependencies in `node_modules/`.
