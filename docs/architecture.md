# Architecture

How the app works inside. What it does is in [features.md](features.md).

## Overview

A Yarn 4 workspace monorepo with two packages:

- `packages/backend`: Express 5 API with Mongoose 9 on MongoDB. Listens on port 3000.
- `packages/frontend`: Angular 22 client, styled with Tailwind 4 and Angular Material. The development server runs on port 4200.

## Backend

`app.ts` sets up CORS (only `http://localhost:4200`), JSON parsing, the database connection and the `/api/*` routers, with `errorMiddleware` last. Route handlers use the Mongoose models directly; there is no service layer. Hashing, tokens and availability counting live in the models.

### API

| Route | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register`, `/login` | Public | Create an account, start a session |
| `POST /api/auth/forgot-password`, `/reset-password` | Public | Ask for a reset link, use it |
| `POST /api/auth/logout` | Logged in | Does nothing on the server; the client discards its token |
| `GET`, `PUT /api/user/profile` | Logged in | Read or change your name |
| `PUT /api/user/password` | Logged in | Change your password |
| `GET /api/hotels`, `/search`, `/:id` | Logged in | List, search and show hotels |
| `GET`, `POST /api/bookings` | Logged in | List or create your bookings |
| `DELETE /api/bookings/:id` | Logged in | Cancel your booking |
| `POST /api/bookings/:id/review` | Logged in | Review the hotel after your stay |
| `POST /api/payment/:bookingId/payment` | Logged in | Pay for your booking (simulated) |
| `POST /api/admin/hotels`, `PUT`, `DELETE /api/admin/hotels/:id` | Admin | Add, change or delete a hotel |
| `DELETE /api/admin/hotels/:id/reviews/:reviewId` | Admin | Remove a review |
| `GET /api/admin/users`, `PUT`, `DELETE /api/admin/users/:id` | Admin | List users, change their admin rights, or delete them |
| `GET /api/admin/bookings`, `PUT /api/admin/bookings/:id` | Admin | List or change bookings |

`GET /api/hotels/search` takes `query` (a name), `checkInDate` with `checkOutDate`, or all three, and `page`. It returns `{ hotels, total }`, 10 hotels per page. Hotels that are full on those dates are left out. `GET /api/hotels` returns all hotels as a list.

### Errors

Every error is answered as `{ message }`. `HttpError` carries its own status and message, validation errors from Joi and Mongoose become 400, and Express errors keep their status (broken JSON is 400). Anything else is logged and becomes a 500 with a generic message.

### Sessions

Logging in returns a JWT that is valid for 60 days. `authMiddleware` loads the user on every request, so deleted accounts and changed admin rights take effect at once. Each user has a `tokenVersion`, which is copied into the token. Raising it ends all earlier sessions. Changing the password does this, and returns a new token so that the current session continues.

### Password reset

The reset link holds a JWT that is valid for 1 hour and signed with a separate key, so it does not work as a login token. Using it raises `tokenVersion`, which also makes the link unusable afterwards. The link is printed in the console. With `NODE_ENV=production`, which `start:prod` sets, the request is refused with 503 instead.

### Bookings

- `Hotel.freeRooms` returns how many rooms of a type are left: the count of that type, or what is left of `roomCount` if that is less. The most rooms in use on any one night of the stay are subtracted, without cancelled bookings, so stays that follow each other share a room. Below 0 means overbooked.
- With room types, `roomCount` is the sum of their counts, which the API works out itself. Hotels saved before counts per type have none, so their types share `roomCount` until an admin edits the hotel and fills them in.
- Editing a hotel is refused when it takes away rooms that current or upcoming bookings need. This is checked after saving, and undone if needed.
- Only room types that the hotel has are accepted. Hotels without room types offer a "Standard" room.
- Simultaneous requests can all see the last room as free, so the bookings are counted again after saving. If there are too many, the booking is withdrawn and tried again after a short random wait, up to 5 times. This avoids transactions, which need a MongoDB replica set.
- An admin changing the dates or restoring a cancelled booking is also counted after saving. If there are too many, the change is undone and refused with 409.
- The client creates the booking first and then pays for it. If payment fails, the booking stays `pending`.
- A guest cancelling deletes the booking. An admin cancelling sets its status to `cancelled`.
- The total (room type price x nights) is worked out in the client and is not stored.
- Reviews are stored in the hotel, and `booking.reviewed` allows only one per booking. The booking is marked first, and unmarked if saving the review fails. Only `GET /api/hotels/:id` returns reviews, with the first name of each guest.
- Deleting a user deletes their bookings. Their reviews stay, shown as "a former guest". Deleting a hotel keeps its past bookings, so `booking.hotel` can be null.

## Frontend

- `packages/frontend` is the source root; there is no `src/` folder. Components are standalone, and routes are in `app/app.routes.ts`.
- Every page except home loads its code when it is first opened, which keeps the initial bundle under its 500 kB budget.
- `SessionService` keeps the token and user profile in `sessionStorage`. The route guards and `authInterceptor` read from it. The interceptor adds the token to each request, and on a 401 ends the session and opens the login page.

| Path | Page | Access |
| --- | --- | --- |
| `/` | Home | Public |
| `/login`, `/register`, `/reset-password` | Accounts | Public |
| `/profile` | Hotel search and bookings | Logged in |
| `/account` | Name and password | Logged in |
| `/book-hotel/:id` | Hotel details, booking and payment | Logged in |
| `/admin` | Hotels, bookings and users | Admin |

## Sample data

`yarn seed` adds six hotels, three accounts and five bookings. These are useful for testing:

- `guest@hotelbooking.com` has pending, confirmed, past and cancelled bookings.
- "Clifftop Cottage" has one room, which `guest2@hotelbooking.com` has booked from 30 to 35 days ahead.
- "Old Town Guesthouse" has no room types.
