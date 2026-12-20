import type { ObjectId } from "mongodb";
import { collection } from "../../config/collections.js";
import { COMMISSION_RATE } from "../../config/constants.js";
import { fillMonths } from "../seller/seller-stats.service.js";

function monthsAgo(months: number) {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCMonth(date.getUTCMonth() - (months - 1));
  return date;
}

export async function adminOverview() {
  const since = monthsAgo(12);
  const [users, products, orders, revenue, monthlySales, registrations, categories, topProducts] = await Promise.all([
    collection("users")
      .aggregate([{ $group: { _id: "$role", count: { $sum: 1 }, blocked: { $sum: { $cond: [{ $eq: ["$status", "blocked"] }, 1, 0] } } } }])
      .toArray(),
    collection("products").aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    collection("orders").aggregate([{ $group: { _id: "$paymentStatus", count: { $sum: 1 } } }]).toArray(),
    collection("payments")
      .aggregate([{ $match: { status: "succeeded" } }, { $group: { _id: null, gross: { $sum: "$amount" }, count: { $sum: 1 } } }])
      .next(),
    collection("orders")
      .aggregate<{ month: string; orders: number; revenue: number; commission: number }>([
        { $match: { paymentStatus: "paid", paidAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } },
            orders: { $sum: 1 },
            revenue: { $sum: "$total" },
          },
        },
        {
          $project: {
            _id: 0,
            month: "$_id",
            orders: 1,
            revenue: { $round: ["$revenue", 2] },
            commission: { $round: [{ $multiply: ["$revenue", COMMISSION_RATE] }, 2] },
          },
        },
        { $sort: { month: 1 } },
      ])
      .toArray(),
    collection("users")
      .aggregate<{ month: string; buyers: number; sellers: number; total: number }>([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            total: { $sum: 1 },
            sellers: { $sum: { $cond: [{ $eq: ["$role", "seller"] }, 1, 0] } },
            buyers: { $sum: { $cond: [{ $eq: ["$role", "buyer"] }, 1, 0] } },
          },
        },
        { $project: { _id: 0, month: "$_id", total: 1, sellers: 1, buyers: 1 } },
        { $sort: { month: 1 } },
      ])
      .toArray(),
    collection("products")
      .aggregate([
        { $match: { status: "approved" } },
        { $group: { _id: "$categoryName", products: { $sum: 1 }, sales: { $sum: "$totalSales" } } },
        { $project: { _id: 0, category: "$_id", products: 1, sales: 1 } },
        { $sort: { products: -1 } },
      ])
      .toArray(),
    collection("products")
      .find({ totalSales: { $gt: 0 } }, { projection: { name: 1, sellerName: 1, totalSales: 1, effectivePrice: 1, avgRating: 1, thumbnail: 1 } })
      .sort({ totalSales: -1 })
      .limit(5)
      .toArray(),
  ]);

  const count = (rows: { _id: string; count: number }[], key: string) =>
    rows.find((row) => row._id === key)?.count ?? 0;
  const roleRows = users as { _id: string; count: number; blocked: number }[];
  return {
    totals: {
      users: roleRows.reduce((sum, row) => sum + row.count, 0),
      buyers: count(roleRows, "buyer"),
      sellers: count(roleRows, "seller"),
      admins: count(roleRows, "admin"),
      blocked: roleRows.reduce((sum, row) => sum + row.blocked, 0),
      products: (products as { count: number }[]).reduce((sum, row) => sum + row.count, 0),
      pendingProducts: count(products as never, "pending"),
      pendingApplications: await collection("users").countDocuments({ "sellerApplication.status": "pending" }),
      orders: (orders as { count: number }[]).reduce((sum, row) => sum + row.count, 0),
      paidOrders: count(orders as never, "paid"),
      revenue: Math.round((revenue?.gross ?? 0) * 100) / 100,
      commission: Math.round((revenue?.gross ?? 0) * COMMISSION_RATE * 100) / 100,
    },
    monthlySales: fillMonths(monthlySales, 12, { orders: 0, revenue: 0, commission: 0 }),
    registrations: fillMonths(registrations, 12, { total: 0, buyers: 0, sellers: 0 }),
    categories,
    topProducts,
  };
}

export async function buyerOverview(buyerId: ObjectId) {
  const orders = collection("orders");
  const [totals, reviewCount, recentOrders, recentDownloads] = await Promise.all([
    orders
      .aggregate([
        { $match: { buyerId, paymentStatus: "paid" } },
        {
          $group: {
            _id: null,
            orders: { $sum: 1 },
            spent: { $sum: "$total" },
            saved: { $sum: "$discount" },
            products: { $addToSet: "$items.productId" },
          },
        },
        {
          $project: {
            orders: 1,
            spent: { $round: ["$spent", 2] },
            saved: { $round: ["$saved", 2] },
            products: { $size: { $reduce: { input: "$products", initialValue: [], in: { $setUnion: ["$$value", "$$this"] } } } },
          },
        },
      ])
      .next(),
    collection("reviews").countDocuments({ buyerId, status: "visible" }),
    orders
      .find({ buyerId }, { projection: { orderNumber: 1, total: 1, paymentStatus: 1, orderStatus: 1, createdAt: 1, "items.name": 1, "items.thumbnail": 1 } })
      .sort({ createdAt: -1 })
      .limit(5)
      .toArray(),
    orders
      .aggregate([
        { $match: { buyerId, paymentStatus: "paid" } },
        { $unwind: "$items" },
        { $match: { "items.lastDownloadedAt": { $exists: true } } },
        { $sort: { "items.lastDownloadedAt": -1 } },
        { $limit: 5 },
        {
          $project: {
            _id: 0,
            productId: "$items.productId",
            name: "$items.name",
            thumbnail: "$items.thumbnail",
            lastDownloadedAt: "$items.lastDownloadedAt",
            downloadCount: "$items.downloadCount",
          },
        },
      ])
      .toArray(),
  ]);
  return {
    totals: {
      purchases: totals?.orders ?? 0,
      spent: totals?.spent ?? 0,
      saved: totals?.saved ?? 0,
      downloadable: totals?.products ?? 0,
      reviews: reviewCount,
    },
    recentOrders,
    recentDownloads,
  };
}
