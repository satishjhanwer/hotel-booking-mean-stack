import { Router, Request, Response, NextFunction } from "express";
import Joi from "joi";
import Hotel, { hasFreeRoom } from "../models/Hotel.js";
import authMiddleware from "../middleware/authMiddleware.js";
import HttpError from "../middleware/HttpError.js";
import { bothDates, stayDates } from "./stayDates.js";

const router = Router();

const PAGE_SIZE = 10;

const searchSchema = Joi.object({
  query: Joi.string().trim().max(100),
  ...stayDates,
  page: Joi.number().integer().min(1).max(1000).default(1),
})
  .and("checkInDate", "checkOutDate")
  .or("query", "checkInDate")
  .messages({ "object.and": bothDates, "object.missing": "Enter a hotel name or dates to search for" });

router.get("/", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hotels = await Hotel.find().select("-reviews");
    res.json(hotels);
  } catch (error) {
    next(error);
  }
});

router.get("/search", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error, value } = searchSchema.validate(req.query);
  if (error) return next(error);
  try {
    const { query, checkInDate, checkOutDate, page } = value;
    const filter = {
      ...(query && { name: new RegExp(RegExp.escape(query), "i") }),
      ...(checkInDate && (await hasFreeRoom(checkInDate, checkOutDate))),
    };
    const [hotels, total] = await Promise.all([
      Hotel.find(filter)
        .select("-reviews")
        .sort("name _id") // without a fixed order, pages could repeat or skip hotels
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE),
      Hotel.countDocuments(filter),
    ]);
    res.json({ hotels, total });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hotel = await Hotel.findById(req.params.id).populate("reviews.user", "firstName");
    if (!hotel) {
      return next(new HttpError(404, "Hotel not found"));
    }
    res.json(hotel);
  } catch (error) {
    next(error);
  }
});

export default router;
