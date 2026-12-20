import { Router } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { deleteStoredFile } from "../../lib/storage.js";
import type { ProductDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { escapeRegex, pageMeta, paginationSchema } from "../../utils/pagination.js";
import { toObjectId } from "../../utils/object-id.js";
import { parse } from "../../utils/validate.js";

export const adminProductsRouter = Router();
const products = () => collection<ProductDoc>("products");

const listSchema = paginationSchema.extend({
  status: z.enum(["pending", "approved", "rejected", "archived"]).optional(),
  search: z.string().trim().max(80).optional(),
});

adminProductsRouter.get("/products", async (request, response) => {
  const query = parse(listSchema, request.query);
  const filter: Filter<ProductDoc> = {};
  if (query.status) filter.status = query.status;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ name: pattern }, { sellerName: pattern }];
  }
  const [data, total, counts] = await Promise.all([
    products()
      .find(filter, { projection: { fileKey: 0, description: 0 } })
      .sort({ status: 1, createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    products().countDocuments(filter),
    products().aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
  ]);
  response.json({
    data,
    meta: pageMeta(total, query),
    counts: Object.fromEntries(counts.map((row) => [row._id, row.count])),
  });
});

const statusSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("approved") }),
  z.object({ status: z.literal("archived") }),
  z.object({
    status: z.literal("rejected"),
    reason: z.string().trim().min(10, "A rejection reason of at least 10 characters is required.").max(400),
  }),
]);

adminProductsRouter.patch("/products/:id/status", async (request, response) => {
  const body = parse(statusSchema, request.body);
  const _id = toObjectId(request.params.id, "product id");
  const update =
    body.status === "rejected"
      ? { $set: { status: body.status, rejectionReason: body.reason, updatedAt: new Date() } }
      : { $set: { status: body.status, updatedAt: new Date() }, $unset: { rejectionReason: "" as const } };
  const result = await products().findOneAndUpdate({ _id }, update, {
    returnDocument: "after",
    projection: { fileKey: 0 },
  });
  if (!result) throw ApiError.notFound("Product not found.");
  const verbs = { approved: "approved", archived: "archived", rejected: "rejected" } as const;
  response.json({ data: result, message: `“${result.name}” ${verbs[body.status]}.` });
});

adminProductsRouter.delete("/products/:id", async (request, response) => {
  const _id = toObjectId(request.params.id, "product id");
  const product = await products().findOne({ _id });
  if (!product) throw ApiError.notFound("Product not found.");
  if (product.totalSales > 0) {
    throw ApiError.conflict("This product has paying customers. Archive it instead so they keep their downloads.");
  }
  await products().deleteOne({ _id });
  await Promise.all([collection("reviews").deleteMany({ productId: _id }), deleteStoredFile(product.fileKey)]);
  response.json({ message: "Product deleted." });
});
