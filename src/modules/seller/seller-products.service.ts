import { ObjectId, type UpdateFilter } from "mongodb";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { FILE_TYPES, MAX_PRODUCT_FILE_SIZE } from "../../config/constants.js";
import { deleteStoredFile, inspectStoredFile } from "../../lib/storage.js";
import type { AuthUser } from "../../middleware/auth.js";
import type { CategoryDoc, ProductDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { slugify, uniqueSuffix } from "../../utils/slugify.js";

const url = z.string().trim().url("Enter a valid image URL.");

export const productFieldsSchema = z
  .object({
    name: z.string().trim().min(4, "Product name must be at least 4 characters.").max(90),
    categoryId: z.string().refine((value) => ObjectId.isValid(value), "Choose a category."),
    shortDescription: z.string().trim().min(20, "Short description needs at least 20 characters.").max(180),
    description: z.string().trim().min(80, "Full description needs at least 80 characters.").max(5000),
    thumbnail: url,
    previewImages: z.array(url).min(1, "Add at least one preview image.").max(6),
    fileKey: z.string().trim().min(1, "Upload the product file."),
    fileName: z.string().trim().min(1).max(160),
    fileType: z.enum(FILE_TYPES, { message: "Choose a supported file type." }),
    fileSize: z.coerce.number().int().positive().max(MAX_PRODUCT_FILE_SIZE, "File is larger than 10 MB."),
    price: z.coerce.number().min(1, "Price must be at least $1.").max(999),
    discountPrice: z
      .preprocess((value) => (value === "" || value === null ? undefined : value), z.coerce.number().min(0).optional())
      .optional(),
    tags: z
      .array(z.string().trim().toLowerCase().min(2).max(24))
      .min(1, "Add at least one tag.")
      .max(10)
      .transform((tags) => [...new Set(tags)]),
    software: z.array(z.string().trim().min(1).max(30)).max(6).default([]),
    changelog: z.string().trim().max(300).optional(),
  });

export const productInputSchema = productFieldsSchema.refine((data) => data.discountPrice === undefined || data.discountPrice < data.price, {
    path: ["discountPrice"],
    message: "Discount price must be lower than the regular price.",
  });

export type ProductInput = z.infer<typeof productFieldsSchema>;

/** Fields that change what buyers get; editing any of them sends the product back for review. */
const REVIEWED_FIELDS = [
  "name",
  "categoryId",
  "shortDescription",
  "description",
  "thumbnail",
  "previewImages",
  "fileKey",
  "price",
  "discountPrice",
] as const;

async function activeCategory(categoryId: string) {
  const category = await collection<CategoryDoc>("categories").findOne({
    _id: new ObjectId(categoryId),
    isActive: true,
  });
  if (!category) throw ApiError.badRequest("Choose an active category.");
  return category;
}

export async function createProduct(seller: AuthUser, input: ProductInput) {
  const [category, stored] = await Promise.all([
    activeCategory(input.categoryId),
    inspectStoredFile(input.fileKey, seller.id),
  ]);
  if (stored.bytes > MAX_PRODUCT_FILE_SIZE) throw ApiError.badRequest("File is larger than 10 MB.");

  const now = new Date();
  const discountPrice = input.discountPrice ?? null;
  const doc: Omit<ProductDoc, "_id"> = {
    name: input.name,
    slug: `${slugify(input.name)}-${uniqueSuffix()}`,
    categoryId: category._id,
    categoryName: category.name,
    categorySlug: category.slug,
    sellerId: seller._id,
    sellerName: seller.name,
    shortDescription: input.shortDescription,
    description: input.description,
    thumbnail: input.thumbnail,
    previewImages: input.previewImages,
    fileKey: input.fileKey,
    fileName: input.fileName,
    fileType: input.fileType,
    fileSize: stored.bytes,
    software: input.software,
    price: input.price,
    discountPrice,
    effectivePrice: discountPrice ?? input.price,
    tags: input.tags,
    status: "pending",
    totalSales: 0,
    avgRating: 0,
    reviewCount: 0,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  const result = await collection<ProductDoc>("products").insertOne(doc as ProductDoc);
  return { _id: result.insertedId, ...doc };
}

export async function findOwnProduct(seller: AuthUser, productId: ObjectId) {
  const product = await collection<ProductDoc>("products").findOne({ _id: productId });
  if (!product) throw ApiError.notFound("Product not found.");
  if (!product.sellerId.equals(seller._id)) throw ApiError.forbidden("You can only manage your own products.");
  return product;
}

export async function updateProduct(seller: AuthUser, productId: ObjectId, input: Partial<ProductInput>) {
  const product = await findOwnProduct(seller, productId);
  const set: Partial<ProductDoc> = { updatedAt: new Date() };

  if (input.categoryId && input.categoryId !== product.categoryId.toHexString()) {
    const category = await activeCategory(input.categoryId);
    Object.assign(set, { categoryId: category._id, categoryName: category.name, categorySlug: category.slug });
  }
  for (const key of ["name", "shortDescription", "description", "thumbnail", "previewImages", "tags", "software", "fileType"] as const) {
    if (input[key] !== undefined) Object.assign(set, { [key]: input[key] });
  }
  if (input.price !== undefined || input.discountPrice !== undefined) {
    const price = input.price ?? product.price;
    const discountPrice = "discountPrice" in input ? (input.discountPrice ?? null) : product.discountPrice;
    if (discountPrice !== null && discountPrice >= price) {
      throw ApiError.badRequest("Discount price must be lower than the regular price.");
    }
    Object.assign(set, { price, discountPrice, effectivePrice: discountPrice ?? price });
  }
  let replacedFile: string | undefined;
  if (input.fileKey && input.fileKey !== product.fileKey) {
    const stored = await inspectStoredFile(input.fileKey, seller.id);
    Object.assign(set, {
      fileKey: input.fileKey,
      fileName: input.fileName ?? product.fileName,
      fileSize: stored.bytes,
      version: product.version + 1,
      fileUpdatedAt: new Date(),
      changelog: input.changelog ?? "New version uploaded.",
    });
    replacedFile = product.fileKey;
  }

  const needsReview = REVIEWED_FIELDS.some((field) => {
    if (!(field in set)) return false;
    return JSON.stringify(set[field as keyof ProductDoc]) !== JSON.stringify(product[field as keyof ProductDoc]);
  });

  const update: UpdateFilter<ProductDoc> = { $set: set };
  if (needsReview || product.status === "rejected") {
    set.status = "pending";
    update.$unset = { rejectionReason: "" };
  }
  const updated = await collection<ProductDoc>("products").findOneAndUpdate({ _id: product._id }, update, {
    returnDocument: "after",
    projection: { fileKey: 0 },
  });
  // Buyers who already own the product keep access to the newest file only.
  if (replacedFile && product.totalSales === 0) await deleteStoredFile(replacedFile);
  return { product: updated, sentForReview: set.status === "pending" && product.status !== "pending" };
}

/** Products with sales are archived so past buyers keep their downloads; unsold ones are deleted. */
export async function removeProduct(seller: AuthUser, productId: ObjectId) {
  const product = await findOwnProduct(seller, productId);
  if (product.totalSales > 0) {
    await collection<ProductDoc>("products").updateOne(
      { _id: product._id },
      { $set: { status: "archived", updatedAt: new Date() } },
    );
    return { archived: true };
  }
  await collection<ProductDoc>("products").deleteOne({ _id: product._id });
  await deleteStoredFile(product.fileKey);
  return { archived: false };
}
