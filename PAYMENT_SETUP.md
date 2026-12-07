# Payment setup

The reservation system starts in disabled mode and accepts unpaid reservation requests. Test and live checkout each create a database payment attempt and hold inventory before redirecting to hosted checkout.

## Disabled mode

Set `PAYMENT_MODE=disabled` and leave online payment disabled on the dashboard. A request is saved as `pending_confirmation` and `unpaid`. An administrator checks inventory and confirms it separately.

## Development simulator

1. Configure Supabase and the hotel room inventory. Set `PAYMENT_MODE=test`, `PAYMENT_WEBHOOK_SECRET` to a development-only random value, and `NEXT_PUBLIC_APP_URL` to the running development server. Start with `pnpm dev`.
2. Select a room with inventory and dates, check the quote, submit guest details, and open the labeled test checkout.
3. Try success, failure, cancellation, expiration, duplicate callback delivery, and an amount mismatch. Each option sends a signed mock webhook through the main webhook route. The duplicate option checks that the event was already recorded. The mismatch leaves the booking pending. Use separate bookings for independent scenarios.
4. View the result page and the admin dashboard. In Supabase inspect `payments` and `payment_events` for the internal attempt, transaction identifier, and processing outcome.

The simulator is reachable only in the Next.js development environment with test mode and a secret. It verifies HMAC-SHA256 over the exact raw request body and compares signatures in constant time. This format applies only to the simulator.

## Adding the real hosted gateway

1. Obtain the official provider API and webhook documentation plus sandbox credentials. Implement `PaymentProvider` in a new module under `lib/payments/` and register it in the `liveProviders` map in `lib/payments/provider.ts`. Implement `isConfigured()` to validate the required configuration and enable the adapter only after completing sandbox verification.
2. Set the provider environment name and required credentials privately in Vercel or `.env.local`. Recognized generic names are listed in `.env.example`; use only values the provider requires. Use `PAYMENT_MODE=live` and `PAYMENT_CURRENCY=SAR` in the intended deployment. Deploy the adapter and settings before opening payment to guests. Perform initial provider acceptance tests in an isolated Supabase/Vercel environment with the gateway sandbox.
3. In the gateway dashboard configure `https://YOUR_DOMAIN/api/payments/webhook`. Verify the signature against the untouched body using the provider's documented signing algorithm and header, including timestamp/replay checks if required. Resolve references or re-fetch a transaction server-side if the signed event omits required fields. Normalize supported events into the interface’s payment ID, booking reference, provider transaction ID, event ID, integer amount, currency and status.
4. Use the URLs received by `createCheckoutSession` for success, failure and cancellation. They point to `/payment/success`, `/payment/failed`, and `/payment/cancelled` with a guest access token. Retain those parameters on return. The pages display stored state; redirect parameters cannot mark anything as paid. The status endpoint can reconcile an outstanding attempt against the gateway server API.
5. Pass `paymentId` as the provider's idempotency key and transaction metadata, and send the unique booking reference. Require HTTPS hosted checkout and align the gateway session validity with `holdExpiresAt` where supported. For provider requests with indeterminate outcomes, retry the same key. Never create another charge for an existing attempt. After a terminal unsuccessful attempt, guests can start a new reservation. Ordinary transient checkout errors can retry the existing attempt from the confirmation page.
6. In sandbox, test successful and terminal payments, duplicate callbacks, wrong signatures, mismatch in amount/currency/reference/transaction ID, browser return before webhook delivery, and late payments with and without inventory. A verified late payment without space goes to manual review. A paid reservation cancellation is independent of the provider refund process.
7. Set actual inventory per active room type. After credentials and the deployed adapter are validated, enable online payments in `/admin?tab=settings`. The dashboard switch takes effect immediately without a code rebuild or deployment. Changes to Vercel environment values usually apply to new deployments. To pause new online checkout, clear the switch. Keep the adapter and webhook credentials configured while previously initiated transactions can still arrive.

Provider endpoints, request mapping, signature protocol, sandbox behavior, transaction verification, and available payment methods depend on the provider's official documentation and credentials. Production checkout can be enabled after those details are implemented and verified. No payment-method logos or card entry fields are shown by the application.
