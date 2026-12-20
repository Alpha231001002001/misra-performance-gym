# Misra Performance Gym

A responsive, full-stack equipment storefront with a scroll-controlled 3D tour of a two-storey gym, a persistent catalog and shopping journey, nutrition planning, membership inquiries and store operations. Created by Dipanko Misra.

## Run locally

Use Node.js 22.14 or newer and npm.

```sh
npm install
cp .env.example .env
npm run dev
```

On Windows, use `Copy-Item .env.example .env` for the copy step. Open the URL printed by Vite, usually `http://localhost:5173`. The development command starts the Vite frontend and Node API together. With `DATABASE_URL` blank, it creates a persistent SQLite demo database at `data/copperline.sqlite`. The local development server includes the demo staff workspace at `/staff`.

## PostgreSQL

Create a PostgreSQL database and set `DATABASE_URL` in `.env` to its connection URL. Then run the migrations and seed the sample catalog.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Migrations live in `api/migrations` and are recorded in `schema_migrations`. Both database adapters use the same schema and seed commands. Development startup applies pending migrations and seeds missing sample records without overwriting existing records. For the standalone PostgreSQL server, run `db:migrate` and `db:seed` explicitly or set `SEED_SAMPLE_CATALOG=true` to seed on startup.

## Checkout

With no Stripe key, checkout offers a clearly labeled local demo payment and a simulated decline. Successful orders persist item and price snapshots, decrement stock and clear matching cart items. Failed attempts release reserved stock. Reusing a checkout reference returns the existing order.

For hosted Stripe test checkout, put a Stripe test secret key in `STRIPE_SECRET_KEY` and set `APP_URL` to the browser-facing origin. The API creates a hosted Checkout Session using stored prices and returns the customer to the order confirmation page. Card details stay with Stripe. The API periodically reconciles pending sessions and checks them again on return. A canceled session releases its reservation. See [Stripe Checkout documentation](https://docs.stripe.com/payments/checkout).

Live payments are disabled unless `ALLOW_LIVE_PAYMENTS=true` and a live key is supplied. Before enabling live commerce, replace the sample catalog and delivery rules, review tax and fulfillment requirements, and add production identity and operational integrations. The current delivery estimate is USD 49 below USD 1,000 and free at or above that amount. Prices and the USD currency are sample business decisions.

## Build and serve

```sh
npm run build
npm run start
```

The standalone Node server serves `dist` and the API on `PORT`, defaulting to 3001. Set `APP_URL` to the actual browser-facing origin when using hosted checkout. Configure a PostgreSQL connection for deployment. Run pending migrations before deploying a new version.

The account experience is a browser-local demo profile linked to server-side records. It has no cross-device sign-in or recovery. Clearing browser storage loses access to that profile. The staff workspace is enabled only by the loopback development launcher and is disabled in the standalone server. A production identity provider and staff access integration are required before exposing customer accounts or management to real users.

## Free demo deployment

This repository includes a Render Blueprint. In Render, choose **New → Blueprint**, connect this repository and deploy `render.yaml`. It provisions a Node web service and PostgreSQL database on free plans. Set `APP_URL` in the service environment to the assigned `onrender.com` URL if enabling Stripe test checkout. Live payments remain disabled.

Render's free web service can spin down while idle, and the free PostgreSQL database expires after its trial period. Use this deployment for a portfolio demo. Move to durable hosting and backups before relying on it for real orders or customer data.

## Nutrition and personal data

The planner offers editable educational meal ideas for bulk, fat loss and muscular build. Weight converts between kilograms and pounds. For adults with moderate or frequent training, it displays an illustrative 1.2–1.6 g/kg protein context within the broader range discussed in the [NIH sports nutrition reference](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/). Age controls the adult guidance notice. Height is collected for context and does not set a calorie target. Food exclusions use simple text matching, so users must check ingredients for allergies. A qualified dietitian should review the examples and calculation rules before public use.

Planning inputs are omitted from saved records unless the user opts in. Users can delete saved plans from their account. Orders retain delivery details and price snapshots. Contact and membership inquiries retain the submitted contact details for follow-up. The demo has no automatic retention schedule. Establish retention periods, deletion procedures and applicable privacy notices before collecting real customer data.

## Verification

```sh
npm test
npm run build
npm run test:ui
```

The API tests cover catalog filters, stock limits, failed and successful demo payments, order persistence and repeat checkout, unit conversion, plan deletion, inquiries and staff inventory updates. They use an in-memory SQLite database by default. Set `TEST_DATABASE_URL` to a dedicated disposable PostgreSQL database to run the same tests against PostgreSQL. The UI walkthrough starts isolated local services and checks desktop, tablet and mobile screenshots plus a demo purchase, plan save and deletion, and a contact inquiry. It requires Chrome. Set `CHROME_PATH` if Chrome is installed elsewhere.

An optional isolated PostgreSQL runtime can be used for local verification.

```sh
npm install --no-save embedded-postgres
node scripts/verify-postgres.mjs
```

The optional runtime is intended for testing and may require platform-specific process permissions.

## Project map

- `src/` contains the React storefront, responsive styling and customer and staff views.
- `api/` contains the Node API, database adapters, migrations, sample catalog and commerce operations.
- `shared/` contains unit conversion helpers.
- `public/assets/` contains the local gym poster, film, athlete images and product illustrations.
- `scripts/render-products.mjs` regenerates the illustrative product views using Three.js and Chrome.
- `tests/` contains API and database tests.

The two-storey gym tour is modelled locally with Three.js and uses no remote image service. Its reduced-motion fallback uses local stills rendered from the model. Product artwork is original illustrative 3D rendering. The earlier `gym-flythrough.html` reference has been preserved.

## Creator

Dipanko Misra · [Email](mailto:misradipanko@gmail.com) · [Phone](tel:+918240753063) · [LinkedIn](https://www.linkedin.com/in/dipanko-misra-a06257354) · [GitHub](https://github.com/Alpha231001002001) · [Portfolio](https://alpha231001002001.github.io/JS-Projects/dipanko-portfolio/)
