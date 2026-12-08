# Roya Hotel | أجنحة الرؤية للوحدات السكنية

Arabic RTL hotel landing page, a database-backed reservation flow, and a single admin dashboard. The initial deployment accepts reservation requests and keeps them pending until the hotel confirms them. Guests need no account.

## Requirements

- Node.js 22 or newer and pnpm
- A Supabase project, or the Supabase CLI and Docker for the local stack
- A Vercel project for hosted deployment

## Local development

1. Run `pnpm install --frozen-lockfile` from this directory.
2. Start local Supabase with `supabase start` and use `supabase db reset` to apply the migration and seed to the disposable local database. For a remote development project, use the migration commands below.
3. Copy `.env.example` to `.env.local`. Set the Supabase URL, anonymous key, and service-role key from your project. Set `NEXT_PUBLIC_APP_URL=http://localhost:3000`.
4. Run `pnpm dev` and open http://localhost:3000. Keep `PAYMENT_MODE=disabled` for manual requests, or follow [PAYMENT_SETUP.md](PAYMENT_SETUP.md) for the development payment simulator.
5. For a photography and layout preview without Supabase, run the development server with `LOCAL_DESIGN_PREVIEW=1`. It reads room descriptions and prices from the SQL seed. Booking submissions and admin operations require Supabase.

## Deploy to Vercel

1. Create or select a Supabase project, then run `supabase login`, `supabase link --project-ref YOUR_PROJECT_REF`, and `supabase db push --include-seed` from the project directory. The seed leaves existing hotel and room records intact.
2. In Supabase Auth, disable public sign-ups. Set the production site URL to the hotel domain. Add redirect URLs only for the environments you use.
3. Import this directory as a Next.js project in Vercel. Add the variables from `.env.example` in Vercel project settings, using the final HTTPS domain for `NEXT_PUBLIC_APP_URL`. Leave payment mode disabled. Keep the service-role key and any payment credentials server-side.
4. Deploy. Set each active room type's actual unit count and nightly price in the dashboard. Confirm the hotel's booking, cancellation and privacy policies, tax settings, and rights to use the supplied imagery before launching marketing campaigns. Verify both the mobile booking workflow and the admin confirmation workflow on the deployed domain.

## Add the first admin

1. In the Supabase dashboard under Authentication → Users, create the administrator with a strong unique password and set the email as confirmed if appropriate. No account can register from this application.
2. Copy that user's UID. In the Supabase SQL Editor run:

   ```sql
   insert into public.admin_users(user_id)
   values ('REPLACE_WITH_THE_AUTH_USER_UID'::uuid);
   ```

3. Sign in at `/admin/login`. To remove access, delete the matching row in `public.admin_users`. Each protected page and action checks the allowlist on the server.

The bookings dashboard lists effective hold expirations. Expired unpaid holds stop consuming inventory immediately. The report of verified online payments excludes the simulator. Cancelling a reservation releases occupancy and leaves payment status intact. Refunds, where applicable, are handled in the payment provider portal.

## Replace photography

Store approved WebP photos under `public/images/hotel/`. Update `lib/brand.ts` for filenames, Arabic alternative text, vertical crop position, and height. The five supplied images were cropped to remove screenshot controls. The bedroom was cropped above the overlaid button at the foot of the bed. The room cards use hotel photos as general illustrations. To associate an approved photo with a verified room type, store its `/images/hotel/...` path in that room's `image_url` column.

## Marketing and consent

The browser emits `roya:analytics` events through `lib/analytics.ts` after your consent implementation sets `window.royaMarketingConsent = true`. Subscribe to these events when you add your approved Google Analytics 4, Google Tag Manager, Meta Pixel or Snapchat Pixel IDs. The event fields contain room slugs, amount, SAR currency, and an opaque event ID where applicable. A purchase is emitted from verified paid state for live payments, with a stable payment UUID and session deduplication. Carry the stable ID into each vendor’s transaction or event ID and deduplicate across sessions there. Revoke consent by clearing the flag. Guest contact details and confirmation tokens are excluded from event fields. Configure tracking to suppress private URL paths, query strings, automatic user data collection, and automatic page view collection on booking and payment pages.

## Verification

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm build`

The included tests apply the SQL migration and seed to an isolated PostgreSQL engine. They cover room prices, tax calculation, quote changes, overlap, holds, idempotency, role grants, payment verification, late payment, and duplicate events. For an environment smoke test, check a mobile viewport, request a room for two future nights, verify the pending confirmation and amount, sign in as an authorized administrator, change a nightly rate, confirm the request with real inventory, and check that a signed-out or non-allowlisted user is redirected away from the dashboard. Test payment scenarios are documented separately.

## Data and API

The browser interacts with Next.js only. Admin identity is verified by Supabase Auth, and private database writes use a server-only key. Database RPCs lock the room record for availability changes, and payment updates lock the room, booking, and payment in that order. Booking confirmation and payment status use a separate opaque guest token. Treat confirmation links as private. Booking and payment requests are rate-limited in PostgreSQL. Vercel's trusted client IP header scopes public limits by IP. If self-hosting behind a proxy, configure `TRUSTED_CLIENT_IP_HEADER` with a header overwritten by that proxy. Without one, public endpoint limits are shared. Some settings and public room columns can also be accessed through Supabase's RLS-constrained API.
