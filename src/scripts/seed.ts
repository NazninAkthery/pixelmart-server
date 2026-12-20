/**
 * Seeds a fresh PixelMart database with categories, demo accounts, products (with real
 * cover images and private downloadable files), paid order history, payments and reviews.
 *
 *   npm run seed            # refuses to run if the database already has products
 *   npm run seed -- --reset # clears the PixelMart collections first
 */
import { v2 as cloudinary } from "cloudinary";
import { ObjectId } from "mongodb";
import { COLLECTIONS, collection } from "../config/collections.js";
import { closeDb, connectDb, getDb } from "../config/db.js";
import { env } from "../config/env.js";
import { auth } from "../lib/auth.js";
import { uploadBuffer } from "../lib/storage.js";
import type { CategoryDoc, OrderDoc, OrderItem, PaymentDoc, ProductDoc, ReviewDoc, UserDoc } from "../types/models.js";
import { slugify } from "../utils/slugify.js";
import { coverSvg, type CoverKind } from "./seed/covers.js";
import { applicant, buyers, categories, products, reviewComments, sellers, type SeedPerson } from "./seed/data.js";
import { buildZip } from "./seed/zip.js";

const ADMIN = {
  name: "Naznin Akthery",
  email: process.env.SEED_ADMIN_EMAIL ?? "admin@pixelmart.dev",
  password: process.env.SEED_ADMIN_PASSWORD ?? "Admin@2026",
};
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "Demo@2026";

// Deterministic randomness so every seed run produces the same history.
let state = 20261220;
const random = () => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
};
const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
const DAY = 24 * 60 * 60 * 1000;
const monthsAgo = (months: number, dayOffset = 0) => new Date(Date.now() - months * 30 * DAY - dayOffset * DAY);

async function pool<T, R>(items: T[], size: number, worker: (item: T, index: number) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await worker(items[index]!, index);
      }
    }),
  );
  return results;
}

async function uploadCover(svg: string, publicId: string) {
  const result = await cloudinary.uploader.upload(`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, {
    folder: "pixelmart/covers",
    public_id: publicId,
    overwrite: true,
    resource_type: "image",
  });
  return cloudinary.url(result.public_id, {
    secure: true,
    format: "png",
    version: result.version,
    transformation: [{ width: 1200, crop: "limit", quality: "auto" }],
  });
}

async function createAccount(person: Pick<SeedPerson, "name" | "email" | "image">, password: string) {
  await auth.api.signUpEmail({ body: { name: person.name, email: person.email, password, image: person.image } });
  const user = await collection<UserDoc>("users").findOne({ email: person.email });
  if (!user) throw new Error(`Could not create ${person.email}`);
  return user._id;
}

async function reset() {
  const db = getDb();
  const names = [...Object.values(COLLECTIONS), "session", "account", "verification", "jwks"];
  for (const name of names) await db.collection(name).deleteMany({});
  console.log("Cleared existing PixelMart data.");
}

async function main() {
  await connectDb();
  if (!env.CLOUDINARY_CLOUD_NAME) throw new Error("Cloudinary must be configured to upload covers and product files.");

  const existing = await collection("products").countDocuments();
  if (existing && !process.argv.includes("--reset")) {
    throw new Error(`Database already has ${existing} products. Re-run with --reset to start over.`);
  }
  if (process.argv.includes("--reset")) await reset();

  /* Categories */
  const categoryIds = new Map<CoverKind, CategoryDoc>();
  for (const category of categories) {
    const doc = { _id: new ObjectId(), ...category, isActive: true, createdAt: monthsAgo(12) };
    await collection<CategoryDoc>("categories").insertOne(doc);
    categoryIds.set(category.slug, doc);
  }
  console.log(`Created ${categories.length} categories.`);

  /* Accounts */
  const adminId = await createAccount({ name: ADMIN.name, email: ADMIN.email, image: "https://i.pravatar.cc/300?img=48" }, ADMIN.password);
  await collection<UserDoc>("users").updateOne(
    { _id: adminId },
    { $set: { role: "admin", bio: "PixelMart platform administrator.", phone: "+880 1700 000 000", createdAt: monthsAgo(12) } },
  );

  const sellerIds: ObjectId[] = [];
  for (const seller of sellers) {
    const id = await createAccount(seller, DEMO_PASSWORD);
    const joined = monthsAgo(seller.joinedMonthsAgo);
    await collection<UserDoc>("users").updateOne(
      { _id: id },
      {
        $set: {
          role: "seller",
          bio: seller.bio,
          phone: seller.phone,
          createdAt: joined,
          sellerApplication: {
            storeName: seller.storeName,
            storeDescription: seller.storeDescription,
            specialty: seller.specialty,
            portfolioUrl: seller.portfolioUrl,
            phone: seller.phone,
            country: seller.country,
            status: "approved",
            submittedAt: joined,
            reviewedAt: new Date(joined.getTime() + 2 * DAY),
          },
        },
      },
    );
    sellerIds.push(id);
  }

  const buyerIds: ObjectId[] = [];
  for (const buyer of buyers) {
    const id = await createAccount(buyer, DEMO_PASSWORD);
    await collection<UserDoc>("users").updateOne(
      { _id: id },
      { $set: { bio: buyer.bio, phone: buyer.phone, createdAt: monthsAgo(buyer.joinedMonthsAgo, random() * 20) } },
    );
    buyerIds.push(id);
  }
  await collection<UserDoc>("users").updateOne(
    { email: applicant.person.email },
    { $set: { sellerApplication: { ...applicant.application, status: "pending", submittedAt: new Date(Date.now() - 2 * DAY) } } },
  );
  await getDb().collection("session").deleteMany({});
  console.log(`Created 1 admin, ${sellers.length} sellers and ${buyers.length} buyers.`);

  /* Products: covers, previews and private files */
  const productDocs = await pool(products, 4, async (product, index) => {
    const slug = slugify(product.name);
    const category = categoryIds.get(product.category)!;
    const sellerIndex = product.seller;
    const [thumbnail, ...previewImages] = await Promise.all(
      [0, 1, 2].map((variant) => uploadCover(coverSvg(product.category, product.name, variant), `${slug}-${variant}`)),
    );
    const archive = buildZip([
      { name: `${slug}/README.md`, content: `# ${product.name}\n\n${product.description}\n\nSoftware: ${product.software.join(", ")}\nFormat: ${product.fileType}\n` },
      { name: `${slug}/LICENSE.txt`, content: `${product.name} — PixelMart standard licence.\nUse in unlimited personal and commercial projects. Redistribution of the source files is not permitted.\n` },
      ...[0, 1, 2].map((variant) => ({ name: `${slug}/previews/preview-${variant + 1}.svg`, content: coverSvg(product.category, product.name, variant) })),
    ]);
    const stored = await uploadBuffer(archive, `${slug}.zip`, sellerIds[sellerIndex]!.toHexString());
    const createdAt = monthsAgo(Math.max(0.3, 8 - index * 0.22 - random()), 0);
    const discountPrice = product.discountPrice ?? null;
    const doc: ProductDoc = {
      _id: new ObjectId(),
      name: product.name,
      slug,
      categoryId: category._id,
      categoryName: category.name,
      categorySlug: category.slug,
      sellerId: sellerIds[sellerIndex]!,
      sellerName: sellers[sellerIndex]!.name,
      shortDescription: product.shortDescription,
      description: product.description,
      thumbnail: thumbnail!,
      previewImages: previewImages as string[],
      fileKey: stored.fileKey,
      fileName: `${slug}.zip`,
      fileType: product.fileType,
      fileSize: stored.bytes,
      software: product.software,
      price: product.price,
      discountPrice,
      effectivePrice: discountPrice ?? product.price,
      tags: product.tags,
      status: product.status ?? "approved",
      ...(product.rejectionReason ? { rejectionReason: product.rejectionReason } : {}),
      totalSales: 0,
      avgRating: 0,
      reviewCount: 0,
      version: 1,
      createdAt,
      updatedAt: createdAt,
    };
    console.log(`  uploaded ${product.name}`);
    return { doc, popularity: product.popularity };
  });
  await collection<ProductDoc>("products").insertMany(productDocs.map((entry) => entry.doc));
  console.log(`Created ${productDocs.length} products.`);

  /* Orders, payments and reviews */
  const approved = productDocs.filter((entry) => entry.doc.status === "approved");
  const weighted = approved.flatMap((entry) => Array.from({ length: entry.popularity }, () => entry.doc));
  const owned = new Map<string, Set<string>>();
  const orders: OrderDoc[] = [];
  const payments: PaymentDoc[] = [];
  const reviews: ReviewDoc[] = [];
  const buyerDocs = await collection<UserDoc>("users").find({ _id: { $in: buyerIds } }).toArray();

  for (let month = 7; month >= 0; month--) {
    const ordersThisMonth = 6 + Math.round((7 - month) * 1.4 + random() * 4);
    for (let n = 0; n < ordersThisMonth; n++) {
      const buyer = pick(buyerDocs);
      const paidAt = monthsAgo(month, random() * 28);
      if (paidAt < buyer.createdAt || paidAt > new Date()) continue;
      const mine = owned.get(buyer._id.toHexString()) ?? new Set<string>();
      const basket = new Map<string, ProductDoc>();
      const size = random() < 0.25 ? 2 : 1;
      for (let attempt = 0; attempt < 8 && basket.size < size; attempt++) {
        const product = pick(weighted);
        if (product.createdAt > paidAt || mine.has(product._id.toHexString())) continue;
        basket.set(product._id.toHexString(), product);
      }
      if (!basket.size) continue;

      const items: OrderItem[] = [...basket.values()].map((product) => ({
        productId: product._id,
        sellerId: product.sellerId,
        sellerName: product.sellerName,
        name: product.name,
        thumbnail: product.thumbnail,
        price: product.price,
        finalPrice: product.effectivePrice,
        quantity: 1,
        downloadCount: random() < 0.7 ? 1 + Math.floor(random() * 3) : 0,
      }));
      for (const item of items) {
        if (item.downloadCount) item.lastDownloadedAt = new Date(Math.min(Date.now(), paidAt.getTime() + random() * 20 * DAY));
      }
      const subtotal = Math.round(items.reduce((sum, item) => sum + item.price, 0) * 100) / 100;
      const total = Math.round(items.reduce((sum, item) => sum + item.finalPrice, 0) * 100) / 100;
      const orderId = new ObjectId();
      const transactionId = `pi_demo_${orderId.toHexString().slice(-14)}`;
      const orderNumber = `PM-${paidAt.toISOString().slice(2, 10).replace(/-/g, "")}-${orderId.toHexString().slice(-4).toUpperCase()}`;
      orders.push({
        _id: orderId,
        orderNumber,
        buyerId: buyer._id,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        items,
        subtotal,
        discount: Math.round((subtotal - total) * 100) / 100,
        total,
        currency: "usd",
        paymentStatus: "paid",
        orderStatus: "completed",
        stripeSessionId: `cs_demo_${orderId.toHexString()}`,
        transactionId,
        createdAt: new Date(paidAt.getTime() - 3 * 60 * 1000),
        paidAt,
        updatedAt: paidAt,
      });
      payments.push({
        _id: new ObjectId(),
        transactionId,
        orderId,
        orderNumber,
        buyerId: buyer._id,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        gateway: "stripe",
        amount: total,
        currency: "usd",
        status: "succeeded",
        validatedAt: paidAt,
        validation: {
          sessionId: `cs_demo_${orderId.toHexString()}`,
          paymentIntentId: transactionId,
          gatewayStatus: "complete/paid",
          paymentMethod: "card",
          cardBrand: pick(["visa", "mastercard", "amex"]),
          cardLast4: pick(["4242", "4444", "0005"]),
          livemode: false,
        },
      });
      for (const item of items) {
        mine.add(item.productId.toHexString());
        if (random() < 0.6) {
          const rating = random() < 0.62 ? 5 : random() < 0.8 ? 4 : 3;
          const reviewedAt = new Date(Math.min(Date.now() - DAY, paidAt.getTime() + (2 + random() * 12) * DAY));
          reviews.push({
            _id: new ObjectId(),
            productId: item.productId,
            productName: item.name,
            sellerId: item.sellerId,
            buyerId: buyer._id,
            buyerName: buyer.name,
            buyerImage: buyer.image ?? "",
            orderId,
            rating,
            comment: pick(reviewComments[rating]!),
            status: "visible",
            createdAt: reviewedAt,
            updatedAt: reviewedAt,
          });
        }
      }
      owned.set(buyer._id.toHexString(), mine);
    }
  }

  // A few abandoned and failed checkouts so filters have something to show.
  for (const [index, paymentStatus] of (["cancelled", "failed", "cancelled"] as const).entries()) {
    const buyer = buyerDocs[index + 1]!;
    const product = approved[index * 3]!.doc;
    const createdAt = new Date(Date.now() - (index + 2) * DAY);
    orders.push({
      _id: new ObjectId(),
      orderNumber: `PM-${createdAt.toISOString().slice(2, 10).replace(/-/g, "")}-X${index}${paymentStatus[0]!.toUpperCase()}`,
      buyerId: buyer._id,
      buyerName: buyer.name,
      buyerEmail: buyer.email,
      items: [{ productId: product._id, sellerId: product.sellerId, sellerName: product.sellerName, name: product.name, thumbnail: product.thumbnail, price: product.price, finalPrice: product.effectivePrice, quantity: 1, downloadCount: 0 }],
      subtotal: product.price,
      discount: Math.round((product.price - product.effectivePrice) * 100) / 100,
      total: product.effectivePrice,
      currency: "usd",
      paymentStatus,
      orderStatus: "cancelled",
      createdAt,
      updatedAt: createdAt,
    });
  }

  await collection<OrderDoc>("orders").insertMany(orders);
  await collection<PaymentDoc>("payments").insertMany(payments);
  if (reviews.length) await collection<ReviewDoc>("reviews").insertMany(reviews);

  /* Denormalised counters, recomputed with aggregation */
  const sales = await collection<OrderDoc>("orders")
    .aggregate<{ _id: ObjectId; sold: number }>([
      { $match: { paymentStatus: "paid" } },
      { $unwind: "$items" },
      { $group: { _id: "$items.productId", sold: { $sum: "$items.quantity" } } },
    ])
    .toArray();
  const ratings = await collection<ReviewDoc>("reviews")
    .aggregate<{ _id: ObjectId; avg: number; count: number }>([
      { $match: { status: "visible" } },
      { $group: { _id: "$productId", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .toArray();
  const ops = [
    ...sales.map((row) => ({ updateOne: { filter: { _id: row._id }, update: { $set: { totalSales: row.sold } } } })),
    ...ratings.map((row) => ({
      updateOne: { filter: { _id: row._id }, update: { $set: { avgRating: Math.round(row.avg * 10) / 10, reviewCount: row.count } } },
    })),
  ];
  if (ops.length) await collection<ProductDoc>("products").bulkWrite(ops);

  console.log(`Created ${orders.length} orders, ${payments.length} payments and ${reviews.length} reviews.`);
  console.log("\nDemo accounts");
  console.log(`  Admin:  ${ADMIN.email} / ${ADMIN.password}`);
  console.log(`  Seller: ${sellers[0]!.email} / ${DEMO_PASSWORD}`);
  console.log(`  Buyer:  ${buyers[0]!.email} / ${DEMO_PASSWORD}`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
