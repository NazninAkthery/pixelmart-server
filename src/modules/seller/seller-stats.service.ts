import type { Document, ObjectId } from "mongodb";
import { collection } from "../../config/collections.js";
import { COMMISSION_RATE, SELLER_SHARE } from "../../config/constants.js";
import { pageMeta, type Pagination } from "../../utils/pagination.js";

/** Paid order items that belong to one seller, one document per sold product line. */
function sellerSalesPipeline(sellerId: ObjectId): Document[] {
  return [
    { $match: { paymentStatus: "paid", "items.sellerId": sellerId } },
    { $unwind: "$items" },
    { $match: { "items.sellerId": sellerId } },
    {
      $project: {
        orderId: "$_id",
        orderNumber: 1,
        buyerName: 1,
        paidAt: 1,
        productId: "$items.productId",
        productName: "$items.name",
        thumbnail: "$items.thumbnail",
        quantity: "$items.quantity",
        gross: { $multiply: ["$items.finalPrice", "$items.quantity"] },
      },
    },
    {
      $addFields: {
        commission: { $round: [{ $multiply: ["$gross", COMMISSION_RATE] }, 2] },
        net: { $round: [{ $multiply: ["$gross", SELLER_SHARE] }, 2] },
      },
    },
  ];
}

function monthlyBuckets(months: number) {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCMonth(start.getUTCMonth() - (months - 1));
  return start;
}

/** Fills months that had no sales so charts show a continuous timeline. */
export function fillMonths<T extends { month: string }>(rows: T[], months: number, empty: Omit<T, "month">) {
  const start = monthlyBuckets(months);
  const byMonth = new Map(rows.map((row) => [row.month, row]));
  return Array.from({ length: months }, (_, index) => {
    const date = new Date(start);
    date.setUTCMonth(start.getUTCMonth() + index);
    const month = date.toISOString().slice(0, 7);
    return byMonth.get(month) ?? ({ month, ...empty } as T);
  });
}

export async function sellerOverview(sellerId: ObjectId) {
  const products = collection("products");
  const orders = collection("orders");
  const since = monthlyBuckets(12);

  const [productStats, salesTotals, monthly, bestSellers] = await Promise.all([
    products
      .aggregate([
        { $match: { sellerId } },
        {
          $facet: {
            byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
            rating: [
              { $match: { reviewCount: { $gt: 0 } } },
              {
                $group: {
                  _id: null,
                  weighted: { $sum: { $multiply: ["$avgRating", "$reviewCount"] } },
                  reviews: { $sum: "$reviewCount" },
                },
              },
            ],
          },
        },
      ])
      .next(),
    orders
      .aggregate([
        ...sellerSalesPipeline(sellerId),
        {
          $group: {
            _id: null,
            unitsSold: { $sum: "$quantity" },
            gross: { $sum: "$gross" },
            commission: { $sum: "$commission" },
            net: { $sum: "$net" },
            orders: { $addToSet: "$orderId" },
          },
        },
        { $project: { _id: 0, unitsSold: 1, gross: 1, commission: 1, net: 1, orders: { $size: "$orders" } } },
      ])
      .next(),
    orders
      .aggregate<{ month: string; sales: number; gross: number; earnings: number }>([
        ...sellerSalesPipeline(sellerId),
        { $match: { paidAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } },
            sales: { $sum: "$quantity" },
            gross: { $sum: "$gross" },
            earnings: { $sum: "$net" },
          },
        },
        { $project: { _id: 0, month: "$_id", sales: 1, gross: { $round: ["$gross", 2] }, earnings: { $round: ["$earnings", 2] } } },
        { $sort: { month: 1 } },
      ])
      .toArray(),
    products
      .find(
        { sellerId, totalSales: { $gt: 0 } },
        { projection: { name: 1, thumbnail: 1, totalSales: 1, effectivePrice: 1, avgRating: 1, status: 1 } },
      )
      .sort({ totalSales: -1 })
      .limit(5)
      .toArray(),
  ]);

  const counts = Object.fromEntries(
    (productStats?.byStatus ?? []).map((row: { _id: string; count: number }) => [row._id, row.count]),
  );
  const rating = productStats?.rating?.[0];
  return {
    products: {
      total: Object.values(counts).reduce((sum: number, value) => sum + Number(value), 0),
      approved: counts.approved ?? 0,
      pending: counts.pending ?? 0,
      rejected: counts.rejected ?? 0,
      archived: counts.archived ?? 0,
    },
    sales: {
      unitsSold: salesTotals?.unitsSold ?? 0,
      orders: salesTotals?.orders ?? 0,
      gross: Math.round((salesTotals?.gross ?? 0) * 100) / 100,
      commission: Math.round((salesTotals?.commission ?? 0) * 100) / 100,
      earnings: Math.round((salesTotals?.net ?? 0) * 100) / 100,
    },
    avgRating: rating?.reviews ? Math.round((rating.weighted / rating.reviews) * 10) / 10 : 0,
    totalReviews: rating?.reviews ?? 0,
    monthly: fillMonths(monthly, 12, { sales: 0, gross: 0, earnings: 0 }),
    bestSellers,
  };
}

export async function sellerSales(sellerId: ObjectId, pagination: Pagination, productId?: ObjectId) {
  const match: Document[] = productId ? [{ $match: { productId } }] : [];
  const result = await collection("orders")
    .aggregate([
      ...sellerSalesPipeline(sellerId),
      ...match,
      { $sort: { paidAt: -1 } },
      {
        $facet: {
          data: [{ $skip: (pagination.page - 1) * pagination.limit }, { $limit: pagination.limit }],
          total: [{ $count: "count" }],
        },
      },
    ])
    .next();
  const total = result?.total?.[0]?.count ?? 0;
  return { data: result?.data ?? [], meta: pageMeta(total, pagination) };
}

export async function sellerEarnings(sellerId: ObjectId) {
  const orders = collection("orders");
  const [totals, history, byProduct] = await Promise.all([
    orders
      .aggregate([
        ...sellerSalesPipeline(sellerId),
        { $group: { _id: null, gross: { $sum: "$gross" }, commission: { $sum: "$commission" }, net: { $sum: "$net" }, sales: { $sum: "$quantity" } } },
      ])
      .next(),
    orders
      .aggregate<{ month: string; sales: number; gross: number; commission: number; net: number }>([
        ...sellerSalesPipeline(sellerId),
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } },
            sales: { $sum: "$quantity" },
            gross: { $sum: "$gross" },
            commission: { $sum: "$commission" },
            net: { $sum: "$net" },
          },
        },
        {
          $project: {
            _id: 0,
            month: "$_id",
            sales: 1,
            gross: { $round: ["$gross", 2] },
            commission: { $round: ["$commission", 2] },
            net: { $round: ["$net", 2] },
          },
        },
        { $sort: { month: -1 } },
      ])
      .toArray(),
    orders
      .aggregate([
        ...sellerSalesPipeline(sellerId),
        { $group: { _id: "$productId", name: { $first: "$productName" }, sales: { $sum: "$quantity" }, net: { $sum: "$net" } } },
        { $sort: { net: -1 } },
        { $limit: 6 },
        { $project: { name: 1, sales: 1, net: { $round: ["$net", 2] } } },
      ])
      .toArray(),
  ]);
  const money = (value: unknown) => Math.round(Number(value ?? 0) * 100) / 100;
  return {
    commissionRate: COMMISSION_RATE,
    totals: {
      gross: money(totals?.gross),
      commission: money(totals?.commission),
      net: money(totals?.net),
      sales: totals?.sales ?? 0,
    },
    history,
    byProduct,
  };
}
