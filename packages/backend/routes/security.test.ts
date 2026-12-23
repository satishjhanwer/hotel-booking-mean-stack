import assert from "node:assert/strict";
import { AddressInfo } from "node:net";
import { after, afterEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import Booking from "../models/Booking";
import Hotel from "../models/Hotel";
import User from "../models/User";
import errorMiddleware from "../middleware/errorMiddleware";
import authRoutes from "./auth";
import bookingRoutes from "./bookings";
import paymentRoutes from "./payment";

// Model calls are mocked, so these tests need no database.
process.env.JWT_SECRET = "test-secret";
const token = jwt.sign({ id: "guest-id", isAdmin: false }, process.env.JWT_SECRET);

const app = express();
app.use(express.json());
app.use("/auth", authRoutes);
app.use("/bookings", bookingRoutes);
app.use("/payment", paymentRoutes);
app.use(errorMiddleware);
const server = app.listen(0);

after(() => server.close());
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
  const find = mock.method(Booking, "findOne", none as any);
  const update = mock.method(Booking, "findOneAndUpdate", none as any);

  const res = await call("DELETE", "/bookings/b1");
  await call("POST", "/bookings/b1/pay");
  await call("POST", "/payment/b1/payment");

  assert.deepEqual(res, { status: 400, body: { message: "Booking not found" } });
  for (const fn of [remove, find, update]) {
    const filter = fn.mock.calls[0].arguments[0] as any;
    assert.deepEqual([filter._id, filter.user], ["b1", "guest-id"]);
  }
});

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const validBooking = { hotel: "a".repeat(24), roomType: "Suite", checkInDate: day(5), checkOutDate: day(7) };

test("creating a booking ignores status, payment and card fields", async () => {
  mock.method(Booking.prototype, "save", async () => {});
  mock.method(Hotel, "findById", (async () => ({ checkAvailability: async () => true })) as any);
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
  mock.method(Hotel, "findById", (async () => ({ checkAvailability: async () => false })) as any);
  const message = async (dates: object) => (await call("POST", "/bookings", { ...validBooking, ...dates })).body.message;

  assert.equal(await message({ checkOutDate: day(5) }), "Check-out must be after check-in");
  assert.equal(await message({ checkInDate: day(-3) }), "Check-in cannot be in the past");
  assert.equal(await message({}), "No rooms available for these dates");
  assert.equal(save.mock.callCount(), 0);
});

test("booking status is admin only and payments need a login", async () => {
  const update = mock.method(Booking, "findByIdAndUpdate", (async () => null) as any);
  const status = await call("PUT", "/bookings/b1/status", { status: "confirmed" });
  assert.equal(status.body.message, "Access forbidden. Admins only.");
  assert.equal(update.mock.callCount(), 0);

  for (const path of ["/payment/simulate", "/payment/b1/payment"]) {
    const res = await call("POST", path, { bookingId: "b1" }, false);
    assert.equal(res.body.message, "Access denied. No token provided.");
  }
});
