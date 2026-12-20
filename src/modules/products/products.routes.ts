import { Router } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { FILE_TYPES, PRODUCT_SORTS } from "../../config/constants.js";
import { optionalAuth } from "../../middleware/auth.js";
import type { ProductDoc, UserDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { paginationSchema } from "../../utils/pagination.js";
import { parse } from "../../utils/validate.js";
import {
  cardProjection,
  featuredCreators,
  listApproved,
  marketplaceStats,
  queryProducts,
} from "./products.service.js";

export const productsRouter = Router();

const optionalNumber = z.preprocess(
  (value) => (value === "" || value === undefined ? undefined : value),
  z.coerce.number().min(0).optional(),
);

const listSchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  minPrice: optionalNumber,
  maxPrice: optionalNumber,
  rating: z.preprocess(
    (value) => (value === "" || value === undefined ? undefined : value),
    z.coerce.number().min(0).max(5).optional(),
  ),
  fileType: z
    .string()
    .optional()
    .transform((value) =>
      value
        ?.split(",")
        .map((type) => type.trim().toUpperCase())
        .filter((type): type is (typeof FILE_TYPES)[number] =>
          (FILE_TYPES as readonly string[]).includes(type),
        ),
    ),
  sort: z.enum(PRODUCT_SORTS).catch("newest"),
});

// GET /api/products?search=&category=&minPrice=&maxPrice=&rating=&fileType=&sort=&page=&limit=
productsRouter.get("/", async (request, response) => {
  const query = parse(listSchema, request.query);
  if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) {
    throw ApiError.badRequest("Minimum price cannot be greater than maximum price.");
  }
  response.json(await queryProducts(query));
});

productsRouter.get("/featured", async (_request, response) => {
  // Six hand-picked style products: best rated with real reviews first.
  response.json({ data: await listApproved({ avgRating: -1, reviewCount: -1, createdAt: -1 }, 6) });
});

productsRouter.get("/trending", async (_request, response) => {
  response.json({ data: await listApproved({ totalSales: -1, avgRating: -1 }, 8) });
});

productsRouter.get("/recent", async (_request, response) => {
  response.json({ data: await listApproved({ createdAt: -1 }, 4) });
});

productsRouter.get("/meta/file-types", (_request, response) => {
  response.json({ data: FILE_TYPES });
});

productsRouter.get("/meta/stats", async (_request, response) => {
  response.json({ data: await marketplaceStats() });
});

productsRouter.get("/creators/featured", async (_request, response) => {
  response.json({ data: await featuredCreators(4) });
});

// Compare up to three approved products side by side.
productsRouter.get("/compare", async (request, response) => {
  const ids = String(request.query.ids ?? "")
    .split(",")
    .filter((id) => ObjectId.isValid(id))
    .slice(0, 3)
    .map((id) => new ObjectId(id));
  if (!ids.length) throw ApiError.badRequest("Choose at least one product to compare.");
  const data = await collection<ProductDoc>("products")
    .find(
      { _id: { $in: ids }, status: "approved" },
      { projection: { ...cardProjection, fileSize: 1, software: 1, tags: 1, updatedAt: 1, previewImages: 1 } },
    )
    .toArray();
  response.json({ data });
});

// Public seller profile with approved listings.
productsRouter.get("/sellers/:sellerId", async (request, response) => {
  if (!ObjectId.isValid(request.params.sellerId)) throw ApiError.notFound("Creator not found.");
  const sellerId = new ObjectId(request.params.sellerId);
  const seller = await collection<UserDoc>("users").findOne(
    { _id: sellerId, role: "seller" },
    { projection: { name: 1, image: 1, bio: 1, createdAt: 1, sellerApplication: 1 } },
  );
  if (!seller) throw ApiError.notFound("Creator not found.");
  const products = await collection<ProductDoc>("products")
    .find({ sellerId, status: "approved" }, { projection: cardProjection })
    .sort({ totalSales: -1 })
    .toArray();
  const totalSales = products.reduce((sum, product) => sum + product.totalSales, 0);
  const rated = products.filter((product) => product.reviewCount > 0);
  const avgRating = rated.length
    ? Math.round((rated.reduce((sum, product) => sum + product.avgRating, 0) / rated.length) * 10) / 10
    : 0;
  response.json({
    data: {
      _id: seller._id,
      name: seller.name,
      image: seller.image,
      bio: seller.bio,
      joinedAt: seller.createdAt,
      storeName: seller.sellerApplication?.storeName ?? seller.name,
      storeDescription: seller.sellerApplication?.storeDescription ?? "",
      specialty: seller.sellerApplication?.specialty ?? "",
      portfolioUrl: seller.sellerApplication?.portfolioUrl ?? "",
      verified: seller.sellerApplication?.status === "approved",
      stats: { products: products.length, totalSales, avgRating },
      products,
    },
  });
});

// Product details by id or slug. Non-approved products are visible only to their seller and admins.
productsRouter.get("/:idOrSlug", optionalAuth, async (request, response) => {
  const idOrSlug = String(request.params.idOrSlug);
  const filter = ObjectId.isValid(idOrSlug) ? { _id: new ObjectId(idOrSlug) } : { slug: idOrSlug };
  const product = await collection<ProductDoc>("products").findOne(filter, {
    projection: { fileKey: 0, fileName: 0 },
  });
  if (!product) throw ApiError.notFound("Product not found.");

  const user = request.user;
  const isOwner = user && product.sellerId.equals(user._id);
  const isAdmin = user?.role === "admin";
  if (product.status !== "approved" && !isOwner && !isAdmin) {
    throw ApiError.notFound("Product not found.");
  }

  const [seller, related, purchase] = await Promise.all([
    collection<UserDoc>("users").findOne(
      { _id: product.sellerId },
      { projection: { name: 1, image: 1, bio: 1, sellerApplication: 1 } },
    ),
    collection<ProductDoc>("products")
      .find(
        { status: "approved", categoryId: product.categoryId, _id: { $ne: product._id } },
        { projection: cardProjection },
      )
      .sort({ totalSales: -1 })
      .limit(4)
      .toArray(),
    user
      ? collection("orders").findOne(
          { buyerId: user._id, paymentStatus: "paid", "items.productId": product._id },
          { projection: { _id: 1 } },
        )
      : null,
  ]);

  const { rejectionReason: _hidden, ...rest } = product;
  response.json({
    data: {
      ...(isOwner || isAdmin ? product : rest),
      seller: seller && {
        _id: seller._id,
        name: seller.name,
        image: seller.image,
        bio: seller.bio,
        storeName: seller.sellerApplication?.storeName ?? seller.name,
        verified: seller.sellerApplication?.status === "approved",
      },
      related,
      viewer: {
        isOwner: Boolean(isOwner),
        hasPurchased: Boolean(purchase),
      },
    },
  });
});
