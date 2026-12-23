import mongoose, { Document, Schema } from "mongoose";
import Booking from "./Booking.js";

interface IRoomType {
  type: string;
  price: number;
  count?: number; // missing in hotels from before counts per type, which share roomCount
}

interface IReview {
  user: mongoose.Types.ObjectId;
  rating: number;
  comment?: string;
  date: Date;
}

interface IHotel extends Document {
  name: string;
  address: string;
  zip: string;
  city: string;
  state: string;
  rate: number;
  roomCount: number;
  roomTypes: IRoomType[];
  reviews: IReview[];
  addReview(userId: mongoose.Types.ObjectId, rating: number, comment?: string): Promise<void>;
  rooms(): { type: string; count: number }[];
  freeRooms(type: string, checkInDate: Date, checkOutDate: Date): Promise<number>;
  hasRoomType(type: string): boolean;
}

const hotelSchema: Schema<IHotel> = new Schema<IHotel>({
  name: { type: String, required: true },
  address: { type: String, required: true },
  zip: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  rate: { type: Number, required: true },
  roomCount: { type: Number, required: true },
  roomTypes: [
    {
      type: { type: String, required: true },
      price: { type: Number, required: true },
      count: { type: Number },
    },
  ],
  reviews: [
    {
      user: { type: Schema.Types.ObjectId, ref: "User", required: true },
      rating: { type: Number, min: 1, max: 5, required: true },
      comment: { type: String, required: false },
      date: { type: Date, default: Date.now },
    },
  ],
});

hotelSchema.methods.addReview = async function (userId: mongoose.Types.ObjectId, rating: number, comment?: string): Promise<void> {
  this.reviews.push({ user: userId, rating, comment, date: new Date() });
  await this.save();
};

// Active bookings that overlap these dates
const overlapping = (checkInDate: Date, checkOutDate: Date) => ({
  status: { $ne: "cancelled" as const },
  checkInDate: { $lt: checkOutDate },
  checkOutDate: { $gt: checkInDate },
});

// Hotels without room types offer a "Standard" room
hotelSchema.methods.rooms = function (): { type: string; count: number }[] {
  return this.roomTypes.length
    ? this.roomTypes.map(({ type, count }: IRoomType) => ({ type, count: count ?? this.roomCount }))
    : [{ type: "Standard", count: this.roomCount }];
};

hotelSchema.methods.hasRoomType = function (type: string): boolean {
  return this.rooms().some((room: { type: string }) => room.type === type);
};

type Stay = { roomType: string; checkInDate: Date; checkOutDate: Date };

// The most rooms in use on the same night, from a date on. The number only rises on a check-in day, so those are enough to look at.
const mostAtOnce = (stays: Stay[], from = new Date(0)): number =>
  Math.max(
    0,
    ...stays
      .map(({ checkInDate }) => (checkInDate > from ? checkInDate : from))
      .map(night => stays.filter(stay => stay.checkInDate <= night && stay.checkOutDate > night).length)
  );

// How many rooms of a type are left from a check-in date on, given the stays that overlap. Below 0 means overbooked.
// The total counts too, for hotels without counts per type and for bookings of a type that no longer exists.
const roomsLeft = (hotel: IHotel, type: string, stays: Stay[], checkInDate: Date): number => {
  const count = hotel.rooms().find(room => room.type === type)?.count ?? 0;
  const ofType = stays.filter(stay => stay.roomType === type);
  return Math.min(count - mostAtOnce(ofType, checkInDate), hotel.roomCount - mostAtOnce(stays, checkInDate));
};

hotelSchema.methods.freeRooms = async function (type: string, checkInDate: Date, checkOutDate: Date): Promise<number> {
  const stays: Stay[] = await Booking.find({ hotel: this._id, ...overlapping(checkInDate, checkOutDate) });
  return roomsLeft(this as IHotel, type, stays, checkInDate);
};

// A filter for hotels that still have a free room of any type on these dates
export const hasFreeRoom = async (checkInDate: Date, checkOutDate: Date) => {
  const booked: { _id: mongoose.Types.ObjectId; stays: Stay[] }[] = await Booking.aggregate([
    { $match: overlapping(checkInDate, checkOutDate) },
    { $group: { _id: "$hotel", stays: { $push: { roomType: "$roomType", checkInDate: "$checkInDate", checkOutDate: "$checkOutDate" } } } },
  ]);
  const staysByHotel = new Map(booked.map(({ _id, stays }) => [String(_id), stays]));
  const hotels = await Hotel.find({ _id: { $in: booked.map(({ _id }) => _id) } }).select("roomCount roomTypes");
  const full = hotels.filter(hotel =>
    hotel.rooms().every(({ type }) => roomsLeft(hotel, type, staysByHotel.get(hotel.id)!, checkInDate) <= 0)
  );
  return { _id: { $nin: full.map(hotel => hotel._id) } };
};

// Why a hotel cannot be changed like this: current or upcoming bookings need the rooms that would go
export const bookedRoomsLost = async (before: IHotel, after: IHotel): Promise<string | null> => {
  const stays: Stay[] = await Booking.find({ hotel: before._id, status: { $ne: "cancelled" }, checkOutDate: { $gt: new Date() } });
  for (const { type, count } of before.rooms()) {
    const left = after.rooms().find(room => room.type === type)?.count ?? 0;
    const needed = mostAtOnce(stays.filter(stay => stay.roomType === type));
    if (left < count && needed > left) {
      return left === 0
        ? `"${type}" has current or upcoming bookings, so it cannot be removed or renamed`
        : `${needed} "${type}" rooms are booked for the same night, so there cannot be only ${left}`;
    }
  }
  const needed = mostAtOnce(stays);
  return after.roomCount < before.roomCount && needed > after.roomCount
    ? `${needed} rooms are booked for the same night, so there cannot be only ${after.roomCount}`
    : null;
};

const Hotel = mongoose.model<IHotel>("Hotel", hotelSchema);
export default Hotel;
