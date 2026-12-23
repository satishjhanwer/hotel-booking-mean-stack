import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import HttpError from "./HttpError.js";

const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const token = req.headers["authorization"];

  if (!token) {
    // Pass error to the next middleware (error handler)
    return next(new HttpError(401, "Access denied. No token provided."));
  }

  const expired = new HttpError(401, "Your session has expired. Please log in again.");
  let decoded: { id: string; tokenVersion?: number };
  try {
    decoded = jwt.verify(token.split(" ")[1], process.env.JWT_SECRET as string);
  } catch (err) {
    return next(expired);
  }

  // Read the user on every request, so deleted accounts, password changes and admin rights apply at once
  const user = await User.findById(decoded.id).select("email isAdmin tokenVersion");
  if (!user || user.tokenVersion !== (decoded.tokenVersion ?? 0)) {
    return next(expired);
  }
  req.user = { id: user.id, email: user.email, isAdmin: user.isAdmin };
  next();
};

export default authMiddleware;
