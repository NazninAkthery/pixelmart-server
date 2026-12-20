import { Router } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import type { OrderDoc, PaymentDoc, ReviewDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { escapeRegex, pageMeta, paginationSchema } from "../../utils/pagination.js";
import { toObjectId } from "../../utils/object-id.js";
import { parse } from "../../utils/validate.js";
import { refreshProductRating } from "../reviews/reviews.service.js";

export const adminSalesRouter = Router();

/* ---------- Orders (read-only: payment status only changes after Stripe verification) ---------- */

const orderListSchema = paginationSchema.extend({
  search: z.string().trim().max(80).optional(),
  status: z.enum(["unpaid", "paid", "failed", "cancelled"]).optional(),
});

adminSalesRouter.get("/orders", async (request, response) => {
  const query = parse(orderListSchema, request.query);
  const filter: Filter<OrderDoc> = {};
  if (query.status) filter.paymentStatus = query.status;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ orderNumber: pattern }, { buyerEmail: pattern }];
    if (/^[a-f\d]{24}$/i.test(query.search)) filter.$or.push({ _id: toObjectId(query.search) });
  }
  const orders = collection<OrderDoc>("orders");
  const [data, total] = await Promise.all([
    orders.find(filter).sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).toArray(),
    orders.countDocuments(filter),
  ]);
  response.json({ data, meta: pageMeta(total, query) });
});

adminSalesRouter.get("/orders/:id", async (request, response) => {
  const order = await collection<OrderDoc>("orders").findOne({ _id: toObjectId(request.params.id, "order id") });
  if (!order) throw ApiError.notFound("Order not found.");
  const payment = await collection<PaymentDoc>("payments").findOne({ orderId: order._id });
  response.json({ data: { ...order, payment } });
});

/* ---------- Payments ---------- */

const paymentListSchema = paginationSchema.extend({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["succeeded", "failed"]).optional(),
});

adminSalesRouter.get("/payments", async (request, response) => {
  const query = parse(paymentListSchema, request.query);
  const filter: Filter<PaymentDoc> = {};
  if (query.status) filter.status = query.status;
  if (query.search) filter.transactionId = new RegExp(escapeRegex(query.search), "i");
  const payments = collection<PaymentDoc>("payments");
  const [data, total, summary] = await Promise.all([
    payments.find(filter).sort({ validatedAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).toArray(),
    payments.countDocuments(filter),
    payments
      .aggregate([{ $group: { _id: "$status", count: { $sum: 1 }, amount: { $sum: "$amount" } } }])
      .toArray(),
  ]);
  response.json({ data, meta: pageMeta(total, query), summary });
});

/* ---------- Review moderation ---------- */

const reviewListSchema = paginationSchema.extend({
  status: z.enum(["visible", "removed"]).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  search: z.string().trim().max(80).optional(),
});

adminSalesRouter.get("/reviews", async (request, response) => {
  const query = parse(reviewListSchema, request.query);
  const filter: Filter<ReviewDoc> = {};
  if (query.status) filter.status = query.status;
  if (query.rating) filter.rating = query.rating;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ productName: pattern }, { buyerName: pattern }, { comment: pattern }];
  }
  const reviews = collection<ReviewDoc>("reviews");
  const [data, total] = await Promise.all([
    reviews.find(filter).sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).toArray(),
    reviews.countDocuments(filter),
  ]);
  response.json({ data, meta: pageMeta(total, query) });
});

adminSalesRouter.patch("/reviews/:id/remove", async (request, response) => {
  const { reason } = parse(
    z.object({ reason: z.string().trim().min(10, "Explain why the review is removed (10+ characters).").max(300) }),
    request.body,
  );
  const review = await collection<ReviewDoc>("reviews").findOneAndUpdate(
    { _id: toObjectId(request.params.id, "review id"), status: "visible" },
    { $set: { status: "removed", moderationReason: reason, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!review) throw ApiError.notFound("Review not found or already removed.");
  await refreshProductRating(review.productId);
  response.json({ data: review, message: "Review removed." });
});
