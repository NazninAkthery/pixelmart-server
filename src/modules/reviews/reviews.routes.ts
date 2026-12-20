import { Router } from "express";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { currentUser, verifyCustomer, verifyToken } from "../../middleware/auth.js";
import type { ReviewDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { pageMeta, paginationSchema } from "../../utils/pagination.js";
import { toObjectId } from "../../utils/object-id.js";
import { parse } from "../../utils/validate.js";
import { refreshProductRating, reviewEligibility } from "./reviews.service.js";

export const reviewsRouter = Router();
const reviews = () => collection<ReviewDoc>("reviews");
const publicProjection = { moderationReason: 0, orderId: 0 } as const;

// Latest highly rated reviews for the home page.
reviewsRouter.get("/highlights", async (_request, response) => {
  const data = await reviews()
    .find({ status: "visible", rating: { $gte: 4 }, comment: { $exists: true } }, { projection: publicProjection })
    .sort({ createdAt: -1 })
    .limit(8)
    .toArray();
  response.json({ data });
});

reviewsRouter.get("/product/:productId", async (request, response) => {
  const productId = toObjectId(request.params.productId, "product id");
  const query = parse(paginationSchema.extend({ limit: paginationSchema.shape.limit.default(6) }), request.query);
  const filter = { productId, status: "visible" as const };
  const [data, total, distribution] = await Promise.all([
    reviews()
      .find(filter, { projection: publicProjection })
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    reviews().countDocuments(filter),
    reviews()
      .aggregate<{ _id: number; count: number }>([{ $match: filter }, { $group: { _id: "$rating", count: { $sum: 1 } } }])
      .toArray(),
  ]);
  const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: distribution.find((row) => row._id === stars)?.count ?? 0,
  }));
  response.json({ data, meta: pageMeta(total, query), breakdown });
});

reviewsRouter.use(verifyToken);

reviewsRouter.get("/eligibility/:productId", async (request, response) => {
  const result = await reviewEligibility(currentUser(request), toObjectId(request.params.productId, "product id"));
  response.json({
    data: result.canReview ? { canReview: true } : { canReview: false, reason: result.reason, review: result.review ?? null },
  });
});

// The signed-in user's reviews plus purchased products still waiting for one.
reviewsRouter.get("/mine", async (request, response) => {
  const user = currentUser(request);
  const [data, pending] = await Promise.all([
    reviews().find({ buyerId: user._id }).sort({ createdAt: -1 }).toArray(),
    collection("orders")
      .aggregate([
        { $match: { buyerId: user._id, paymentStatus: "paid" } },
        { $unwind: "$items" },
        { $group: { _id: "$items.productId", name: { $first: "$items.name" }, thumbnail: { $first: "$items.thumbnail" } } },
        {
          $lookup: {
            from: "reviews",
            let: { productId: "$_id" },
            pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$productId", "$$productId"] }, { $eq: ["$buyerId", user._id] }] } } }],
            as: "existing",
          },
        },
        { $match: { existing: { $size: 0 } } },
        { $project: { existing: 0 } },
      ])
      .toArray(),
  ]);
  response.json({ data, pending });
});

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a rating from 1 to 5.").max(5),
  comment: z.string().trim().min(10, "Write at least 10 characters.").max(1000),
});

reviewsRouter.post("/", verifyCustomer, async (request, response) => {
  const body = parse(reviewSchema.extend({ productId: z.string() }), request.body);
  const user = currentUser(request);
  const productId = toObjectId(body.productId, "product id");
  const eligibility = await reviewEligibility(user, productId);
  if (!eligibility.canReview) throw ApiError.forbidden(eligibility.reason);

  const now = new Date();
  const doc: Omit<ReviewDoc, "_id"> = {
    productId,
    productName: eligibility.product.name,
    sellerId: eligibility.product.sellerId,
    buyerId: user._id,
    buyerName: user.name,
    buyerImage: user.image,
    orderId: eligibility.orderId,
    rating: body.rating,
    comment: body.comment,
    status: "visible",
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await reviews().insertOne(doc as ReviewDoc);
  await refreshProductRating(productId);
  response.status(201).json({ data: { _id: insertedId, ...doc }, message: "Thanks for your review!" });
});

async function ownReview(request: Parameters<typeof currentUser>[0]) {
  const review = await reviews().findOne({ _id: toObjectId(request.params.id, "review id") });
  if (!review) throw ApiError.notFound("Review not found.");
  if (!review.buyerId.equals(currentUser(request)._id)) throw ApiError.forbidden("You can only change your own reviews.");
  if (review.status === "removed") throw ApiError.forbidden("This review was removed by a moderator.");
  return review;
}

reviewsRouter.patch("/:id", async (request, response) => {
  const review = await ownReview(request);
  const body = parse(reviewSchema.partial(), request.body);
  const updated = await reviews().findOneAndUpdate(
    { _id: review._id },
    { $set: { ...body, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  await refreshProductRating(review.productId);
  response.json({ data: updated, message: "Review updated." });
});

reviewsRouter.delete("/:id", async (request, response) => {
  const review = await ownReview(request);
  await reviews().deleteOne({ _id: review._id });
  await refreshProductRating(review.productId);
  response.json({ message: "Review deleted." });
});
