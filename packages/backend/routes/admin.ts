import { Router, Request, Response, NextFunction } from "express";
import Joi from "joi";
import Booking from "../models/Booking.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import authMiddleware from "../middleware/authMiddleware.js";
import Hotel, { bookedRoomsLost } from "../models/Hotel.js";
import User from "../models/User.js";
import HttpError from "../middleware/HttpError.js";

const router = Router();

const hotelSchema = Joi.object({
  name: Joi.string().trim().required(),
  address: Joi.string().trim().required(),
  zip: Joi.string().trim().required(),
  city: Joi.string().trim().required(),
  state: Joi.string().trim().required(),
  rate: Joi.number().positive().required(),
  // With room types, the total is the sum of their counts
  roomCount: Joi.when("roomTypes", {
    is: Joi.array().min(1).required(),
    then: Joi.any().strip(),
    otherwise: Joi.number().integer().min(1).required(),
  }),
  roomTypes: Joi.array().items(
    Joi.object({
      type: Joi.string().trim().required(),
      price: Joi.number().positive().required(),
      count: Joi.number().integer().min(1).required(),
    })
  )
    .default([])
    .unique("type")
    .messages({ "array.unique": "Each room type can only be listed once" }),
});

const readHotel = (body: unknown) => {
  const { error, value } = hotelSchema.validate(body);
  if (!error && value.roomTypes.length) {
    value.roomCount = value.roomTypes.reduce((sum: number, room: { count: number }) => sum + room.count, 0);
  }
  return { error, value };
};

const bookingUpdateSchema = Joi.object({
  roomType: Joi.string(),
  checkInDate: Joi.date(),
  checkOutDate: Joi.date(),
  status: Joi.valid("pending", "confirmed", "cancelled"),
  paymentStatus: Joi.valid("pending", "paid"),
}).min(1);

const userUpdateSchema = Joi.object({
  isAdmin: Joi.boolean().strict().required(),
});

// Ids are hexadecimal, and MongoDB accepts them in upper case too
const isOwnId = (req: Request) => String(req.params.id).toLowerCase() === req.user.id;

router.post("/hotels", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error, value } = readHotel(req.body);
  if (error) return next(error);
  try {
    const hotel = new Hotel(value);
    await hotel.save();
    res.status(201).json(hotel);
  } catch (error) {
    next(error);
  }
});

router.put("/hotels/:id", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error, value } = readHotel(req.body);
  if (error) return next(error);
  try {
    const before = await Hotel.findById(req.params.id);
    const after = before && (await Hotel.findByIdAndUpdate(req.params.id, value, { returnDocument: "after" }));
    if (!before || !after) return next(new HttpError(404, "Hotel not found"));

    // Checked after saving, so a guest booking at the same moment cannot slip in between
    const problem = await bookedRoomsLost(before, after);
    if (problem) {
      await Hotel.findByIdAndUpdate(req.params.id, Object.fromEntries(Object.keys(value).map(key => [key, before.get(key)])));
      return next(new HttpError(409, problem));
    }
    res.json(after);
  } catch (error) {
    next(error);
  }
});

router.delete("/hotels/:id", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const active = await Booking.countDocuments({
      hotel: req.params.id,
      status: { $ne: "cancelled" },
      checkOutDate: { $gt: new Date() },
    });
    if (active > 0) {
      return next(new HttpError(409, `This hotel has ${active} current or upcoming booking(s), so it cannot be deleted`));
    }
    const hotel = await Hotel.findByIdAndDelete(req.params.id);
    if (!hotel) {
      return next(new HttpError(404, "Hotel not found"));
    }
    res.json({ message: "Hotel deleted" });
  } catch (error) {
    next(error);
  }
});

// The booking stays marked as reviewed, so the guest cannot post the review again
router.delete("/hotels/:id/reviews/:reviewId", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, reviewId } = req.params;
    const hotel = await Hotel.findOneAndUpdate({ _id: id, "reviews._id": reviewId }, { $pull: { reviews: { _id: reviewId } } });
    if (!hotel) return next(new HttpError(404, "Review not found"));
    res.json({ message: "Review removed" });
  } catch (error) {
    next(error);
  }
});

router.get("/users", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await User.find().select("-password");
    res.json(users);
  } catch (error) {
    next(error);
  }
});

router.put("/users/:id", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error, value } = userUpdateSchema.validate(req.body);
  if (error) return next(error);
  if (isOwnId(req)) {
    return next(new HttpError(403, "You cannot change your own admin rights"));
  }
  try {
    const user = await User.findByIdAndUpdate(req.params.id, value);
    if (!user) return next(new HttpError(404, "User not found"));
    res.json({ message: "Admin rights updated" });
  } catch (error) {
    next(error);
  }
});

router.delete("/users/:id", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  if (isOwnId(req)) {
    return next(new HttpError(403, "You cannot delete your own account"));
  }
  try {
    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
      return next(new HttpError(404, "User not found"));
    }

    // Otherwise their bookings would keep rooms occupied
    await Booking.deleteMany({ user: user._id });
    res.json({ message: "User deleted" });
  } catch (error) {
    next(error);
  }
});

router.get("/bookings", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bookings = await Booking.find().sort("-checkInDate").populate([{ path: "user", select: "-password" }, { path: "hotel", select: "-reviews" }]);
    res.json(bookings);
  } catch (error) {
    next(error);
  }
});

router.put("/bookings/:id", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error, value } = bookingUpdateSchema.validate(req.body);
  if (error) return next(error);
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return next(new HttpError(404, "Booking not found"));
    }
    const before = booking.toObject();
    booking.set(value);
    if (booking.checkOutDate <= booking.checkInDate) {
      return next(new HttpError(400, "Check-out must be after check-in"));
    }
    const newRoomType = booking.roomType !== before.roomType;
    const needsRoom =
      booking.status !== "cancelled" &&
      (before.status === "cancelled" || newRoomType || booking.isModified("checkInDate") || booking.isModified("checkOutDate"));
    const hotel = needsRoom || newRoomType ? await Hotel.findById(booking.hotel) : null;
    if ((needsRoom || newRoomType) && !hotel) return next(new HttpError(409, "This hotel is no longer listed"));
    if (hotel && newRoomType && !hotel.hasRoomType(booking.roomType)) {
      return next(new HttpError(400, "This hotel does not have that room type"));
    }

    await booking.save();
    // Counted after saving, so a guest booking at the same moment cannot slip in between
    if (hotel && needsRoom && (await hotel.freeRooms(booking.roomType, booking.checkInDate, booking.checkOutDate)) < 0) {
      booking.set(before);
      await booking.save();
      return next(new HttpError(409, `No ${booking.roomType} room available for these dates`));
    }
    res.json(booking);
  } catch (error) {
    next(error);
  }
});

export default router;
