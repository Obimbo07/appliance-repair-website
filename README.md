# Appliance Repair Website

Applicare website built with Next.js.

## Tech Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Paystack API (deposits)
- Resend REST API (email notifications)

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

Email is sent through the Resend HTTP API, which works in the Cloudflare Pages Edge Runtime. Create a Resend API key and verify the sender domain before enabling form submissions.

For local development, copy `.dev.vars.example` to `.dev.vars` and set your own values. Keep `.dev.vars` and `.env.local` out of source control. For Cloudflare Pages, configure the following variables and secrets in the Pages project:

```env
# Required email settings
RESEND_API_KEY=
EMAIL_FROM_EMAIL=
EMAIL_FROM_NAME=Applicare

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

Set `RESEND_API_KEY` as a Cloudflare Pages secret. `EMAIL_FROM_EMAIL` must be a sender address verified in Resend. Keep these values server-side; do not prefix them with `NEXT_PUBLIC_` or put them in frontend code.

Also set `PAYSTACK_SECRET_KEY` as a Cloudflare Pages secret. Set `PAYSTACK_CALLBACK_URL`, `SITE_URL`, `ALLOWED_ORIGINS`, and notification recipient overrides as Pages variables. Set `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` as build variables because Next.js embeds these public metadata values at build time. Do not put secrets in build variables.

Notification recipients and templates are workflow-specific:

- Training enquiries go to `ADMIN_NOTIFICATION_EMAIL`, or `TRAINING_NOTIFICATION_EMAIL`, or `information@applicare.co.ke` in that order. Applicants receive an acknowledgement when they provide an email address.
- Technician applications go to `TECHNICIAN_NOTIFICATION_EMAIL` or `info@applicare.co.ke`; the application form has no applicant email field and retains WhatsApp as a fallback.
- Contact and home-page service enquiries go to `CONTACT_NOTIFICATION_EMAIL` or `information@applicare.co.ke`. Applicants receive an acknowledgement when an email address is provided; WhatsApp remains available.
- Paid bookings, including solar bookings, are notified only after Paystack verification. They go to `BOOKING_NOTIFICATION_EMAIL` or `information@applicare.co.ke`; the customer receives an acknowledgement.
- Discount enquiries go to `DISCOUNT_NOTIFICATION_EMAIL` or `information@applicare.co.ke`; no discount code is generated or promised by the email acknowledgement.
- Careers and equipment-hire links that open the visitor's email application (`mailto:`) remain client-side email links and do not use SMTP.

`ADMIN_NOTIFICATION_EMAIL` is specifically the training notification override. The other workflows have their own optional recipient variables so their recipients can be configured independently.

### D1 email outbox

The Cloudflare Pages Function uses a D1 database named `applicare` to retain each notification before sending it. Each email has a stable idempotency key; sent entries have their message payload erased, retries skip emails already delivered, and ambiguous email API outcomes are marked uncertain rather than resent automatically. Pending messages remain available for retry through the same form or the payment-status retry button. The database holds contact/application details while a message is pending, so restrict D1 access to production service administrators.

The Wrangler binding points to the production D1 database `applicare`, and migration `0001_create_email_outbox.sql` has been applied. Do not create another database or replace its ID. Apply future migrations with `pnpm d1:remote:migrate` after reviewing the target.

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

For the Cloudflare Pages Edge runtime and local D1 binding:

```bash
pnpm d1:local:migrate
pnpm preview
```

This repository is configured for Cloudflare Pages with `@cloudflare/next-on-pages`. The Wrangler config declares `.vercel/output/static` as the Pages build output and retains the production D1 binding. ISR is disabled; the home, services, blog and known service detail pages are generated at build time.

The Cloudflare Pages build command is `npx @cloudflare/next-on-pages@1`; the build output directory is `.vercel/output/static`. `pnpm cf:build` runs the same adapter locally, `pnpm cf:deploy` deploys the generated output, and `pnpm preview` runs it locally. Node.js runtime routes are not supported by this adapter, so server routes explicitly use the Edge Runtime.

The existing OpenNext dependency remains in `package.json`, but this Pages build uses `@cloudflare/next-on-pages`.

## 6. Lint

```bash
pnpm lint
```

## Available Scripts

- `pnpm dev` - start development server
- `pnpm build` - create production build
- `pnpm cf:build` - build the Cloudflare Pages output
- `pnpm cf:deploy` - deploy the generated output to Cloudflare Pages
- `pnpm deploy` - build and deploy the Cloudflare Pages project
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

This application is configured for Cloudflare Pages using the Edge Runtime. The production D1 database and outbox migration are configured in `wrangler.jsonc`. Configure the Pages variables and secrets above before enabling email and payment workflows.
