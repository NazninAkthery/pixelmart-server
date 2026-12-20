import Stripe from "stripe";
import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";

export const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;

export function requireStripe(): Stripe {
  if (!stripe) throw new ApiError(503, "Payments are not configured.");
  return stripe;
}

export const toCents = (amount: number) => Math.round(amount * 100);
