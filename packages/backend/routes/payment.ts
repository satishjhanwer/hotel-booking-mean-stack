import { Router, Request, Response, NextFunction } from "express";
import Booking from "../models/Booking.js";
import authMiddleware from "../middleware/authMiddleware.js";
import HttpError from "../middleware/HttpError.js";

const router = Router();

// Simulated payment that always succeeds
router.post("/:bookingId/payment", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await Booking.findOneAndUpdate(
      { _id: req.params.bookingId, user: req.user.id, status: { $ne: "cancelled" } },
      { status: "confirmed", paymentStatus: "paid" },
      { returnDocument: "after" }
    );
    if (!booking) return next(new HttpError(404, "Booking not found"));
    res.status(200).json({ message: "Payment successful and booking confirmed", booking });
  } catch (error) {
    next(error);
  }
});

export default router;
