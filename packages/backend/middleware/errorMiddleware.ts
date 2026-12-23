import { Request, Response, NextFunction } from "express";

// Custom error handling middleware
const errorMiddleware = (err: Error | string, req: Request, res: Response, next: NextFunction) => {
  // Several handlers call next("message") with a plain string
  const message = typeof err === "string" ? err : err.message;
  console.error(message); // Log the error details (optional)

  // Send error response
  // check the status and based on that return error

  res.status(400).json({ message });
};

export default errorMiddleware;
