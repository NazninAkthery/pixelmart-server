import "dotenv/config";
import { z } from "zod";

const secret = z
  .string()
  .min(32)
  .refine((value) => !value.startsWith("replace-with-"), "Set a real random secret");

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().min(1).default("http://localhost:3000"),
  MONGODB_URI: z.string().min(1),
  MONGODB_DB: z.string().min(1).default("pixelmart"),
  BETTER_AUTH_URL: z.string().url(),
  BETTER_AUTH_SECRET: secret,
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
  IMGBB_API_KEY: z.string().default(""),
  CLOUDINARY_CLOUD_NAME: z.string().default(""),
  CLOUDINARY_API_KEY: z.string().default(""),
  CLOUDINARY_API_SECRET: z.string().default(""),
  GEMINI_API_KEY: z.string().default(""),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  MAINTENANCE_KEY: secret,
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
  throw new Error(`Invalid environment configuration: ${fields}`);
}

export const env = parsed.data;

export const clientOrigins = env.CLIENT_ORIGIN.split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

export const primaryClientOrigin = clientOrigins[0] ?? "http://localhost:3000";
export const isProduction = env.NODE_ENV === "production";
