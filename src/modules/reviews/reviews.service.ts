import type { ObjectId } from "mongodb";
import { collection } from "../../config/collections.js";
import type { AuthUser } from "../../middleware/auth.js";
import type { ProductDoc, ReviewDoc } from "../../types/models.js";

/** Recomputes a product's average rating and review count from visible reviews. */
export async function refreshProductRating(productId: ObjectId) {
  const stats = await collection<ReviewDoc>("reviews")
    .aggregate<{ avg: number; count: number }>([
      { $match: { productId, status: "visible" } },
      { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .next();
  await collection<ProductDoc>("products").updateOne(
    { _id: productId },
    {
      $set: {
        avgRating: stats ? Math.round(stats.avg * 10) / 10 : 0,
        reviewCount: stats?.count ?? 0,
      },
    },
  );
}

export type Eligibility =
  | { canReview: true; orderId: ObjectId; product: ProductDoc }
  | { canReview: false; reason: string; review?: ReviewDoc | null };

/** A user may review a product once, only after a successful purchase, and never their own product. */
export async function reviewEligibility(user: AuthUser, productId: ObjectId): Promise<Eligibility> {
  const product = await collection<ProductDoc>("products").findOne({ _id: productId });
  if (!product) return { canReview: false, reason: "Product not found." };
  if (product.sellerId.equals(user._id)) return { canReview: false, reason: "You can't review your own product." };
  if (user.role === "admin") return { canReview: false, reason: "Admin accounts can't post reviews." };

  const existing = await collection<ReviewDoc>("reviews").findOne({ productId, buyerId: user._id });
  if (existing) {
    return {
      canReview: false,
      reason: existing.status === "removed" ? "Your review was removed by a moderator." : "You've already reviewed this product.",
      review: existing,
    };
  }
  const order = await collection("orders").findOne(
    { buyerId: user._id, paymentStatus: "paid", "items.productId": productId },
    { projection: { _id: 1 } },
  );
  if (!order) return { canReview: false, reason: "Only verified buyers can review this product." };
  return { canReview: true, orderId: order._id, product };
}
