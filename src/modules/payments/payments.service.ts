import { ObjectId } from "mongodb";
import type Stripe from "stripe";
import { collection } from "../../config/collections.js";
import { requireStripe } from "../../lib/stripe.js";
import type { OrderDoc, PaymentDoc, ProductDoc } from "../../types/models.js";

export type VerificationResult =
  | { state: "paid"; order: OrderDoc }
  | { state: "pending" | "failed" | "cancelled"; order: OrderDoc | null };

async function orderForSession(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId ?? session.client_reference_id;
  if (!orderId || !ObjectId.isValid(orderId)) return null;
  return collection<OrderDoc>("orders").findOne({ _id: new ObjectId(orderId), stripeSessionId: session.id });
}

/**
 * Confirms a Checkout Session directly with Stripe and, exactly once, marks the order as paid,
 * stores the payment record and increments product sales. Safe to call from both the webhook
 * and the success page, in any order.
 */
export async function verifyCheckoutSession(sessionId: string): Promise<VerificationResult> {
  const stripe = requireStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent.latest_charge"],
  });
  const order = await orderForSession(session);
  if (!order) return { state: "failed", order: null };

  if (session.payment_status !== "paid") {
    if (session.status === "expired") {
      await markOrder(order._id, "failed");
      return { state: "failed", order: { ...order, paymentStatus: "failed" } };
    }
    return { state: order.paymentStatus === "cancelled" ? "cancelled" : "pending", order };
  }

  // The amount Stripe collected must match what the server priced.
  const expectedCents = Math.round(order.total * 100);
  if (session.amount_total !== expectedCents || session.currency !== order.currency) {
    console.error(`Amount mismatch for order ${order.orderNumber}`);
    await markOrder(order._id, "failed");
    return { state: "failed", order };
  }

  const intent = session.payment_intent as Stripe.PaymentIntent | null;
  const charge = intent?.latest_charge as Stripe.Charge | null | undefined;
  const transactionId = intent?.id ?? session.id;
  const paidAt = new Date();

  const claimed = await collection<OrderDoc>("orders").findOneAndUpdate(
    { _id: order._id, paymentStatus: { $ne: "paid" } },
    {
      $set: {
        paymentStatus: "paid",
        orderStatus: "completed",
        transactionId,
        paidAt,
        updatedAt: paidAt,
      },
    },
    { returnDocument: "after" },
  );

  if (claimed) {
    const card = charge?.payment_method_details?.card;
    const payment: Omit<PaymentDoc, "_id"> = {
      transactionId,
      orderId: order._id,
      orderNumber: order.orderNumber,
      buyerId: order.buyerId,
      buyerName: order.buyerName,
      buyerEmail: order.buyerEmail,
      gateway: "stripe",
      amount: order.total,
      currency: order.currency,
      status: "succeeded",
      validatedAt: paidAt,
      validation: {
        sessionId: session.id,
        paymentIntentId: intent?.id ?? "",
        gatewayStatus: `${session.status}/${session.payment_status}`,
        paymentMethod: charge?.payment_method_details?.type ?? "card",
        cardBrand: card?.brand ?? undefined,
        cardLast4: card?.last4 ?? undefined,
        livemode: session.livemode,
      },
    };
    await collection<PaymentDoc>("payments").updateOne(
      { transactionId },
      { $setOnInsert: payment },
      { upsert: true },
    );
    await collection<ProductDoc>("products").bulkWrite(
      order.items.map((item) => ({
        updateOne: { filter: { _id: item.productId }, update: { $inc: { totalSales: item.quantity } } },
      })),
    );
    return { state: "paid", order: claimed };
  }

  const current = await collection<OrderDoc>("orders").findOne({ _id: order._id });
  return { state: "paid", order: current ?? order };
}

export async function markOrder(orderId: ObjectId, paymentStatus: "failed" | "cancelled") {
  await collection<OrderDoc>("orders").updateOne(
    { _id: orderId, paymentStatus: "unpaid" },
    { $set: { paymentStatus, orderStatus: "cancelled", updatedAt: new Date() } },
  );
}

export async function handleStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await verifyCheckoutSession(event.data.object.id);
      break;
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const order = await orderForSession(event.data.object);
      if (order) await markOrder(order._id, "failed");
      break;
    }
    default:
      break;
  }
}
