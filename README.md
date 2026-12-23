# Hotel Booking MEAN Stack

A full-stack hotel booking app with an Angular client and an Express API backed by MongoDB.

## Stack

- Angular 22.3, Angular Material 22.3, and Tailwind CSS 4.3
- TypeScript 6.0
- Node.js 26+
- Express 5.3 and Mongoose 9.13
- MongoDB 8
- Yarn 4.19.0 workspaces

## Prerequisites

Install a supported Node.js version, Yarn 4.19.0, and a running MongoDB instance.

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

3. Seed the local database before starting the app:

   ```sh
   yarn seed
   ```

   The seed command adds six sample hotels, three local accounts, and five sample bookings. It is safe to run again: existing hotels and accounts are left unchanged, and the sample bookings are reset with dates relative to today. Default logins are `admin@hotelbooking.com` / `HotelAdmin123!`, and `guest@hotelbooking.com` and `guest2@hotelbooking.com`, both with `Guest123!`. You can override them with `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_GUEST_EMAIL`, and `SEED_GUEST_PASSWORD` in the backend environment.

4. Start both applications from the repository root:

   ```sh
   yarn start
   ```

   Angular runs at [http://localhost:4200](http://localhost:4200), and the API runs at [http://localhost:3000](http://localhost:3000).

To reset a forgotten password locally, use "Forgot your password?" on the login page and open the link that the backend prints in its console. No email is sent, and this is switched off in `start:prod`.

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
| `yarn workspace frontend test --watch=false --browsers=ChromeHeadless` | Run the frontend tests once |

## Project layout

- `packages/backend`: Express routes, Mongoose models, auth middleware, and seed script
- `packages/frontend`: Angular app, Tailwind/PostCSS setup, and global styles

The frontend uses `packages/frontend/postcss.config.json` with the Tailwind 4 PostCSS plugin.
