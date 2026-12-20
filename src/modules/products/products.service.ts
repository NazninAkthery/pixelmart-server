import type { Document, Filter, Sort } from "mongodb";
import { collection } from "../../config/collections.js";
import type { ProductSort } from "../../config/constants.js";
import type { ProductDoc } from "../../types/models.js";
import { escapeRegex, pageMeta, type Pagination } from "../../utils/pagination.js";

export const cardProjection = {
  name: 1,
  slug: 1,
  categoryName: 1,
  categorySlug: 1,
  sellerId: 1,
  sellerName: 1,
  shortDescription: 1,
  thumbnail: 1,
  fileType: 1,
  price: 1,
  discountPrice: 1,
  effectivePrice: 1,
  avgRating: 1,
  reviewCount: 1,
  totalSales: 1,
  createdAt: 1,
} as const;

export interface ProductQuery extends Pagination {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  fileType?: string[];
  sort: ProductSort;
}

const sorts: Record<ProductSort, Sort> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { effectivePrice: 1, _id: 1 },
  price_desc: { effectivePrice: -1, _id: -1 },
  best_selling: { totalSales: -1, createdAt: -1 },
  top_rated: { avgRating: -1, reviewCount: -1 },
};

export function buildProductFilter(query: Omit<ProductQuery, "page" | "limit" | "sort">) {
  const filter: Filter<ProductDoc> = { status: "approved" };

  if (query.search) {
    // Every word must match somewhere in the name, descriptions, tags, software or creator name.
    const words = query.search.trim().split(/\s+/).filter(Boolean).slice(0, 6);
    filter.$and = words.map((word) => {
      const pattern = new RegExp(escapeRegex(word), "i");
      return {
        $or: [
          { name: pattern },
          { shortDescription: pattern },
          { description: pattern },
          { tags: pattern },
          { software: pattern },
          { sellerName: pattern },
          { categoryName: pattern },
          { fileType: pattern },
        ],
      };
    });
  }
  if (query.category) filter.categorySlug = query.category;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.effectivePrice = {};
    if (query.minPrice !== undefined) filter.effectivePrice.$gte = query.minPrice;
    if (query.maxPrice !== undefined) filter.effectivePrice.$lte = query.maxPrice;
  }
  if (query.rating) filter.avgRating = { $gte: query.rating };
  if (query.fileType?.length) filter.fileType = { $in: query.fileType };
  return filter;
}

export async function queryProducts(query: ProductQuery) {
  const filter = buildProductFilter(query);
  const products = collection<ProductDoc>("products");
  const [data, total] = await Promise.all([
    products
      .find(filter, { projection: cardProjection })
      .sort(sorts[query.sort])
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    products.countDocuments(filter),
  ]);
  return { data, meta: pageMeta(total, query) };
}

export async function listApproved(sort: Sort, limit: number) {
  return collection<ProductDoc>("products")
    .find({ status: "approved" }, { projection: cardProjection })
    .sort(sort)
    .limit(limit)
    .toArray();
}

/** Sellers with the most approved products, plus their sales totals. */
export async function featuredCreators(limit: number) {
  const pipeline: Document[] = [
    { $match: { status: "approved" } },
    {
      $group: {
        _id: "$sellerId",
        productCount: { $sum: 1 },
        totalSales: { $sum: "$totalSales" },
        avgRating: { $avg: { $cond: [{ $gt: ["$reviewCount", 0] }, "$avgRating", null] } },
      },
    },
    { $sort: { productCount: -1, totalSales: -1 } },
    { $limit: limit },
    { $lookup: { from: "user", localField: "_id", foreignField: "_id", as: "seller" } },
    { $unwind: "$seller" },
    { $match: { "seller.status": { $ne: "blocked" } } },
    {
      $project: {
        _id: 1,
        productCount: 1,
        totalSales: 1,
        avgRating: { $round: [{ $ifNull: ["$avgRating", 0] }, 1] },
        name: "$seller.name",
        image: "$seller.image",
        bio: "$seller.bio",
        storeName: "$seller.sellerApplication.storeName",
        specialty: "$seller.sellerApplication.specialty",
        verified: { $eq: ["$seller.sellerApplication.status", "approved"] },
      },
    },
  ];
  return collection<ProductDoc>("products").aggregate(pipeline).toArray();
}

/** Platform totals shown in the hero section. */
export async function marketplaceStats() {
  const [products, creators, downloads] = await Promise.all([
    collection("products").countDocuments({ status: "approved" }),
    collection("users").countDocuments({ role: "seller", status: "active" }),
    collection("products")
      .aggregate<{ total: number }>([
        { $match: { status: "approved" } },
        { $group: { _id: null, total: { $sum: "$totalSales" } } },
      ])
      .next(),
  ]);
  return { products, creators, downloads: downloads?.total ?? 0 };
}
