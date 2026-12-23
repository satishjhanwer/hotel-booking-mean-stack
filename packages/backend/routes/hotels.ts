import { Router, Request, Response, NextFunction } from "express";
import Joi from "joi";
import Hotel from "../models/Hotel.js";
import authMiddleware from "../middleware/authMiddleware.js";
import HttpError from "../middleware/HttpError.js";

const router = Router();

const PAGE_SIZE = 10;

const searchSchema = Joi.object({
  query: Joi.string().trim().max(100).required(),
  page: Joi.number().integer().min(1).max(1000).default(1),
});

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
    const filter = { name: new RegExp(RegExp.escape(value.query), "i") };
    const [hotels, total] = await Promise.all([
      Hotel.find(filter)
        .select("-reviews")
        .sort("name _id") // without a fixed order, pages could repeat or skip hotels
        .skip((value.page - 1) * PAGE_SIZE)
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
