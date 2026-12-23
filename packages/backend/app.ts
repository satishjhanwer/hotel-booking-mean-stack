import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/user.js";
import adminRoutes from "./routes/admin.js";
import hotelRoutes from "./routes/hotels.js";
import paymentRoutes from "./routes/payment.js";
import bookingRoutes from "./routes/bookings.js";
import errorMiddleware from "./middleware/errorMiddleware.js";

import { config } from "dotenv";

config();

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is missing. Set it in packages/backend/.env");
}

const app = express();

app.use(
  cors({
    optionsSuccessStatus: 204,
    origin: "http://localhost:4200",
    allowedHeaders: "Content-Type,Authorization",
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS",
  })
);

// Middleware for parsing JSON data
app.use(express.json());
app.use((req, res, next) => {
  req.body ??= {}; // Express 5 leaves it undefined when a request has no body
  next();
});

// Connect to MongoDB
mongoose
  .connect(process.env.DB_URI as string)
  .then(() => console.log("Connected to MongoDB"))
  .catch(err => console.error("Error connecting to MongoDB:", err));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/hotels", hotelRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/bookings", bookingRoutes);

// Error handling middleware (register at the end of all routes)
app.use(errorMiddleware);

// Start the server
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
