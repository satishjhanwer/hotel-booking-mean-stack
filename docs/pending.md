# Pending until go-live

What must change before the project goes live. Not planned for now. Remove an item once it is finished and checked.

- [ ] **Production addresses**: set the real API address in the frontend (`environment.prod.ts` is not used yet, `angular.json` needs `fileReplacements`), and the real site address in the CORS settings in `packages/backend/app.ts`.
- [ ] **Email the reset link**: choose an email provider and send the link from `/forgot-password` in `routes/auth.ts`, using the real site address. Until then it is switched off when `NODE_ENV=production`.
- [ ] **Real payments**: payment is only simulated, by `POST /api/payment/:bookingId/payment`. Choose a provider such as Stripe or PayPal. Card details must go straight to the provider, never through the API. Needs refunds for cancelled bookings, and the total must be worked out on the server.
