# Hotel Booking MEAN Stack

A full-stack hotel booking app with an Angular client and an Express API backed by MongoDB.

## Features

- **Guests** can register, search hotels, book a room by type and dates, pay (simulated), and see or cancel their bookings.
- **Accounts**: change name and password, and reset a forgotten password. Changing the password logs out all other devices.
- **Admins** can add hotels with room types, delete hotels and users, and see and cancel all bookings.
- **Availability** is checked for the chosen dates, also when several people book the last room at the same moment.

## Stack

- Angular 22.3, Angular Material 22.3, and Tailwind CSS 4.3
- TypeScript 6.0
- Node.js 26+
- Express 5.3 and Mongoose 9.13
- MongoDB 8
- Yarn 4.19.0 workspaces

## Prerequisites

Install Node.js 26 or newer and Yarn 4.19.0, and have a MongoDB instance running.

## Setup

1. Clone the repository and install the workspace dependencies from the repository root:

   ```sh
   git clone https://github.com/satishjhanwer/hotel-booking-mean-stack.git
   cd hotel-booking-mean-stack
   yarn install
   ```

2. Copy `packages/backend/.env.sample` to `packages/backend/.env` and set your local MongoDB connection string and a private JWT secret:

   ```env
   DB_URI=mongodb://127.0.0.1:27017/hotel_booking
   JWT_SECRET=replace-with-a-local-secret
   ```

   Both are required: the API does not start without `JWT_SECRET`. You can also set `PORT` for the API (default `3000`), but the frontend always calls port 3000.

3. Seed the local database before starting the app:

   ```sh
   yarn seed
   ```

   The seed command adds six sample hotels, three local accounts, and five sample bookings. It is safe to run again: existing hotels and accounts are left unchanged, and the sample bookings are reset with dates relative to today.

   | Account | Password | Notes |
   | --- | --- | --- |
   | `admin@hotelbooking.com` | `HotelAdmin123!` | Admin |
   | `guest@hotelbooking.com` | `Guest123!` | Has pending, confirmed, past, and cancelled bookings |
   | `guest2@hotelbooking.com` | `Guest123!` | Has booked the only room of "Clifftop Cottage" |

   These logins are public, so use them only on your own computer. The second guest always has the same password as the first. You can override the other values with `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_GUEST_EMAIL`, and `SEED_GUEST_PASSWORD` in the backend environment.

4. Start both applications from the repository root:

   ```sh
   yarn start
   ```

   Angular runs at [http://localhost:4200](http://localhost:4200), and the API runs at [http://localhost:3000](http://localhost:3000).

### Forgotten passwords

To reset a password locally, use "Forgot your password?" on the login page and open the link that the backend prints in its console. The link works once, for 1 hour. No email is sent, so this is switched off in `start:prod`.

## Workspace commands

Run these from the repository root:

| Command | Purpose |
| --- | --- |
| `yarn start` | Start the backend and frontend together |
| `yarn seed` | Add sample hotels, accounts, and bookings to MongoDB, and reset the sample bookings |
| `yarn workspace backend dev` | Start only the backend in development mode |
| `yarn workspace backend build` | Compile the backend TypeScript |
| `yarn workspace backend start:prod` | Run the compiled backend with plain Node (build first) |
| `yarn workspace backend test` | Run the backend tests (no database needed) |
| `yarn workspace frontend start` | Start only the Angular development server |
| `yarn workspace frontend build` | Build the Angular frontend |
| `yarn workspace frontend test --watch=false --browsers=ChromeHeadless` | Run the frontend tests once (needs Chrome) |
| `yarn npm audit --all --recursive --no-deprecations` | Check the dependencies for known vulnerabilities |

## Project layout

- `packages/backend`: Express routes, Mongoose models, auth middleware, and seed script
- `packages/frontend`: Angular app, Tailwind/PostCSS setup, and global styles

The frontend uses `packages/frontend/postcss.config.json` with the Tailwind 4 PostCSS plugin.

## Known limits

This project is not ready to go live yet:

- Payment is simulated. No money is taken, and card details never leave the browser.
- The frontend only calls `localhost:3000`, and the API only accepts requests from `localhost:4200`.
- Password reset links are printed in the backend console instead of being emailed.
- Login and other attempt limits are kept in memory, so they reset when the API restarts.
- All room types of a hotel share one room count, and hotels cannot be edited after they are added.
