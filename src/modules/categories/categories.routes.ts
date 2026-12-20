import { Router } from "express";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { verifyAdmin, verifyToken } from "../../middleware/auth.js";
import type { CategoryDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { toObjectId } from "../../utils/object-id.js";
import { parse } from "../../utils/validate.js";
import { slugify } from "../../utils/slugify.js";

export const categoriesRouter = Router();
const categories = () => collection<CategoryDoc>("categories");

// Active categories with their approved product counts (used by filters and the add-product form).
categoriesRouter.get("/", async (_request, response) => {
  const data = await categories()
    .aggregate([
      { $match: { isActive: true } },
      {
        $lookup: {
          from: "products",
          let: { categoryId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$categoryId", "$$categoryId"] }, status: "approved" } },
            { $count: "count" },
          ],
          as: "productStats",
        },
      },
      {
        $project: {
          name: 1,
          slug: 1,
          description: 1,
          icon: 1,
          productCount: { $ifNull: [{ $first: "$productStats.count" }, 0] },
        },
      },
      { $sort: { name: 1 } },
    ])
    .toArray();
  response.json({ data });
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).default(""),
  icon: z.string().trim().max(40).default("box"),
  isActive: z.boolean().default(true),
});

categoriesRouter.post("/", verifyToken, verifyAdmin, async (request, response) => {
  const body = parse(categorySchema, request.body);
  const doc = { ...body, slug: slugify(body.name), createdAt: new Date() };
  const result = await categories().insertOne(doc as CategoryDoc);
  response.status(201).json({ data: { _id: result.insertedId, ...doc } });
});

categoriesRouter.patch("/:id", verifyToken, verifyAdmin, async (request, response) => {
  const body = parse(categorySchema.partial(), request.body);
  const result = await categories().findOneAndUpdate(
    { _id: toObjectId(request.params.id) },
    { $set: body },
    { returnDocument: "after" },
  );
  if (!result) throw ApiError.notFound("Category not found.");
  response.json({ data: result });
});
