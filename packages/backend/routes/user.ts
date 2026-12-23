import { Router, Request, Response, NextFunction } from "express";
import Joi from "joi";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import HttpError from "../middleware/HttpError.js";

const router = Router();

const profileSchema = Joi.object({
  firstName: Joi.string(),
  lastName: Joi.string(),
});

const passwordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(6).required(),
});

router.get("/profile", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return next(new HttpError(404, "User not found"));
    res.json(user);
  } catch (error) {
    next(error);
  }
});

// Update profile
router.put("/profile", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error } = profileSchema.validate(req.body);
  if (error) return next(error);
  try {
    const { firstName, lastName } = req.body;
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return next(new HttpError(404, "User not found"));
    await user.updateProfile(firstName, lastName);
    res.json(user);
  } catch (error) {
    next(error);
  }
});

// Change password
router.put("/password", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const { error } = passwordSchema.validate(req.body);
  if (error) return next(error);
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return next(new HttpError(404, "User not found"));

    const isValid = user.validatePassword(currentPassword);
    if (!isValid) return next(new HttpError(400, "Current password is incorrect"));

    user.password = user.generateHash(newPassword);
    user.tokenVersion += 1;
    await user.save();
    // The new token keeps this session alive while all others end
    res.json({ message: "Password updated successfully", token: user.generateJWT() });
  } catch (error) {
    next(error);
  }
});

export default router;
