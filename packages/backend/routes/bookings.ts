import { setTimeout } from "node:timers/promises";
import { Router, Request, Response, NextFunction } from "express";
import Joi from "joi";
import Booking from "../models/Booking.js";
import Hotel from "../models/Hotel.js";
import authMiddleware from "../middleware/authMiddleware.js";
import HttpError from "../middleware/HttpError.js";

const router = Router();

const bookingSchema = Joi.object({
  hotel: Joi.string().hex().length(24).required(),
  roomType: Joi.string().required(),
  checkInDate: Joi.date().required(),
  checkOutDate: Joi.date()
    .greater(Joi.ref("checkInDate"))
    .required()
    .messages({ "date.greater": "Check-out must be after check-in" }),
});

const reviewSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().trim().max(1000).allow(""),
});

// GET: List all bookings by the user
router.get("/", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bookings = await Booking.find({ user: req.user.id }).populate("hotel", "-reviews");
    res.json(bookings);
  } catch (error) {
    next(error);
  }
});

// POST: Create a new booking
router.post("/", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    // stripUnknown keeps clients from setting status or paymentStatus
    const { error, value } = bookingSchema.validate(req.body, { stripUnknown: true });
    if (error) return next(error);

    // 36 hours, because "today" west of UTC can still be yesterday here
    if (value.checkInDate.getTime() < Date.now() - 36 * 60 * 60 * 1000) {
      return next(new HttpError(400, "Check-in cannot be in the past"));
    }

    const hotel = await Hotel.findById(value.hotel);
    if (!hotel) return next(new HttpError(404, "Hotel not found"));
    // Simultaneous requests can all see the last room as free. So count again after saving, and withdraw
    // the booking if there are now too many. The random wait lets one of the competing requests win.
    for (let attempt = 0; attempt < 5; attempt++) {
      if ((await hotel.countBookings(value.checkInDate, value.checkOutDate)) >= hotel.roomCount) {
        return next(new HttpError(409, "No rooms available for these dates"));
      }
      const booking = new Booking({ ...value, user: req.user.id });
      await booking.save();
      if ((await hotel.countBookings(value.checkInDate, value.checkOutDate)) <= hotel.roomCount) {
        return res.status(201).json(booking);
      }
      await booking.deleteOne();
      await setTimeout(Math.random() * 200);
    }
    next(new HttpError(409, "Several people are booking this hotel right now. Please try again."));
  } catch (error) {
    next(error);
  }
});

// DELETE: Cancel a booking
router.delete("/:id", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await Booking.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
      checkOutDate: { $gt: new Date() }, // past stays belong in the guest's history
    });
    if (!booking) return next(new HttpError(404, "Booking not found, or the stay is already over"));
    res.json({ message: "Booking canceled" });
  } catch (error) {
    next(error);
  }
});

// POST: Review the hotel after a stay, once per booking
router.post("/:id/review", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error, value } = reviewSchema.validate(req.body);
  if (error) return next(error);
  try {
    // Marking the booking first means that simultaneous requests cannot add two reviews
    const booking = await Booking.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
        status: "confirmed",
        checkOutDate: { $lte: new Date() },
        reviewed: { $ne: true },
      },
      { reviewed: true }
    );
    if (!booking) return next(new HttpError(404, "You can only review a finished stay, and only once"));

    try {
      const hotel = await Hotel.findById(booking.hotel);
      if (!hotel) throw new HttpError(404, "This hotel is no longer listed");
      await hotel.addReview(req.user.id, value.rating, value.comment);
    } catch (error) {
      await Booking.updateOne({ _id: booking._id }, { reviewed: false }); // so the guest can try again
      throw error;
    }
    res.status(201).json({ message: "Review added" });
  } catch (error) {
    next(error);
  }
});

export default router;
