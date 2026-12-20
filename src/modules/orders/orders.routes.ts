import { Router } from "express";
import { ObjectId, type Filter } from "mongodb";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { requireStripe } from "../../lib/stripe.js";
import { signedDownloadUrl } from "../../lib/storage.js";
import { currentUser, verifyCustomer, verifyToken } from "../../middleware/auth.js";
import type { OrderDoc, PaymentDoc, ProductDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { pageMeta, paginationSchema } from "../../utils/pagination.js";
import { toObjectId } from "../../utils/object-id.js";
import { parse } from "../../utils/validate.js";
import { markOrder } from "../payments/payments.service.js";
import { createCheckout, priceCart } from "./orders.service.js";

export const ordersRouter = Router();
ordersRouter.use(verifyToken);

const cartSchema = z.object({
  productIds: z
    .array(z.string().refine((id) => ObjectId.isValid(id), "Invalid product in cart."))
    .min(1, "Your cart is empty.")
    .max(20, "You can check out up to 20 products at a time.")
    .transform((ids) => [...new Set(ids)].map((id) => new ObjectId(id))),
});

// Server-calculated order summary shown on the checkout page before paying.
ordersRouter.post("/quote", verifyCustomer, async (request, response) => {
  const { productIds } = parse(cartSchema, request.body);
  response.json({ data: await priceCart(currentUser(request), productIds) });
});

ordersRouter.post("/checkout", verifyCustomer, async (request, response) => {
  const { productIds } = parse(cartSchema, request.body);
  response.status(201).json({ data: await createCheckout(currentUser(request), productIds) });
});

const mineSchema = paginationSchema.extend({
  status: z.enum(["unpaid", "paid", "failed", "cancelled"]).optional(),
});

ordersRouter.get("/mine", async (request, response) => {
  const query = parse(mineSchema, request.query);
  const filter: Filter<OrderDoc> = { buyerId: currentUser(request)._id };
  if (query.status) filter.paymentStatus = query.status;
  const orders = collection<OrderDoc>("orders");
  const [data, total] = await Promise.all([
    orders
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    orders.countDocuments(filter),
  ]);
  response.json({ data, meta: pageMeta(total, query) });
});

// Everything the buyer can download, newest purchase first, flagged when the seller shipped an update.
ordersRouter.get("/library", async (request, response) => {
  const data = await collection<OrderDoc>("orders")
    .aggregate([
      { $match: { buyerId: currentUser(request)._id, paymentStatus: "paid" } },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "product",
          pipeline: [
            { $project: { name: 1, slug: 1, thumbnail: 1, fileType: 1, fileSize: 1, version: 1, changelog: 1, fileUpdatedAt: 1, categoryName: 1, sellerName: 1 } },
          ],
        },
      },
      { $unwind: "$product" },
      {
        $project: {
          _id: 0,
          orderId: "$_id",
          orderNumber: 1,
          paidAt: 1,
          product: 1,
          lastDownloadedAt: "$items.lastDownloadedAt",
          downloadCount: "$items.downloadCount",
          hasUpdate: {
            $and: [
              { $gt: ["$product.fileUpdatedAt", "$paidAt"] },
              { $or: [{ $not: ["$items.lastDownloadedAt"] }, { $gt: ["$product.fileUpdatedAt", "$items.lastDownloadedAt"] }] },
            ],
          },
        },
      },
      { $sort: { paidAt: -1 } },
    ])
    .toArray();
  response.json({ data });
});

ordersRouter.get("/downloads/:productId", async (request, response) => {
  const user = currentUser(request);
  const productId = toObjectId(request.params.productId, "product id");
  const product = await collection<ProductDoc>("products").findOne(
    { _id: productId },
    { projection: { fileKey: 1, fileName: 1, sellerId: 1, name: 1 } },
  );
  if (!product) throw ApiError.notFound("Product not found.");

  const isSeller = product.sellerId.equals(user._id);
  if (!isSeller && user.role !== "admin") {
    const order = await collection<OrderDoc>("orders").findOneAndUpdate(
      { buyerId: user._id, paymentStatus: "paid", "items.productId": productId },
      { $set: { "items.$.lastDownloadedAt": new Date() }, $inc: { "items.$.downloadCount": 1 } },
      { sort: { paidAt: -1 } },
    );
    if (!order) throw ApiError.forbidden("Purchase this product to download it.");
  }
  response.json({ data: { url: signedDownloadUrl(product.fileKey), fileName: product.fileName, expiresIn: 300 } });
});

ordersRouter.get("/:id", async (request, response) => {
  const user = currentUser(request);
  const order = await collection<OrderDoc>("orders").findOne({ _id: toObjectId(request.params.id, "order id") });
  if (!order) throw ApiError.notFound("Order not found.");
  if (!order.buyerId.equals(user._id) && user.role !== "admin") throw ApiError.forbidden("This order belongs to another account.");
  const payment = await collection<PaymentDoc>("payments").findOne(
    { orderId: order._id },
    { projection: { transactionId: 1, gateway: 1, amount: 1, currency: 1, status: 1, validatedAt: 1, "validation.paymentMethod": 1, "validation.cardBrand": 1, "validation.cardLast4": 1 } },
  );
  response.json({ data: { ...order, payment } });
});

// Used by the cancelled page: closes the unpaid order and expires the Stripe session.
ordersRouter.post("/:id/cancel", async (request, response) => {
  const user = currentUser(request);
  const order = await collection<OrderDoc>("orders").findOne({ _id: toObjectId(request.params.id, "order id") });
  if (!order) throw ApiError.notFound("Order not found.");
  if (!order.buyerId.equals(user._id)) throw ApiError.forbidden("This order belongs to another account.");
  if (order.paymentStatus !== "unpaid") {
    response.json({ data: { paymentStatus: order.paymentStatus } });
    return;
  }
  if (order.stripeSessionId) {
    await requireStripe().checkout.sessions.expire(order.stripeSessionId).catch(() => undefined);
  }
  await markOrder(order._id, "cancelled");
  response.json({ data: { paymentStatus: "cancelled" }, message: "Order cancelled." });
});
