import { z } from "zod";

const strongPasswordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[\d\W_]/, "Password must contain a number or special character");

export const registerSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: strongPasswordSchema,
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
  new_password: strongPasswordSchema,
});

export const adminUsersQuerySchema = z.object({
  role: z.enum(["OPERATOR", "SUPERVISOR", "AUDITOR", "ADMIN"]).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(25),
});

export const adminUpdateUserSchema = z
  .object({
    role: z.enum(["OPERATOR", "SUPERVISOR", "AUDITOR", "ADMIN"]).optional(),
    is_active: z.boolean().optional(),
  })
  .refine((data) => data.role !== undefined || data.is_active !== undefined, {
    message: "At least one of role or is_active must be provided",
  });
