import { ObjectId } from "mongodb";
import { collection } from "../../config/collections.js";
import { primaryClientOrigin } from "../../config/env.js";
import { requireStripe, toCents } from "../../lib/stripe.js";
import type { AuthUser } from "../../middleware/auth.js";
import type { OrderDoc, OrderItem, ProductDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";

const money = (value: number) => Math.round(value * 100) / 100;

function orderNumber() {
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PM-${date}-${random}`;
}

/** Products a user already owns through a paid order. */
export async function ownedProductIds(buyerId: ObjectId, productIds: ObjectId[]) {
  const owned = await collection<OrderDoc>("orders")
    .aggregate<{ _id: ObjectId }>([
      { $match: { buyerId, paymentStatus: "paid", "items.productId": { $in: productIds } } },
      { $unwind: "$items" },
      { $match: { "items.productId": { $in: productIds } } },
      { $group: { _id: "$items.productId" } },
    ])
    .toArray();
  return new Set(owned.map((row) => row._id.toHexString()));
}

/** Prices are always recalculated on the server; totals sent by the browser are ignored. */
export async function priceCart(buyer: AuthUser, productIds: ObjectId[]) {
  const products = await collection<ProductDoc>("products")
    .find({ _id: { $in: productIds }, status: "approved" })
    .toArray();
  if (products.length !== productIds.length) {
    throw ApiError.badRequest("Some items in your cart are no longer available. Please review your cart.");
  }
  const own = products.find((product) => product.sellerId.equals(buyer._id));
  if (own) throw ApiError.badRequest(`You can't buy your own product “${own.name}”.`);

  const owned = await ownedProductIds(buyer._id, productIds);
  const already = products.find((product) => owned.has(product._id.toHexString()));
  if (already) throw ApiError.conflict(`You already own “${already.name}”. Find it in your downloads.`);

  const items: OrderItem[] = products.map((product) => ({
    productId: product._id,
    sellerId: product.sellerId,
    sellerName: product.sellerName,
    name: product.name,
    thumbnail: product.thumbnail,
    price: product.price,
    finalPrice: product.effectivePrice,
    quantity: 1,
    downloadCount: 0,
  }));
  const subtotal = money(items.reduce((sum, item) => sum + item.price, 0));
  const total = money(items.reduce((sum, item) => sum + item.finalPrice, 0));
  return { items, subtotal, discount: money(subtotal - total), total };
}

export async function createCheckout(buyer: AuthUser, productIds: ObjectId[]) {
  const stripe = requireStripe();
  const priced = await priceCart(buyer, productIds);
  const now = new Date();
  const order: Omit<OrderDoc, "_id"> = {
    orderNumber: orderNumber(),
    buyerId: buyer._id,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    ...priced,
    currency: "usd",
    paymentStatus: "unpaid",
    orderStatus: "pending",
    createdAt: now,
    updatedAt: now,
  };
  const orders = collection<OrderDoc>("orders");
  const { insertedId } = await orders.insertOne(order as OrderDoc);

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: buyer.email,
    client_reference_id: insertedId.toHexString(),
    metadata: { orderId: insertedId.toHexString(), orderNumber: order.orderNumber },
    payment_intent_data: { metadata: { orderId: insertedId.toHexString() } },
    line_items: priced.items.map((item) => ({
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: toCents(item.finalPrice),
        product_data: {
          name: item.name,
          description: `Digital download by ${item.sellerName}`,
          images: item.thumbnail.startsWith("https://") ? [item.thumbnail] : [],
        },
      },
    })),
    success_url: `${primaryClientOrigin}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${primaryClientOrigin}/payment/cancelled?order=${insertedId.toHexString()}`,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 30,
    // Show the marketplace name and colours on the hosted Stripe page.
    branding_settings: { display_name: "PixelMart", button_color: "#5b3df5" },
  });
  await orders.updateOne({ _id: insertedId }, { $set: { stripeSessionId: session.id } });
  return { url: session.url, orderId: insertedId };
}
