import { setTimeout } from "node:timers/promises";
import { Router, Request, Response, NextFunction } from "express";
import Joi from "joi";
import Booking from "../models/Booking.js";
import Hotel from "../models/Hotel.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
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

const statusSchema = Joi.object({
  status: Joi.valid("pending", "confirmed", "cancelled").required(),
});

// GET: List all bookings by the user
router.get("/", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bookings = await Booking.find({ user: req.user.id }).populate("hotel");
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

// Pay for a booking (this would be integrated with a payment gateway like Stripe)
router.post("/:id/pay", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await Booking.findOne({ _id: req.params.id, user: req.user.id, status: { $ne: "cancelled" } });
    if (!booking) return next(new HttpError(404, "Booking not found"));

    // Payment logic will go here (e.g., Stripe or PayPal)

    booking.status = "confirmed";
    booking.paymentStatus = "paid";
    await booking.save();
    res.json({ message: "Payment successful" });
  } catch (error) {
    next(error);
  }
});

// Update the status of a booking (admins only, otherwise users could confirm without paying)
router.put("/:id/status", authMiddleware, adminMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error, value } = statusSchema.validate(req.body);
  if (error) return next(error);
  try {
    const booking = await Booking.findByIdAndUpdate(req.params.id, value, { returnDocument: "after" });
    if (!booking) return next(new HttpError(404, "Booking not found"));

    res.json(booking);
  } catch (error) {
    next(error);
  }
});

export default router;
