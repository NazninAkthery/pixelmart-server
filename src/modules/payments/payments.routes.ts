import express, { Router } from "express";
import { env } from "../../config/env.js";
import { requireStripe } from "../../lib/stripe.js";
import { currentUser, verifyToken } from "../../middleware/auth.js";
import { ApiError } from "../../utils/api-error.js";
import { handleStripeEvent, verifyCheckoutSession } from "./payments.service.js";

/** Stripe needs the untouched body to check the signature, so this router is mounted before express.json. */
export const stripeWebhookRouter = Router();

stripeWebhookRouter.post("/", express.raw({ type: "application/json" }), async (request, response) => {
  const stripe = requireStripe();
  const signature = request.headers["stripe-signature"];
  if (!env.STRIPE_WEBHOOK_SECRET || typeof signature !== "string" || !Buffer.isBuffer(request.body)) {
    throw ApiError.badRequest("Invalid webhook request.");
  }
  let event;
  try {
    event = stripe.webhooks.constructEvent(request.body, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw ApiError.badRequest("Webhook signature verification failed.");
  }
  await handleStripeEvent(event);
  response.json({ received: true });
});

export const paymentsRouter = Router();

// Called by the success page. The server asks Stripe for the real status; the browser can't fake it.
paymentsRouter.get("/verify", verifyToken, async (request, response) => {
  const sessionId = String(request.query.session_id ?? "");
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) throw ApiError.badRequest("Missing payment session.");
  const result = await verifyCheckoutSession(sessionId);
  if (result.order && !result.order.buyerId.equals(currentUser(request)._id)) {
    throw ApiError.forbidden("This payment belongs to another account.");
  }
  response.json({ data: result });
});
