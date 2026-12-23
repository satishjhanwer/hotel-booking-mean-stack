import { config } from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import Booking from "./models/Booking.js";
import Hotel from "./models/Hotel.js";
import User from "./models/User.js";

config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

const hotels = [
  {
    name: "Harborview Hotel",
    address: "18 Bay Street",
    zip: "94105",
    city: "San Francisco",
    state: "California",
    rate: 189,
    roomCount: 24,
    roomTypes: [
      { type: "Queen", price: 189, count: 14 },
      { type: "King", price: 229, count: 10 },
    ],
    reviews: [],
  },
  {
    name: "Central Park Inn",
    address: "42 West 58th Street",
    zip: "10019",
    city: "New York",
    state: "New York",
    rate: 245,
    roomCount: 18,
    roomTypes: [
      { type: "Double", price: 245, count: 10 },
      { type: "Suite", price: 340, count: 8 },
    ],
    reviews: [],
  },
  {
    name: "Desert Bloom Resort",
    address: "700 Palm Canyon Drive",
    zip: "92262",
    city: "Palm Springs",
    state: "California",
    rate: 165,
    roomCount: 32,
    roomTypes: [
      { type: "King", price: 165, count: 20 },
      { type: "Poolside Suite", price: 275, count: 12 },
    ],
    reviews: [],
  },
  {
    name: "Lakeside Lodge",
    address: "9 Shoreline Road",
    zip: "60601",
    city: "Chicago",
    state: "Illinois",
    rate: 155,
    roomCount: 21,
    roomTypes: [
      { type: "Queen", price: 155, count: 12 },
      { type: "Lake View King", price: 215, count: 9 },
    ],
    reviews: [],
  },
  // One room, booked out by the second guest: use it to test availability
  {
    name: "Clifftop Cottage",
    address: "1 Ocean Drive",
    zip: "93940",
    city: "Monterey",
    state: "California",
    rate: 310,
    roomCount: 1,
    roomTypes: [{ type: "Entire Cottage", price: 310, count: 1 }],
    reviews: [],
  },
  // No room types, so guests can only book a "Standard" room
  {
    name: "Old Town Guesthouse",
    address: "77 Market Lane",
    zip: "02108",
    city: "Boston",
    state: "Massachusetts",
    rate: 99,
    roomCount: 6,
    roomTypes: [],
    reviews: [],
  },
];

// Midnight UTC, the same value the booking form's date fields produce
const daysFromToday = (days: number) => {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
};

// Fixed ids let every run reset these bookings, so their dates stay relative to today
const bookings = [
  { _id: "5eed00000000000000000001", guest: 0, hotel: "Harborview Hotel", roomType: "Queen", from: 10, to: 13, status: "pending", paymentStatus: "pending" },
  { _id: "5eed00000000000000000002", guest: 0, hotel: "Central Park Inn", roomType: "Suite", from: 20, to: 22, status: "confirmed", paymentStatus: "paid" },
  { _id: "5eed00000000000000000003", guest: 0, hotel: "Lakeside Lodge", roomType: "Queen", from: -14, to: -10, status: "confirmed", paymentStatus: "paid" },
  { _id: "5eed00000000000000000004", guest: 0, hotel: "Desert Bloom Resort", roomType: "King", from: 5, to: 7, status: "cancelled", paymentStatus: "pending" },
  { _id: "5eed00000000000000000005", guest: 1, hotel: "Clifftop Cottage", roomType: "Entire Cottage", from: 30, to: 35, status: "confirmed", paymentStatus: "paid" },
];

async function seedUser(
  email: string,
  password: string,
  firstName: string,
  lastName: string,
  isAdmin: boolean,
) {
  const user = new User({ email, firstName, lastName, isAdmin });
  user.password = user.generateHash(password);
  const result = await User.updateOne(
    { email },
    { $setOnInsert: user.toObject() },
    { upsert: true },
  );
  return result.upsertedCount > 0;
}

async function seed() {
  const mongoUri = process.env.DB_URI;
  if (!mongoUri)
    throw new Error(
      "DB_URI is missing. Set it in packages/backend/.env before running the seed command.",
    );
  await mongoose.connect(mongoUri);

  let insertedHotels = 0;
  for (const hotel of hotels) {
    const result = await Hotel.updateOne(
      { name: hotel.name, city: hotel.city },
      { $setOnInsert: hotel },
      { upsert: true },
    );
    insertedHotels += result.upsertedCount;
  }

  const adminInserted = await seedUser(
    process.env.SEED_ADMIN_EMAIL ?? "admin@hotelbooking.com",
    process.env.SEED_ADMIN_PASSWORD ?? "HotelAdmin123!",
    "Local",
    "Admin",
    true,
  );
  const guestEmails = [
    process.env.SEED_GUEST_EMAIL ?? "guest@hotelbooking.com",
    "guest2@hotelbooking.com",
  ];
  const guestPassword = process.env.SEED_GUEST_PASSWORD ?? "Guest123!";
  const guestInserted = await seedUser(guestEmails[0], guestPassword, "Demo", "Guest", false);
  const secondGuestInserted = await seedUser(guestEmails[1], guestPassword, "Second", "Guest", false);

  for (const { _id, guest, hotel, from, to, ...booking } of bookings) {
    const { city } = hotels.find(({ name }) => name === hotel)!;
    await Booking.replaceOne(
      { _id },
      {
        ...booking,
        user: (await User.findOne({ email: guestEmails[guest] }))!._id,
        hotel: (await Hotel.findOne({ name: hotel, city }))!._id,
        checkInDate: daysFromToday(from),
        checkOutDate: daysFromToday(to),
      },
      { upsert: true, runValidators: true },
    );
  }

  console.log(
    "Seed complete: " +
      insertedHotels +
      " hotel(s), " +
      (Number(adminInserted) + Number(guestInserted) + Number(secondGuestInserted)) +
      " user(s) added. Existing hotels and users were left unchanged. " +
      bookings.length +
      " sample bookings were reset.",
  );
  console.log(
    "Local admin: admin@hotelbooking.com / HotelAdmin123! (override with SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD)",
  );
  console.log(
    "Local guest: guest@hotelbooking.com / Guest123! (override with SEED_GUEST_EMAIL and SEED_GUEST_PASSWORD)",
  );
  console.log("Second guest: guest2@hotelbooking.com, same password as the local guest");
}

seed()
  .catch((error) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
