# Features

What the app does, by who can use it. How it works inside is in [architecture.md](architecture.md).

## Visitors

- Home page with links to log in and register.
- **Register** with name, email and a password of at least 6 characters.
- **Log in.** Admins land on the admin page, guests on the bookings page.
- **Reset a forgotten password** from the login page. The link works once, for 1 hour. For now it is printed in the backend console instead of being emailed.

## Guests

Everything here needs a login.

### Hotels and booking

- See all hotels, or **search by name, by dates, or both**. Searching by dates only lists hotels with a free room for the whole stay, and fills in those dates when booking. Results come 10 at a time, with the number of matches and a **Show More** button.
- See a hotel's address and nightly rate, then **book a room**: dates, room type and card details, followed by a confirmation page with the number of nights and the total.
- Hotels without room types offer a "Standard" room at the base rate.
- Check-in cannot be in the past, and check-out must be after check-in. You can check in on the day another guest checks out.
- A booking is refused when no room of the chosen type is free for those dates, also when several people try to book the last room at the same moment.
- The hotel page shows the **guest reviews** and their average rating.

### Payment

- Payment is **simulated**: no money is taken, and card details never leave the browser.
- If payment fails, the booking is kept as pending and can be paid later with **Pay Now**.

### My bookings

- See all bookings with dates, status and confirmation number.
- **Cancel** a booking after a confirmation, until the stay is over. Past stays remain in the list.
- Bookings that an admin cancelled stay in the list as "Cancelled". Past bookings of a deleted hotel show "Hotel no longer listed".
- **Review** the hotel after a confirmed stay is over, once per booking: a rating from 1 to 5 and an optional comment. Other guests see it with your first name.

### Account

- Change first and last name. The email address cannot be changed.
- **Change password.** This logs out all other devices.

## Admins

Admins can do everything guests can, and also have an admin page.

- **Hotels**: add, edit or delete a hotel. A hotel has either one room count, or room types that each have a price and a number of rooms. Rooms that are already booked cannot be edited away, and a booked room type cannot be renamed. A hotel with current or upcoming bookings cannot be deleted.
- **Bookings**: see everyone's bookings, latest check-in first, cancel current or upcoming ones, and edit a booking's room type, dates, status and payment status. Changes that would overbook the hotel are refused. A cancelled booking can be restored this way.
- **Reviews**: remove a review from its hotel page. The guest cannot review that stay again.
- **Users**: see all users, make a user an admin or take those rights away, or delete a user together with their bookings. Admins cannot delete their own account or change their own rights.
- Every deletion and cancellation asks for confirmation first.

## Security

- Passwords are stored as hashes and are never sent back by the API.
- Sessions last up to 60 days, but end at once when the password changes or the account is deleted. An expired session leads back to the login page.
- Per network and 15 minutes: 5 failed logins, 10 registrations, and 10 password reset requests.
- Guests can only see, pay and cancel their own bookings.

## Known limits

The project is not ready to go live. What must change first is in [pending.md](pending.md).

- The frontend only calls `localhost:3000`, and the API only accepts requests from `localhost:4200`.
- Password reset links are not emailed.
- Payment is simulated, and cancelling a paid booking has no refund step.
- Attempt limits are kept in memory, so they reset when the API restarts.
- Reviews cannot be edited.
