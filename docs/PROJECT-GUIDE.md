# CoffeePOS developer guide

[Back to setup](../README.md)

## How the parts work together

The **frontend** is the screen staff touch. The **API** is the set of requests the screen can make. The **backend** checks those requests and applies business rules. The **database** keeps the records after you close the browser.

```mermaid
flowchart TD
    A[Cashier and barista screens] --> B[Browser API client]
    B -->|HTTP request| C[Express API and permission checks]
    C --> D[Feature routes]
    D -->|SQL| E[(Local PGlite or configured PostgreSQL)]
    E --> D
    D -->|JSON response| B
    B --> A
```

## Where should I edit?

| Task | Screen or browser code | Backend and data |
| --- | --- | --- |
| Change navigation or the cart | [App.jsx](../src/App.jsx) | [Cart rules](../shared/cart.js) |
| Change search and category tabs | [Register.jsx](../src/register/Register.jsx) | [Menu query](../server/db.js) |
| Change size, sugar or shots | [Drink.jsx](../src/register/Drink.jsx) | [Prices](../shared/cart.js) and [order validation](../server/routes/orders.js) |
| Change cashier or barista tickets | [Orders.jsx](../src/orders/Orders.jsx) | [Order routes](../server/routes/orders.js) and [order schema](../db/orders.sql) |
| Calculate change | [Cash.jsx](../src/orders/Cash.jsx) | [Cash calculations](../shared/cash.js) |
| Change thermal receipts | [Receipt.jsx](../src/orders/Receipt.jsx) | [Receipt endpoint](../server/routes/orders.js) |
| Manage staff and login | [Access.jsx](../src/auth/Access.jsx) | [Authentication and roles](../server/api.js) |
| Edit products | [Products.jsx](../src/management/Products.jsx) | [Product routes](../server/routes/products.js) |
| Track ingredients | [Inventory.jsx](../src/management/Inventory.jsx) | [Inventory routes](../server/routes/inventory.js) and [stock deductions](../db/inventory.sql) |
| Change shop details | [Settings.jsx](../src/management/Settings.jsx) | [Settings routes](../server/routes/settings.js) |
| Review sales | [Sales.jsx](../src/reports/Sales.jsx) | [Sales calculations](../server/reports/sales.js) |
| Approve or pay refunds | [Refunds.jsx](../src/reports/Refunds.jsx) | [Refund routes](../server/routes/refunds.js) and [refund processing](../db/refunds.sql) |
| Open or close shifts | [Shifts.jsx](../src/reports/Shifts.jsx) | [Shift routes](../server/routes/shifts.js) and [drawer calculations](../db/shifts.sql) |
| Change colors and spacing | [Register styles](../src/styles/register.css) and [general styles](../src/styles/style.css) | No backend change needed |

## Trace an iced latte order

1. [main.jsx](../src/main.jsx) starts React. [Access.jsx](../src/auth/Access.jsx) chooses the screen based on the signed-in role.
2. [App.jsx](../src/App.jsx) calls the [browser API client](../src/api.js) to send `GET /api/menu`. The [server entry point](../server/index.js) mounts the API at `/api`.
3. When the cashier picks a drink, the browser keeps the [draft](../src/register/draft.js) locally. Adding a drink to the cart does not record revenue.
4. [Orders.jsx](../src/orders/Orders.jsx) sends `POST /api/orders`. The server checks the role, prices and order status. Hold saves a draft. Pay now and Pay later send tickets and deduct configured stock.
5. The barista screen reads `GET /api/orders`. The barista changes preparation status. Payment status is independent, so a served order can still need payment.
6. The cashier confirms payment once. Sales and the current shift reflect the payment. For an 8,000 KHR drink paid with USD 5 at 4,000 KHR per dollar, return 12,000 KHR.

## Make a safe first change

To change how product prices look, edit the price markup in Register.jsx and the product styles in register.css. To change an actual selling price, use the owner's Products screen. Editing the sample prices in setup.sql does not update the current shop.

Run `node --test tests/catalog.test.js` for the menu or `node --test tests/addons.test.js` for additional drinks and pay-later orders. Then run the full checks in the README.
