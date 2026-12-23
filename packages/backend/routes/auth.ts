import { Router, Request, Response, NextFunction } from "express";
import Joi from "joi";
import User, { readResetToken } from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { rateLimiterMiddleware, loginLimiter, registerLimiter, resetLimiter } from "../middleware/rateLimiter.js";
import HttpError from "../middleware/HttpError.js";

const router = Router();

const registerSchema = Joi.object({
  lastName: Joi.string().required(),
  firstName: Joi.string().required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
});

const loginSchema = Joi.object({
  password: Joi.string().required(),
  email: Joi.string().email().required(),
});

const forgotSchema = Joi.object({
  email: Joi.string().email().required(),
});

const resetSchema = Joi.object({
  token: Joi.string().required(),
  newPassword: Joi.string().min(6).required(),
});

router.post("/register", rateLimiterMiddleware(registerLimiter), async (req: Request, res: Response, next: NextFunction) => {
  const { error } = registerSchema.validate(req.body);
  if (error) {
    return next(error);
  }
  try {
    const { email, password, firstName, lastName } = req.body;
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return next(new HttpError(409, "Email already exists"));
    }
    const user = new User({ email, firstName, lastName });
    user.password = user.generateHash(password);
    await user.save();
    res.status(201).json({ message: "User registered successfully" });
  } catch (error) {
    next(error);
  }
});

router.post("/login", rateLimiterMiddleware(loginLimiter), async (req: Request, res: Response, next: NextFunction) => {
  const { error } = loginSchema.validate(req.body);
  if (error) {
    return next(error);
  }
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !user.validatePassword(password)) {
      return next(new HttpError(401, "Invalid email or password"));
    }
    // Give the attempt back, so only failed logins count towards the limit
    await loginLimiter.reward(req.ip as string);
    res.json({
      token: user.generateJWT(),
      message: "Login successful",
      user: { id: user._id, email: user.email, firstName: user.firstName, isAdmin: user.isAdmin },
    });
  } catch (error) {
    next(error);
  }
});

router.post("/forgot-password", rateLimiterMiddleware(resetLimiter), async (req: Request, res: Response, next: NextFunction) => {
  const { error } = forgotSchema.validate(req.body);
  if (error) return next(error);
  // shortcut: the link is only printed in the console, send it by email before going live
  if (process.env.NODE_ENV === "production") {
    return next(new HttpError(503, "Password reset is not available yet"));
  }
  try {
    const user = await User.findOne({ email: req.body.email });
    if (user) {
      console.log(`Password reset link for ${user.email}: http://localhost:4200/reset-password?token=${user.generateResetToken()}`);
    }
    // The same answer either way, so this cannot be used to find out who has an account
    res.json({ message: "If that email has an account, a reset link has been sent. It works for 1 hour." });
  } catch (error) {
    next(error);
  }
});

router.post("/reset-password", rateLimiterMiddleware(resetLimiter), async (req: Request, res: Response, next: NextFunction) => {
  const { error } = resetSchema.validate(req.body);
  if (error) return next(error);
  const invalid = new HttpError(400, "This reset link is invalid or has expired. Please request a new one.");
  let reset;
  try {
    reset = readResetToken(req.body.token);
  } catch (error) {
    return next(invalid);
  }
  try {
    const user = await User.findById(reset.id);
    if (!user || user.tokenVersion !== reset.tokenVersion) return next(invalid);

    user.password = user.generateHash(req.body.newPassword);
    user.tokenVersion += 1; // also makes the link work only once
    await user.save();
    res.json({ message: "Password changed. Please log in." });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", authMiddleware, (req: Request, res: Response) => {
  res.json({ message: "Logout successful. Please discard your JWT token." });
});

export default router;
