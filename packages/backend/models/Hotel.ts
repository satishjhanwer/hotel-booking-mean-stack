import mongoose, { Document, Schema } from "mongoose";
import Booking from "./Booking.js";

interface IRoomType {
  type: string;
  price: number;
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
  countBookings(checkInDate: Date, checkOutDate: Date): Promise<number>;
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

hotelSchema.methods.countBookings = function (checkInDate: Date, checkOutDate: Date): Promise<number> {
  return Booking.countDocuments({ hotel: this._id, ...overlapping(checkInDate, checkOutDate) }).exec();
};

// Hotels without room types offer a "Standard" room
hotelSchema.methods.hasRoomType = function (type: string): boolean {
  return this.roomTypes.length ? this.roomTypes.some((room: IRoomType) => room.type === type) : type === "Standard";
};

// A filter for hotels that still have a free room on these dates
export const hasFreeRoom = async (checkInDate: Date, checkOutDate: Date) => {
  const booked: { _id: mongoose.Types.ObjectId; count: number }[] = await Booking.aggregate([
    { $match: overlapping(checkInDate, checkOutDate) },
    { $group: { _id: "$hotel", count: { $sum: 1 } } },
  ]);
  // MongoDB refuses an empty $nor
  return booked.length ? { $nor: booked.map(({ _id, count }) => ({ _id, roomCount: { $lte: count } })) } : {};
};

const Hotel = mongoose.model<IHotel>("Hotel", hotelSchema);
export default Hotel;
