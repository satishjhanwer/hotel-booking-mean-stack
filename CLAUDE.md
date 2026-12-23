# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Hotel booking app: Angular 22 client and Express 5 / Mongoose 9 API in a Yarn 4 monorepo. Needs Node 26+ and MongoDB.

Read when needed: `docs/architecture.md` (how it works, API routes), `docs/features.md` (what it does), `task.md` (open work), `docs/pending.md` (needed before going live). Update them when behavior changes.

## Commands

Run from the repository root:

| Command | Purpose |
| --- | --- |
| `yarn start` | API (`:3000`) and Angular dev server (`:4200`) |
| `yarn seed` | Add sample data (safe to rerun; logins are in `README.md`) |
| `yarn workspace backend dev` | API only (no watch mode: restart after changes) |
| `yarn workspace backend build` | Type-check and compile; run it after backend changes, because `tsx` does not type-check |
| `yarn workspace backend test` | Backend tests (models mocked, no database) |
| `yarn workspace frontend build` | Production build |
| `yarn workspace frontend test --watch=false --browsers=ChromeHeadless` | Frontend tests; add `--include='**/name.spec.ts'` for one file |

There is no linter. Settings are in `packages/backend/.env`. To test without touching the developer's data, run the seed and the API with `DB_URI` set to a throwaway database.

## Backend rules

- Relative imports need a `.js` extension, also for `.ts` files.
- Report failures with `next(new HttpError(status, message))`. The message always reaches the user. Use 401 only for a dead session or a failed login: the client logs the user out on it.
- Validate every body with Joi and use the validated value; never spread `req.body`.
- Booking and payment queries must filter by `user: req.user.id`. Admin routes chain `authMiddleware, adminMiddleware`. `routes/security.test.ts` covers these rules.
- Never return password hashes: `.select("-password")`, also inside `populate`.
- Never send card details to the API or store them.
- Raise `tokenVersion` to end a user's sessions and cancel their reset links.
- `POST /api/bookings` counts bookings again after saving, and `PUT /api/admin/bookings/:id` counts after saving, to stop double bookings. Keep those checks.
- `booking.hotel` can be null, because hotels can be deleted.

## Frontend rules

- The source root is `packages/frontend`; there is no `src/`.
- Components are OnPush: call `cdr.detectChanges()` after changing state in a `subscribe` callback.
- Add pages with `loadComponent`. Do not import page components or `@angular/forms` in the home page, menu, footer or `app.config.ts`, or the initial bundle exceeds its budget.
- When logging in, set the profile before the token: setting the token redraws the menu, which reads `isAdmin`.
- Ask with `confirm()` before deleting or cancelling, and show `error.error?.message` in the snackbar when a request fails.
- `environment.prod.ts` is not used, because `angular.json` has no `fileReplacements`.
- `styles.css` has global `button`, `input` and `select` rules that affect every component.

## Frontend tests

- `fakeAsync` and `waitForAsync` are unavailable (`zone.js/testing` crashes on Jasmine 7). Use `async`/`await`.
- Provide `provideRouter([])`, `provideHttpClient()` and `provideHttpClientTesting()`, or specs fail on `RouterModule` or call the real API.
- After `patchValue`, call `fixture.changeDetectorRef.markForCheck()` before `fixture.detectChanges()`.
