# Appliance Repair Website

Applicare website built with Next.js.

## Tech Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Paystack API (deposits)
- Nodemailer (email notifications)

## 1. Clone the Project

Use HTTPS:

```bash
git clone https://github.com/Obimbo07/appliance-repair-website.git
cd appliance-repair-website
```

Or use SSH:

```bash
git clone git@github.com:Obimbo07/appliance-repair-website.git
cd appliance-repair-website
```

## 2. Install Dependencies

Use Node.js `22.23.4` (pinned in `.node-version` and `.nvmrc`) and pnpm `10.17.1` (pinned in `package.json`).

This repo uses pnpm and commits `pnpm-lock.yaml`; install dependencies with pnpm only.

```bash
pnpm install --frozen-lockfile
```

## 3. Configure Email and Cloudflare D1

Email is sent through a generic authenticated SMTP relay using Nodemailer. No SMTP provider or credentials are bundled with the project. The SMTP relay must accept TLS submission connections from Cloudflare Workers; port 25 is not supported. Use port 465 (implicit TLS) or 587 (STARTTLS).

For local development, copy `.dev.vars.example` to `.dev.vars` and set your own values. Keep `.dev.vars` and `.env.local` out of source control. For Cloudflare Workers, configure runtime variables and secrets in **Workers & Pages → applicare-website → Settings → Variables and Secrets**:

```env
# Required SMTP settings
SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
SMTP_FROM_NAME=Applicare

# Optional recipient overrides
ADMIN_NOTIFICATION_EMAIL=information@applicare.co.ke
TRAINING_NOTIFICATION_EMAIL=
TECHNICIAN_NOTIFICATION_EMAIL=
CONTACT_NOTIFICATION_EMAIL=
BOOKING_NOTIFICATION_EMAIL=
DISCOUNT_NOTIFICATION_EMAIL=

# Existing Paystack configuration
PAYSTACK_SECRET_KEY=
PAYSTACK_CALLBACK_URL=
NEXT_PUBLIC_SITE_URL=https://applicare.co.ke
SITE_URL=https://applicare.co.ke
ALLOWED_ORIGINS=
NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
```

Set `SMTP_USERNAME` and `SMTP_PASSWORD` as Cloudflare secrets. Keep all six SMTP values server-side; do not prefix them with `NEXT_PUBLIC_` or put them in frontend code. `SMTP_PORT=25` is rejected. `SMTP_SECURE` is not used: TLS mode is selected from the port.

Also set `PAYSTACK_SECRET_KEY` as a Worker secret. Set `PAYSTACK_CALLBACK_URL`, `SITE_URL`, `ALLOWED_ORIGINS`, and notification recipient overrides as Worker variables. Set `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` in the Workers Builds build variables as well, because Next.js embeds these public metadata values at build time. Do not put secret values in Workers Builds variables unless the build itself requires them.

Notification recipients and templates are workflow-specific:

- Training enquiries go to `ADMIN_NOTIFICATION_EMAIL`, or `TRAINING_NOTIFICATION_EMAIL`, or `information@applicare.co.ke` in that order. Applicants receive an acknowledgement when they provide an email address.
- Technician applications go to `TECHNICIAN_NOTIFICATION_EMAIL` or `info@applicare.co.ke`; the application form has no applicant email field and retains WhatsApp as a fallback.
- Contact and home-page service enquiries go to `CONTACT_NOTIFICATION_EMAIL` or `information@applicare.co.ke`. Applicants receive an acknowledgement when an email address is provided; WhatsApp remains available.
- Paid bookings, including solar bookings, are notified only after Paystack verification. They go to `BOOKING_NOTIFICATION_EMAIL` or `information@applicare.co.ke`; the customer receives an acknowledgement.
- Discount enquiries go to `DISCOUNT_NOTIFICATION_EMAIL` or `information@applicare.co.ke`; no discount code is generated or promised by the email acknowledgement.
- Careers and equipment-hire links that open the visitor's email application (`mailto:`) remain client-side email links and do not use SMTP.

`ADMIN_NOTIFICATION_EMAIL` is specifically the training notification override. The other workflows have their own optional recipient variables so their recipients can be configured independently.

### D1 email outbox

The Cloudflare Worker uses a D1 database named `applicare` to retain each notification before sending it. Each email has a stable idempotency key; sent entries have their message payload erased, retries skip emails already delivered, and ambiguous SMTP outcomes are marked uncertain rather than resent automatically. Pending messages remain available for retry through the same form or the payment-status retry button. The database holds contact/application details while a message is pending, so restrict D1 access to the production service administrators.

The Wrangler binding points to the production D1 database `applicare`, and migration `0001_create_email_outbox.sql` has been applied. Do not create another database or replace its ID. Apply future migrations with `pnpm d1:remote:migrate` after reviewing the target.

The initial `applicare-website` Worker is deployed without a public route (`workers_dev: false`) so its email settings can be configured before applicants or customers can use it. After SMTP is configured and a real delivery test succeeds, set `workers_dev` to `true` and redeploy to publish the `workers.dev` URL. There is no custom-domain route, so this does not change `applicare.co.ke`. After the Worker exists, add SMTP values and any recipient overrides in its settings; store `SMTP_USERNAME` and `SMTP_PASSWORD` as secrets.

For local development, run `pnpm d1:local:migrate`; it creates/updates the local D1 database only.

Paystack still requires `PAYSTACK_SECRET_KEY`. If `PAYSTACK_CALLBACK_URL` is unset, the app uses the current site origin.

## 4. Run the Project Locally

```bash
pnpm dev
```

Open:

`http://localhost:3000`

## 5. Build and preview

```bash
pnpm build
pnpm start
```

For the Cloudflare Workers runtime and local D1 binding:

```bash
pnpm d1:local:migrate
pnpm preview
```

`pnpm preview` builds and runs a local Workers preview; it does not deploy. This application uses OpenNext on Cloudflare Workers; it is not a static Cloudflare Pages export. Do not configure `@cloudflare/next-on-pages` or a Pages build output directory. Configure **Workers Builds** for the `applicare-website` Worker with:

- Build command: `pnpm cf:build`
- Deploy command: `pnpm cf:deploy`
- Production branch: `main`
- Root directory: `/`
- The Worker name must match Wrangler's `applicare-website`.

Workers Builds settings are stored in Cloudflare, not in this repository's Wrangler config. For a manual deployment, run `pnpm deploy` after verifying Worker variables and secrets. On Windows, OpenNext may require Developer Mode or WSL because its build creates symlinks.

## 6. Lint

```bash
pnpm lint
```

## Available Scripts

- `pnpm dev` - start development server
- `pnpm build` - create production build
- `pnpm cf:build` - create the Cloudflare OpenNext bundle
- `pnpm cf:deploy` - deploy the existing OpenNext bundle to Cloudflare Workers
- `pnpm deploy` - build and deploy the Cloudflare Worker
- `pnpm start` - run production server
- `pnpm lint` - run ESLint

## Paystack Endpoints

- `POST /api/paystack/initialize`
- `GET /api/paystack/verify?reference=...`
- `GET /api/paystack/callback?reference=...`

After callback verification, users are redirected to:

- `GET /payment-status`

## Project Structure (High Level)

- `app/` - routes and API handlers
- `components/` - reusable UI sections
- `lib/` - shared data and backend utilities
- `public/` - static assets

## Deploy

This application is configured for Cloudflare Workers using OpenNext. The production D1 database and outbox migration are configured. The current Wrangler config keeps the Worker private with `workers_dev: false` and does not attach a custom domain. Configure the Worker variables and secrets above, verify email delivery, then enable `workers_dev` before a public `workers.dev` deployment.
