import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128, "Password must be at most 128 characters"),
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  preferred_locale: z.enum(["en", "hi", "bn"]).optional().default("en"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
});

export const passwordResetConfirmSchema = z.object({
  token: z.string().min(16, "Invalid reset token"),
  new_password: z.string().min(10, "Password must be at least 10 characters").max(128),
});
