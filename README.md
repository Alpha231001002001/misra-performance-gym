# Misra Performance Gym

**A full-stack gym equipment commerce platform with a scroll-driven, two-storey 3D gym tour.**

Created by **Dipanko Misra** as a major full-stack e-commerce project.

> This repository is a portfolio/demo build. The included catalog and delivery rules are samples. Live payments are disabled by default; review the production readiness notes before taking real orders.

## Project highlights

- Responsive storefront with searchable, filterable equipment catalog and product detail pages.
- Shopping cart, stock-aware checkout, persistent orders and customer profile preferences.
- Stripe Checkout integration for test mode, with payment reconciliation and reservation handling.
- Scroll-controlled Three.js tour through a two-storey gym, with reduced-motion support.
- Nutrition planner, saved plans, membership and contact inquiries.
- PostgreSQL deployment database and local SQLite development database.
- Render Blueprint for a one-step demo deployment.

## Technology

React 19, TypeScript, Vite, Node.js, Express, PostgreSQL, SQLite, Stripe, Three.js and CSS.

## Run locally

Requirements: Node.js 22.14 or newer and npm.

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). The API runs alongside it. Leaving `DATABASE_URL` blank uses a local SQLite database at `data/copperline.sqlite`.

To build and serve the production bundle locally:

```powershell
npm run build
npm start
```

## Database setup

For PostgreSQL, set `DATABASE_URL` in `.env`, then run:

```powershell
npm run db:migrate
npm run db:seed
npm run dev
```

Migrations are in `api/migrations`. The seed command creates the sample catalog.

## Payments

Without a Stripe key, checkout runs in clearly labeled demo mode. For hosted Stripe test checkout, set `STRIPE_SECRET_KEY` to a test key and `APP_URL` to the browser-facing origin. The project keeps card details with Stripe.

Live payments require an explicit `ALLOW_LIVE_PAYMENTS=true` setting and a live Stripe key. Keep that setting off until the business catalog, pricing, delivery, taxes, fulfillment, refunds and customer support process have been reviewed.

## Deploy a portfolio demo

The repository includes [`render.yaml`](render.yaml). In Render, choose **New → Blueprint**, connect this GitHub repository and deploy the blueprint. It creates a Node web service and PostgreSQL database. Set `APP_URL` to the assigned Render service URL before testing hosted checkout.

Render's free web service may sleep when idle, and its free database has a limited lifetime. Use the free setup for a portfolio demonstration; choose durable hosting and backups before relying on it for store operations.

## Production readiness

The deployment is not yet a complete live retail operation:

- Customer profiles are browser-local and do not support cross-device sign-in or account recovery.
- The staff workspace is enabled only by the local development launcher and is disabled on the hosted standalone server.
- The sample INR prices and shipping rules are illustrative and are not verified business settings.
- Add production identity and staff access controls, configure and verify live payments, and establish fulfillment, privacy, retention and support procedures before accepting real customer data or orders.

## Project structure

- `src/` — React storefront, customer experience and styling.
- `api/` — Express API, database adapters, migrations and commerce operations.
- `shared/` — shared helpers.
- `public/assets/` — local gym visuals and product artwork.
- `scripts/` — development startup, product rendering and verification tools.
- `tests/` — API and database tests.

## About the creator

Dipanko Misra is an Electronics and Communication Engineering undergraduate building interactive web experiences with JavaScript, full-stack tools and 3D graphics. Read [ABOUT.md](ABOUT.md) for project and creator details.

- [Portfolio](https://alpha231001002001.github.io/JS-Projects/dipanko-portfolio/)
- [GitHub](https://github.com/Alpha231001002001)
- [LinkedIn](https://www.linkedin.com/in/dipanko-misra-a06257354)
- [Email](mailto:misradipanko@gmail.com)

## License

This project is licensed under the [MIT License](LICENSE). Copyright © 2026 Dipanko Misra. Third-party dependencies and assets remain subject to their own licenses.
