import { Request, Response, NextFunction } from "express";
import HttpError from "./HttpError.js";

// Custom error handling middleware
const errorMiddleware = (err: Error & { status?: number }, req: Request, res: Response, next: NextFunction) => {
  // Joi and Mongoose both use the name ValidationError; CastError is a malformed id or value
  const status = err.status ?? (["ValidationError", "CastError"].includes(err.name) ? 400 : 500);

  if (status >= 500 && !(err instanceof HttpError)) {
    console.error(err);
    return res.status(status).json({ message: "Something went wrong. Please try again." });
  }
  res.status(status).json({ message: err.message });
};

export default errorMiddleware;
