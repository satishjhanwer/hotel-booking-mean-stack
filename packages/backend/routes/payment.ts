import { Router, Request, Response, NextFunction } from "express";
import Booking from "../models/Booking.js";
import authMiddleware from "../middleware/authMiddleware.js";
import HttpError from "../middleware/HttpError.js";

const router = Router();

router.post("/simulate", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { bookingId } = req.body;

    // Simulate payment processing logic
    const isPaymentSuccessful = Math.random() > 0.2; // 80% success rate for simulation

    if (!isPaymentSuccessful) {
      return res.status(400).json({ message: "Payment failed. Please try again." });
    }

    // If payment is successful, update booking status to 'confirmed'
    const booking = await Booking.findOne({ _id: String(bookingId), user: req.user.id, status: { $ne: "cancelled" } });
    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    booking.status = "confirmed"; // Update booking status
    booking.paymentStatus = "paid";
    await booking.save();

    return res.status(200).json({ message: "Payment successful and booking confirmed!" });
  } catch (error) {
    next(error);
  }
});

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
