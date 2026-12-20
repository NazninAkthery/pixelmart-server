import { Router } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { currentUser, verifyCustomer, verifyToken } from "../../middleware/auth.js";
import { cardProjection } from "../products/products.service.js";
import type { ProductDoc, UserDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { toObjectId } from "../../utils/object-id.js";
import { parse } from "../../utils/validate.js";

export const accountRouter = Router();
accountRouter.use(verifyToken);

const users = () => collection<UserDoc>("users");

const profileProjection = {
  name: 1,
  email: 1,
  image: 1,
  role: 1,
  status: 1,
  phone: 1,
  bio: 1,
  createdAt: 1,
  sellerApplication: 1,
} as const;

accountRouter.get("/me", async (request, response) => {
  const user = await users().findOne({ _id: currentUser(request)._id }, { projection: profileProjection });
  if (!user) throw ApiError.notFound("Account not found.");
  response.json({ data: user });
});

// Only these fields can be changed by the account owner. Role, status and email are never accepted.
const profileSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(60),
    image: z.string().trim().url("Enter a valid image URL.").or(z.literal("")),
    phone: z
      .string()
      .trim()
      .max(20)
      .regex(/^[+\d\s()-]*$/, "Phone number can only contain digits, spaces, +, ( ) and -."),
    bio: z.string().trim().max(400, "Bio can be at most 400 characters."),
  })
  .partial()
  .strict();

accountRouter.patch("/me", async (request, response) => {
  const result = profileSchema.safeParse(request.body);
  if (!result.success) {
    const issue = result.error.issues[0];
    const message =
      issue?.code === "unrecognized_keys" ? "Role, status and email cannot be changed here." : issue?.message;
    throw ApiError.badRequest(message ?? "Invalid profile details.");
  }
  const user = currentUser(request);
  const updated = await users().findOneAndUpdate(
    { _id: user._id },
    { $set: { ...result.data, updatedAt: new Date() } },
    { returnDocument: "after", projection: profileProjection },
  );
  // Keep the denormalized seller name on product cards in sync.
  if (result.data.name && user.role === "seller") {
    await collection<ProductDoc>("products").updateMany({ sellerId: user._id }, { $set: { sellerName: result.data.name } });
  }
  response.json({ data: updated, message: "Profile updated." });
});

/* ---------- Seller application ---------- */

const applicationSchema = z.object({
  storeName: z.string().trim().min(3, "Store name must be at least 3 characters.").max(50),
  storeDescription: z.string().trim().min(40, "Tell us a bit more about your store (40+ characters).").max(600),
  specialty: z.string().trim().min(2, "Choose what you create.").max(60),
  portfolioUrl: z.string().trim().url("Enter a valid portfolio or website URL."),
  phone: z.string().trim().min(6, "Enter a contact phone number.").max(20),
  country: z.string().trim().min(2, "Enter your country.").max(60),
  agree: z.literal(true, { message: "Please accept the seller terms." }),
});

accountRouter.get("/seller-application", async (request, response) => {
  const user = await users().findOne({ _id: currentUser(request)._id }, { projection: { sellerApplication: 1, role: 1 } });
  response.json({ data: user?.sellerApplication ?? null, role: user?.role });
});

accountRouter.post("/seller-application", async (request, response) => {
  const user = currentUser(request);
  if (user.role !== "buyer") throw ApiError.conflict("Only buyer accounts can apply to become a seller.");
  const { agree: _agree, ...input } = parse(applicationSchema, request.body);
  // Allowed when there is no application yet or the previous one was rejected.
  const result = await users().updateOne(
    {
      _id: user._id,
      role: "buyer",
      $or: [{ sellerApplication: { $exists: false } }, { "sellerApplication.status": "rejected" }],
    },
    {
      $set: {
        sellerApplication: { ...input, status: "pending", submittedAt: new Date() },
        updatedAt: new Date(),
      },
    },
  );
  if (!result.matchedCount) throw ApiError.conflict("You already have a pending or approved application.");
  response.status(201).json({ message: "Application submitted. We'll review it shortly." });
});

/* ---------- Wishlist ---------- */

accountRouter.get("/wishlist", verifyCustomer, async (request, response) => {
  const user = await users().findOne({ _id: currentUser(request)._id }, { projection: { wishlist: 1 } });
  const ids = user?.wishlist ?? [];
  const products = await collection<ProductDoc>("products")
    .find({ _id: { $in: ids }, status: "approved" }, { projection: cardProjection })
    .toArray();
  response.json({ data: products, ids });
});

accountRouter.post("/wishlist/:productId", verifyCustomer, async (request, response) => {
  const productId = toObjectId(request.params.productId, "product id");
  const exists = await collection("products").countDocuments({ _id: productId, status: "approved" });
  if (!exists) throw ApiError.notFound("Product not found.");
  // $addToSet keeps the wishlist free of duplicates.
  await users().updateOne({ _id: currentUser(request)._id }, { $addToSet: { wishlist: productId } });
  response.status(201).json({ message: "Saved to your wishlist." });
});

accountRouter.delete("/wishlist/:productId", verifyCustomer, async (request, response) => {
  const productId = new ObjectId(toObjectId(request.params.productId, "product id"));
  await users().updateOne({ _id: currentUser(request)._id }, { $pull: { wishlist: productId } });
  response.json({ message: "Removed from your wishlist." });
});
