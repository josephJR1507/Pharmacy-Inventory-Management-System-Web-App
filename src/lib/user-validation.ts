import { z } from "zod";

// Shared by the create and update user routes so the rules cannot drift apart
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number");

// Not .uuid(): the seeded branch has the ID "default-branch"
export const branchIdSchema = z.string().min(1, "Please select a branch");
