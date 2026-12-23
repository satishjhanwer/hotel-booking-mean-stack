import { Request, Response, NextFunction } from "express";
import HttpError from "./HttpError.js";

interface AuthenticatedRequest extends Request {
  user?: { isAdmin: boolean };
}

const adminMiddleware = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user || !req.user.isAdmin) {
    return next(new HttpError(403, "Access forbidden. Admins only."));
  }
  next();
};

export default adminMiddleware;
