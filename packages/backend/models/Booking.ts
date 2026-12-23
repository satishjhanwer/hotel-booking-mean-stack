import mongoose, { Document, Schema } from "mongoose";

interface IBooking extends Document {
  roomType: string;
  checkInDate: Date;
  checkOutDate: Date;
  hotel: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  paymentStatus: "pending" | "paid";
  status: "pending" | "confirmed" | "cancelled";
  reviewed: boolean;
}

const bookingSchema: Schema = new Schema<IBooking>({
  roomType: { type: String, required: true },
  checkInDate: { type: Date, required: true },
  checkOutDate: { type: Date, required: true },
  hotel: { type: Schema.Types.ObjectId, ref: "Hotel", required: true },
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  paymentStatus: {
    type: String,
    enum: ["pending", "paid"],
    default: "pending",
  },
  status: {
    type: String,
    enum: ["pending", "confirmed", "cancelled"],
    default: "pending",
  },
  reviewed: { type: Boolean, default: false },
});

export const Booking = mongoose.model<IBooking>("Booking", bookingSchema);
export default Booking;
