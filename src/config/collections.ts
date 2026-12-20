import type { Collection, Document } from "mongodb";
import { getDb } from "./db.js";

// The six collections that make up the PixelMart data model.
export const COLLECTIONS = {
  users: "user",
  categories: "categories",
  products: "products",
  orders: "orders",
  payments: "payments",
  reviews: "reviews",
} as const;

export function collection<T extends Document = Document>(
  name: keyof typeof COLLECTIONS,
): Collection<T> {
  return getDb().collection<T>(COLLECTIONS[name]);
}
