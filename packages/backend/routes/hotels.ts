import { Router, Request, Response, NextFunction } from "express";
import Hotel from "../models/Hotel.js";
import authMiddleware from "../middleware/authMiddleware.js";
import HttpError from "../middleware/HttpError.js";

const router = Router();

router.get("/", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hotels = await Hotel.find().select("-reviews");
    res.json(hotels);
  } catch (error) {
    next(error);
  }
});

router.get("/search", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page = "1", limit = "10", query } = req.query;
    const parsedPage = parseInt(page as string);
    const parsedLimit = parseInt(limit as string);

    if (!query || typeof query !== "string") {
      return next(new HttpError(400, "Invalid query parameter"));
    }

    const hotels = await Hotel.find({ name: new RegExp(RegExp.escape(query), "i") })
      .select("-reviews")
      .limit(parsedLimit)
      .skip((parsedPage - 1) * parsedLimit);

    res.json(hotels);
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
