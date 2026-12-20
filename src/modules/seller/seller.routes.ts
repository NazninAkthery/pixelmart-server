import { Router } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { currentUser, verifySeller, verifyToken } from "../../middleware/auth.js";
import type { ProductDoc, ReviewDoc } from "../../types/models.js";
import { escapeRegex, pageMeta, paginationSchema } from "../../utils/pagination.js";
import { toObjectId } from "../../utils/object-id.js";
import { parse } from "../../utils/validate.js";
import {
  createProduct,
  findOwnProduct,
  productFieldsSchema,
  productInputSchema,
  removeProduct,
  updateProduct,
} from "./seller-products.service.js";
import { sellerEarnings, sellerOverview, sellerSales } from "./seller-stats.service.js";

export const sellerRouter = Router();
sellerRouter.use(verifyToken, verifySeller);

sellerRouter.get("/overview", async (request, response) => {
  response.json({ data: await sellerOverview(currentUser(request)._id) });
});

const productListSchema = paginationSchema.extend({
  status: z.enum(["pending", "approved", "rejected", "archived"]).optional(),
  search: z.string().trim().max(80).optional(),
});

sellerRouter.get("/products", async (request, response) => {
  const query = parse(productListSchema, request.query);
  const filter: Filter<ProductDoc> = { sellerId: currentUser(request)._id };
  if (query.status) filter.status = query.status;
  if (query.search) filter.name = new RegExp(escapeRegex(query.search), "i");
  const products = collection<ProductDoc>("products");
  const [data, total] = await Promise.all([
    products
      .find(filter, { projection: { fileKey: 0, description: 0 } })
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    products.countDocuments(filter),
  ]);
  response.json({ data, meta: pageMeta(total, query) });
});

sellerRouter.post("/products", async (request, response) => {
  const input = parse(productInputSchema, request.body);
  const product = await createProduct(currentUser(request), input);
  const { fileKey: _private, ...data } = product;
  response.status(201).json({ data, message: "Product submitted for review." });
});

sellerRouter.get("/products/:id", async (request, response) => {
  const product = await findOwnProduct(currentUser(request), toObjectId(request.params.id, "product id"));
  const { fileKey: _private, ...data } = product;
  response.json({ data });
});

sellerRouter.patch("/products/:id", async (request, response) => {
  const input = parse(productFieldsSchema.partial(), request.body);
  const result = await updateProduct(currentUser(request), toObjectId(request.params.id, "product id"), input);
  response.json({
    data: result.product,
    message: result.sentForReview ? "Changes saved and sent for re-approval." : "Changes saved.",
  });
});

sellerRouter.delete("/products/:id", async (request, response) => {
  const result = await removeProduct(currentUser(request), toObjectId(request.params.id, "product id"));
  response.json({
    data: result,
    message: result.archived
      ? "This product has sales, so it was archived. Existing buyers keep their downloads."
      : "Product deleted.",
  });
});

sellerRouter.get("/sales", async (request, response) => {
  const query = parse(paginationSchema.extend({ productId: z.string().optional() }), request.query);
  const productId = query.productId ? toObjectId(query.productId, "product id") : undefined;
  response.json(await sellerSales(currentUser(request)._id, query, productId));
});

sellerRouter.get("/earnings", async (request, response) => {
  response.json({ data: await sellerEarnings(currentUser(request)._id) });
});

const reviewListSchema = paginationSchema.extend({
  productId: z.string().optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

// Read-only: sellers can see but never edit or delete customer reviews.
sellerRouter.get("/reviews", async (request, response) => {
  const query = parse(reviewListSchema, request.query);
  const filter: Filter<ReviewDoc> = { sellerId: currentUser(request)._id, status: "visible" };
  if (query.productId) filter.productId = toObjectId(query.productId, "product id");
  if (query.rating) filter.rating = query.rating;
  const reviews = collection<ReviewDoc>("reviews");
  const [data, total, products] = await Promise.all([
    reviews
      .find(filter, { projection: { moderationReason: 0 } })
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    reviews.countDocuments(filter),
    collection<ProductDoc>("products")
      .find({ sellerId: currentUser(request)._id }, { projection: { name: 1 } })
      .sort({ name: 1 })
      .toArray(),
  ]);
  response.json({ data, meta: pageMeta(total, query), products });
});
