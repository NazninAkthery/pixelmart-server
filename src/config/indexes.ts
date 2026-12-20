import type { Db } from "mongodb";
import { COLLECTIONS } from "./collections.js";

// Indexes for the fields the API filters and sorts on most often.
export async function ensureIndexes(db: Db): Promise<void> {
  const products = db.collection(COLLECTIONS.products);
  const orders = db.collection(COLLECTIONS.orders);
  const payments = db.collection(COLLECTIONS.payments);
  const reviews = db.collection(COLLECTIONS.reviews);
  const users = db.collection(COLLECTIONS.users);
  const categories = db.collection(COLLECTIONS.categories);

  await Promise.all([
    products.createIndex({ status: 1, createdAt: -1 }),
    products.createIndex({ status: 1, totalSales: -1 }),
    products.createIndex({ status: 1, effectivePrice: 1 }),
    products.createIndex({ status: 1, categoryId: 1 }),
    products.createIndex({ status: 1, avgRating: -1 }),
    products.createIndex({ sellerId: 1, createdAt: -1 }),
    products.createIndex({ slug: 1 }, { unique: true }),
    orders.createIndex({ buyerId: 1, createdAt: -1 }),
    orders.createIndex({ "items.sellerId": 1, paymentStatus: 1, paidAt: -1 }),
    orders.createIndex({ paymentStatus: 1, createdAt: -1 }),
    orders.createIndex({ stripeSessionId: 1 }, { unique: true, sparse: true }),
    payments.createIndex({ transactionId: 1 }, { unique: true }),
    payments.createIndex({ orderId: 1 }),
    payments.createIndex({ status: 1, validatedAt: -1 }),
    reviews.createIndex({ productId: 1, buyerId: 1 }, { unique: true }),
    reviews.createIndex({ productId: 1, status: 1, createdAt: -1 }),
    reviews.createIndex({ sellerId: 1, createdAt: -1 }),
    users.createIndex({ role: 1, createdAt: -1 }),
    users.createIndex({ "sellerApplication.status": 1 }),
    categories.createIndex({ slug: 1 }, { unique: true }),
  ]);
}
