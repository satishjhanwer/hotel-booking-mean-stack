import assert from "node:assert/strict";
import { AddressInfo } from "node:net";
import { after, afterEach, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import Booking from "../models/Booking.js";
import Hotel from "../models/Hotel.js";
import User from "../models/User.js";
import errorMiddleware from "../middleware/errorMiddleware.js";
import adminRoutes from "./admin.js";
import authRoutes from "./auth.js";
import bookingRoutes from "./bookings.js";
import hotelRoutes from "./hotels.js";
import paymentRoutes from "./payment.js";

// Model calls are mocked, so these tests need no database.
process.env.JWT_SECRET = "test-secret";
const token = jwt.sign({ id: "guest-id" }, process.env.JWT_SECRET);

// The account that authMiddleware finds in the database
const signedInAs = (account: object | null) =>
  mock.method(User, "findById", (() => ({ select: async () => account })) as any);
const guest = { id: "guest-id", isAdmin: false, tokenVersion: 0 };
const admin = { ...guest, isAdmin: true };

const app = express();
app.use(express.json());
app.use("/admin", adminRoutes);
app.use("/auth", authRoutes);
app.use("/bookings", bookingRoutes);
app.use("/hotels", hotelRoutes);
app.use("/payment", paymentRoutes);
app.use(errorMiddleware);
const server = app.listen(0);

after(() => server.close());
beforeEach(() => void signedInAs(guest));
afterEach(() => mock.restoreAll());

const call = async (method: string, path: string, body?: object, auth = true) => {
  const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(auth && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

test("registration rejects isAdmin", async () => {
  const save = mock.method(User.prototype, "save", async () => {});
  const res = await call("POST", "/auth/register", {
    email: "a@example.com",
    password: "secret1",
    firstName: "A",
    lastName: "B",
    isAdmin: true,
  });
  assert.equal(res.status, 400);
  assert.equal(save.mock.callCount(), 0);
});

test("cancelling and paying only match the caller's own bookings", async () => {
  const none = async () => null;
  const remove = mock.method(Booking, "findOneAndDelete", none as any);
  const update = mock.method(Booking, "findOneAndUpdate", none as any);

  const res = await call("DELETE", "/bookings/b1");
  await call("POST", "/payment/b1/payment");

  assert.deepEqual(res, { status: 404, body: { message: "Booking not found, or the stay is already over" } });
  assert.ok((remove.mock.calls[0].arguments[0] as any).checkOutDate.$gt instanceof Date);
  for (const fn of [remove, update]) {
    const filter = fn.mock.calls[0].arguments[0] as any;
    assert.deepEqual([filter._id, filter.user], ["b1", "guest-id"]);
  }
});

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const stay = (roomType: string, from: number, to: number) => ({ roomType, checkInDate: new Date(day(from)), checkOutDate: new Date(day(to)) });
const validBooking = { hotel: "a".repeat(24), roomType: "Suite", checkInDate: day(5), checkOutDate: day(7) };

test("creating a booking ignores status, payment and card fields", async () => {
  mock.method(Booking.prototype, "save", async () => {});
  mock.method(Hotel, "findById", (async () => ({ hasRoomType: () => true, freeRooms: async () => 1 })) as any);
  const { status, body } = await call("POST", "/bookings", {
    ...validBooking,
    status: "confirmed",
    paymentStatus: "paid",
    creditCard: "4111111111111111",
  });
  assert.equal(status, 201);
  assert.equal(body.status, "pending");
  assert.equal(body.paymentStatus, "pending");
  assert.equal(body.creditCard, undefined);
});

test("bookings with bad dates or no free room are refused", async () => {
  const save = mock.method(Booking.prototype, "save", async () => {});
  mock.method(Hotel, "findById", (async () => ({ hasRoomType: () => true, freeRooms: async () => 0 })) as any);
  const message = async (dates: object) => (await call("POST", "/bookings", { ...validBooking, ...dates })).body.message;

  assert.equal(await message({ checkOutDate: day(5) }), "Check-out must be after check-in");
  assert.equal(await message({ checkInDate: day(-3) }), "Check-in cannot be in the past");
  assert.equal(await message({}), "No Suite room available for these dates");
  assert.equal(save.mock.callCount(), 0);
});

test("a booking is withdrawn when someone else took the last room at the same moment", async () => {
  mock.method(Booking.prototype, "save", async () => {});
  const withdraw = mock.method(Booking.prototype, "deleteOne", (async () => {}) as any);
  const free = [1, -1, 0]; // free, overbooked after saving, then the other guest has it
  mock.method(Hotel, "findById", (async () => ({ hasRoomType: () => true, freeRooms: async () => free.shift() })) as any);

  assert.equal((await call("POST", "/bookings", validBooking)).status, 409);
  assert.equal(withdraw.mock.callCount(), 1);
});

test("editing a booking is admin only and payments need a login", async () => {
  const find = mock.method(Booking, "findById", (async () => null) as any);
  assert.equal((await call("PUT", "/admin/bookings/b1", { status: "confirmed" })).status, 403);
  assert.equal(find.mock.callCount(), 0);

  assert.equal((await call("POST", "/payment/b1/payment", {}, false)).status, 401);
});

test("sessions end when the password changes or the account is deleted", async () => {
  mock.method(Booking, "find", (() => ({ populate: async () => [] })) as any);
  assert.equal((await call("GET", "/bookings")).status, 200);

  signedInAs({ ...guest, tokenVersion: 1 });
  assert.equal((await call("GET", "/bookings")).status, 401);

  signedInAs(null);
  assert.equal((await call("GET", "/bookings")).status, 401);
});

test("unexpected errors return 500 without their details", async () => {
  mock.method(console, "error", () => {});
  mock.method(Booking, "find", () => {
    throw new Error("secret database detail");
  });
  const res = await call("GET", "/bookings");
  assert.equal(res.status, 500);
  assert.doesNotMatch(res.body.message, /secret/);
});

test("admin input is validated", async () => {
  signedInAs(admin);
  const save = mock.method(Hotel.prototype, "save", async () => {});
  const hotel = { name: "H", address: "A", zip: "1", city: "C", state: "S", rate: "120", roomCount: "3" };

  const room = { type: "Suite", price: "200", count: "2" };

  for (const bad of [{ rate: -5 }, { roomCount: 1.5 }, { name: " " }, { reviews: [] }, { roomCount: undefined }, { roomTypes: [room, room] }, { roomTypes: [{ ...room, count: 0 }] }]) {
    assert.equal((await call("POST", "/admin/hotels", { ...hotel, ...bad })).status, 400);
  }
  assert.equal(save.mock.callCount(), 0);
  const added = await call("POST", "/admin/hotels", { ...hotel, roomTypes: [room, { ...room, type: "Queen" }] });
  assert.deepEqual([added.status, added.body.roomCount], [201, 4]); // the sum, not the 3 that was sent

  for (const bad of [{}, { status: "lost" }, { user: "someone-else" }]) {
    assert.equal((await call("PUT", "/admin/bookings/b1", bad)).status, 400);
  }
});

test("an admin cannot overbook a hotel by moving or restoring a booking", async () => {
  signedInAs(admin);
  let free = -1;
  let booking: any;
  const stored = (status: string) => (booking = new Booking({ ...validBooking, user: "b".repeat(24), status }));
  mock.method(Booking, "findById", (async () => booking) as any);
  mock.method(Booking.prototype, "save", async () => {});
  const findHotel = mock.method(Hotel, "findById", (async () => ({ hasRoomType: () => true, freeRooms: async () => free })) as any);
  const edit = async (body: object) => (await call("PUT", "/admin/bookings/b1", body)).status;

  stored("cancelled");
  assert.equal(await edit({ status: "confirmed" }), 409);
  assert.equal(booking.status, "cancelled");

  stored("confirmed").$__reset(); // as if loaded from the database, with nothing modified
  assert.equal(await edit({ checkOutDate: day(9) }), 409);
  assert.equal(booking.checkOutDate.toISOString().slice(0, 10), day(7));

  free = 0;
  assert.equal(await edit({ checkOutDate: day(9) }), 200);

  // Changes that need no extra room are not checked
  const checks = findHotel.mock.callCount();
  stored("pending").$__reset();
  assert.equal(await edit({ status: "confirmed" }), 200);
  assert.equal(await edit({ status: "cancelled", checkOutDate: day(9) }), 200);
  assert.equal(findHotel.mock.callCount(), checks);
});

test("guests can review a finished stay of their own once", async () => {
  const claim = mock.method(Booking, "findOneAndUpdate", (async () => null) as any);
  for (const bad of [{}, { rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: 5, comment: "x".repeat(1001) }, { rating: 5, user: "u2" }]) {
    assert.equal((await call("POST", "/bookings/b1/review", bad)).status, 400);
  }
  assert.equal(claim.mock.callCount(), 0);

  assert.equal((await call("POST", "/bookings/b1/review", { rating: 5 })).status, 404);
  const { checkOutDate, ...filter } = claim.mock.calls[0].arguments[0] as any;
  assert.deepEqual(filter, { _id: "b1", user: "guest-id", status: "confirmed", reviewed: { $ne: true } });
  assert.ok(checkOutDate.$lte <= new Date());

  claim.mock.mockImplementation((async () => ({ _id: "b1", hotel: "h1" })) as any);
  const release = mock.method(Booking, "updateOne", (async () => {}) as any);
  const addReview = mock.fn(async (..._args: unknown[]) => {});
  const findHotel = mock.method(Hotel, "findById", (async () => ({ addReview })) as any);
  assert.equal((await call("POST", "/bookings/b1/review", { rating: 4, comment: " Nice " })).status, 201);
  assert.deepEqual(addReview.mock.calls[0].arguments, ["guest-id", 4, "Nice"]);
  assert.equal(release.mock.callCount(), 0);

  // A review that could not be saved can be tried again
  findHotel.mock.mockImplementation((async () => null) as any);
  assert.equal((await call("POST", "/bookings/b1/review", { rating: 4 })).status, 404);
  assert.deepEqual(release.mock.calls[0].arguments, [{ _id: "b1" }, { reviewed: false }]);
});

test("hotel search is validated, escaped and paged", async () => {
  const steps: Record<string, unknown> = {};
  const query: any = { then: (resolve: (hotels: object[]) => void) => resolve([{ name: "H" }]) };
  for (const step of ["select", "sort", "skip", "limit"]) query[step] = (value: unknown) => ((steps[step] = value), query);
  const find = mock.method(Hotel, "find", (() => query) as any);
  mock.method(Hotel, "countDocuments", (async () => 21) as any);

  for (const bad of ["", "?query=", "?query=a&query=b", "?query[$ne]=a", "?query=a&page=0", "?query=a&page=x", "?query=a&page=1e9"]) {
    assert.equal((await call("GET", "/hotels/search" + bad)).status, 400);
  }
  assert.equal(find.mock.callCount(), 0);

  const { status, body } = await call("GET", "/hotels/search?query=.*&page=3");
  assert.deepEqual([status, body], [200, { hotels: [{ name: "H" }], total: 21 }]);
  assert.deepEqual(steps, { select: "-reviews", sort: "name _id", skip: 20, limit: 10 });
  assert.equal((find.mock.calls[0].arguments[0] as any).name.test("Harborview"), false);
});

test("searching by dates leaves out full hotels", async () => {
  const query: any = { then: (resolve: (hotels: object[]) => void) => resolve([]) };
  for (const step of ["select", "sort", "skip", "limit"]) query[step] = () => query;
  const find = mock.method(Hotel, "find", (() => query) as any);
  mock.method(Hotel, "countDocuments", (async () => 0) as any);
  const hotel = new Hotel({ roomCount: 3, roomTypes: [{ type: "Queen", price: 1, count: 2 }, { type: "Suite", price: 1, count: 1 }] });
  let stays = [stay("Queen", 5, 7), stay("Queen", 5, 7), stay("Suite", 5, 7)];
  mock.method(Booking, "aggregate", (async () => [{ _id: hotel._id, stays }]) as any);
  find.mock.mockImplementation(((filter: any) => (filter._id?.$in ? { select: async () => [hotel] } : query)) as any);
  const lastFilter = () => find.mock.calls.at(-1)!.arguments[0] as any;
  const search = async (params: Record<string, string>) => call("GET", "/hotels/search?" + new URLSearchParams(params));
  const message = async (params: Record<string, string>) => (await search(params)).body.message;

  const bothDates = "Choose both a check-in and a check-out date";
  assert.equal(await message({ checkInDate: day(5) }), bothDates);
  assert.equal(await message({ checkOutDate: day(5) }), bothDates);
  assert.equal(await message({ checkInDate: day(5), checkOutDate: day(5) }), "Check-out must be after check-in");
  assert.equal(await message({ checkInDate: day(-3), checkOutDate: day(5) }), "Check-in cannot be in the past");
  assert.equal(await message({}), "Enter a hotel name or dates to search for");
  assert.equal(find.mock.callCount(), 0);

  const dates = { checkInDate: day(5), checkOutDate: day(7) };
  assert.equal((await search(dates)).status, 200);
  assert.deepEqual(lastFilter()._id.$nin, [hotel._id]);
  stays = [stay("Queen", 5, 7), stay("Queen", 5, 7)]; // the Suite is still free
  await search({ ...dates, query: "inn" });
  assert.deepEqual(lastFilter()._id.$nin, []);
  assert.ok(lastFilter().name.test("Harbor Inn"));
});

test("bookings only accept room types that the hotel has", async () => {
  const hotel = new Hotel({ roomCount: 1, roomTypes: [{ type: "Queen", price: 1 }] });
  assert.deepEqual([hotel.hasRoomType("Queen"), hotel.hasRoomType("Standard")], [true, false]);
  assert.equal(new Hotel().hasRoomType("Standard"), true);

  mock.method(Hotel, "findById", (async () => hotel) as any);
  const save = mock.method(Booking.prototype, "save", async () => {});
  const refused = { status: 400, body: { message: "This hotel does not have that room type" } };
  assert.deepEqual(await call("POST", "/bookings", validBooking), refused);

  signedInAs(admin);
  mock.method(Booking, "findById", (async () => new Booking({ ...validBooking, status: "cancelled" })) as any);
  assert.deepEqual(await call("PUT", "/admin/bookings/b1", { roomType: "Penthouse" }), refused);
  assert.equal(save.mock.callCount(), 0);
});

test("rooms are counted per type, and hotels without counts share the total", async () => {
  let booked: object[] = [];
  mock.method(Booking, "find", (async () => booked) as any);
  const free = (hotel: any, type: string) => hotel.freeRooms(type, new Date(day(5)), new Date(day(10)));
  const hotel = new Hotel({ roomCount: 3, roomTypes: [{ type: "Queen", price: 1, count: 2 }, { type: "Suite", price: 1, count: 1 }] });
  const old = new Hotel({ roomCount: 3, roomTypes: [{ type: "Queen", price: 1 }, { type: "Suite", price: 1 }] });

  booked = [stay("Suite", 5, 10)];
  assert.deepEqual([await free(hotel, "Suite"), await free(hotel, "Queen")], [0, 2]);
  assert.deepEqual([await free(old, "Suite"), await free(old, "Queen")], [2, 2]);
  assert.equal(await free(new Hotel({ roomCount: 3 }), "Standard"), 2);
  assert.ok((await free(hotel, "Penthouse")) <= 0);

  booked = [stay("Queen", 5, 7), stay("Queen", 7, 9)]; // one after the other, so they can share a room
  assert.equal(await free(hotel, "Queen"), 1);
  booked = [stay("Queen", 5, 8), stay("Queen", 7, 9)];
  assert.equal(await free(hotel, "Queen"), 0);
  booked = [stay("Queen", 1, 6), stay("Queen", 2, 7)]; // both started earlier
  assert.equal(await free(hotel, "Queen"), 0);
  booked = [stay("Queen", 1, 6), stay("Queen", 3, 9), stay("Queen", 6, 9)];
  assert.equal(await free(hotel, "Queen"), 0);
});

test("editing a hotel keeps the rooms that are booked", async () => {
  // Two Queen rooms on the same night, and a third stay that starts when the first ends
  mock.method(Booking, "find", (async () => [stay("Queen", 5, 8), stay("Queen", 6, 9), stay("Queen", 8, 10), stay("Suite", 5, 6)]) as any);
  const fields = { name: "H", address: "A", zip: "1", city: "C", state: "S", rate: 1 };
  const types = (queen: number, suite: number) => [{ type: "Queen", price: 1, count: queen }, { type: "Suite", price: 1, count: suite }];
  const before = new Hotel({ ...fields, roomCount: 5, roomTypes: types(3, 2) });
  mock.method(Hotel, "findById", (async () => before) as any);
  const update = mock.method(Hotel, "findByIdAndUpdate", (async (_id: string, value: object) => new Hotel(value)) as any);
  const edit = async (roomTypes: object[]) => call("PUT", "/admin/hotels/h1", { ...fields, name: "New", roomTypes });

  assert.equal((await edit(types(2, 1))).status, 403);
  signedInAs(admin);
  assert.equal((await edit([{ type: "Queen", price: 1 }])).status, 400);
  assert.equal(update.mock.callCount(), 0);

  assert.equal((await edit(types(2, 1))).status, 200);
  assert.equal(update.mock.callCount(), 1);

  const few = await edit(types(1, 1));
  assert.deepEqual([few.status, few.body.message], [409, '2 "Queen" rooms are booked for the same night, so there cannot be only 1']);
  const undo = update.mock.calls.at(-1)!.arguments[1] as any;
  assert.deepEqual([undo.name, undo.roomCount, undo.roomTypes.length], ["H", 5, 2]);
  assert.match((await edit([types(3, 1)[0]])).body.message, /"Suite" has current or upcoming bookings/);
});

test("only admins can change admin rights, and never their own", async () => {
  const update = mock.method(User, "findByIdAndUpdate", (async () => ({})) as any);
  const status = async (id: string, body: object) => (await call("PUT", "/admin/users/" + id, body)).status;
  assert.equal(await status("u2", { isAdmin: true }), 403);

  signedInAs(admin);
  assert.equal(await status("guest-id", { isAdmin: false }), 403);
  assert.equal(await status("GUEST-ID", { isAdmin: false }), 403);
  for (const bad of [{}, { isAdmin: "yes" }, { isAdmin: true, password: "x" }]) assert.equal(await status("u2", bad), 400);
  assert.equal(update.mock.callCount(), 0);

  assert.equal(await status("u2", { isAdmin: true }), 200);
  assert.deepEqual(update.mock.calls[0].arguments, ["u2", { isAdmin: true }]);
});

test("only admins can remove a review", async () => {
  const pull = mock.method(Hotel, "findOneAndUpdate", (async () => null) as any);
  assert.equal((await call("DELETE", "/admin/hotels/h1/reviews/r1")).status, 403);
  assert.equal(pull.mock.callCount(), 0);

  signedInAs(admin);
  assert.equal((await call("DELETE", "/admin/hotels/h1/reviews/r1")).status, 404);
  pull.mock.mockImplementation((async () => ({})) as any);
  assert.equal((await call("DELETE", "/admin/hotels/h1/reviews/r1")).status, 200);
  assert.deepEqual(pull.mock.calls[1].arguments, [{ _id: "h1", "reviews._id": "r1" }, { $pull: { reviews: { _id: "r1" } } }]);
});

test("hotels with active bookings and the admin's own account cannot be deleted", async () => {
  signedInAs(admin);
  const removeHotel = mock.method(Hotel, "findByIdAndDelete", (async () => ({})) as any);
  const removeUser = mock.method(User, "findByIdAndDelete", (async () => ({ _id: "u2" })) as any);
  const removeBookings = mock.method(Booking, "deleteMany", (async () => ({})) as any);
  let active = 2;
  mock.method(Booking, "countDocuments", (async () => active) as any);

  assert.equal((await call("DELETE", "/admin/hotels/h1")).status, 409);
  assert.equal(removeHotel.mock.callCount(), 0);
  active = 0;
  assert.equal((await call("DELETE", "/admin/hotels/h1")).status, 200);

  assert.equal((await call("DELETE", "/admin/users/guest-id")).status, 403);
  assert.equal(removeUser.mock.callCount(), 0);
  assert.equal((await call("DELETE", "/admin/users/u2")).status, 200);
  assert.deepEqual(removeBookings.mock.calls[0].arguments[0], { user: "u2" });
});

test("a reset link changes the password once and is no login token", async () => {
  const user = new User({ email: "a@example.com", firstName: "A", lastName: "B", password: "old" });
  const save = mock.method(user, "save", async () => {});
  mock.method(User, "findOne", (async ({ email }: any) => (email === user.email ? user : null)) as any);
  mock.method(User, "findById", (async () => user) as any);
  const log = mock.method(console, "log", () => {});

  const known = await call("POST", "/auth/forgot-password", { email: user.email }, false);
  const unknown = await call("POST", "/auth/forgot-password", { email: "b@example.com" }, false);
  assert.deepEqual(known, unknown);
  assert.equal(log.mock.callCount(), 1);
  const link = (log.mock.calls[0].arguments[0] as string).split("token=")[1];
  assert.ok(!JSON.stringify(known.body).includes(link));
  assert.throws(() => jwt.verify(link, process.env.JWT_SECRET));

  const reset = async (token: string) =>
    (await call("POST", "/auth/reset-password", { token, newPassword: "changed1" }, false)).status;
  assert.equal(await reset(user.generateJWT()), 400);
  assert.equal(save.mock.callCount(), 0);
  assert.equal(await reset(link), 200);
  assert.ok(user.validatePassword("changed1"));
  assert.equal(await reset(link), 400);
});

test("reset links are not printed in production", async () => {
  const log = mock.method(console, "log", () => {});
  process.env.NODE_ENV = "production";
  const { status, body } = await call("POST", "/auth/forgot-password", { email: "a@example.com" }, false);
  delete process.env.NODE_ENV;
  assert.equal(status, 503);
  assert.equal(body.message, "Password reset is not available yet");
  assert.equal(log.mock.callCount(), 0);
});

test("only failed logins count towards the limit", async () => {
  let valid = true;
  mock.method(User, "findOne", (async () => ({ validatePassword: () => valid, generateJWT: () => "token" })) as any);
  const login = async () => (await call("POST", "/auth/login", { email: "a@example.com", password: "x" }, false)).status;

  for (let i = 0; i < 8; i++) assert.equal(await login(), 200);
  valid = false;
  for (let i = 0; i < 5; i++) assert.equal(await login(), 401);
  assert.equal(await login(), 429);
});
