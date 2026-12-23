import mongoose, { Document, Schema } from "mongoose";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jsonwebtoken from "jsonwebtoken";

interface IUser extends Document {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  isAdmin: boolean;
  tokenVersion: number;
  generateResetToken(): string;
  generateHash(password: string): string;
  validatePassword(password: string): boolean;
  updateProfile(firstName?: string, lastName?: string): Promise<void>;
  generateJWT(): string;
}

const userSchema: Schema<IUser> = new Schema<IUser>({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  isAdmin: { type: Boolean, default: false },
  // Raising this ends every session and cancels every reset link that was made before
  tokenVersion: { type: Number, default: 0 },
});

// A separate key, so a reset token never works as a login token or the other way round
const resetKey = () => crypto.createHmac("sha256", process.env.JWT_SECRET as string).update("password-reset").digest();

userSchema.methods.generateResetToken = function (): string {
  return jsonwebtoken.sign({ id: this._id, tokenVersion: this.tokenVersion }, resetKey(), { expiresIn: "1h" });
};

// Throws when the token is invalid or expired
export const readResetToken = (token: string): { id: string; tokenVersion: number } => jsonwebtoken.verify(token, resetKey());

userSchema.methods.generateHash = function (password: string): string {
  return bcrypt.hashSync(password, bcrypt.genSaltSync(8));
};

userSchema.methods.validatePassword = function (password: string): boolean {
  return bcrypt.compareSync(password, this.password);
};

userSchema.methods.updateProfile = async function (firstName?: string, lastName?: string): Promise<void> {
  this.firstName = firstName ?? this.firstName;
  this.lastName = lastName ?? this.lastName;
  await this.save();
};

userSchema.methods.generateJWT = function (): string {
  const today = new Date();
  const exp = new Date(today);
  exp.setDate(today.getDate() + 60);

  return jsonwebtoken.sign(
    {
      id: this._id,
      email: this.email,
      isAdmin: this.isAdmin,
      tokenVersion: this.tokenVersion,
      exp: Math.floor(exp.getTime() / 1000),
    },
    process.env.JWT_SECRET
  );
};

const User = mongoose.model<IUser>("User", userSchema);
export default User;
