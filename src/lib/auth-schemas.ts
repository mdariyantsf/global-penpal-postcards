import { z } from "zod";

export const emailSchema = z.string().trim().email("Enter a valid email").max(255);
export const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(72);
export const otpSchema = z.string().regex(/^\d{6}$/, "Enter the six-digit code from your email");
export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(80),
  email: emailSchema,
  password: passwordSchema,
});