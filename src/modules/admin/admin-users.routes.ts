import { Router } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { collection } from "../../config/collections.js";
import { getDb } from "../../config/db.js";
import { currentUser, ROLES } from "../../middleware/auth.js";
import type { UserDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { escapeRegex, pageMeta, paginationSchema } from "../../utils/pagination.js";
import { toObjectId } from "../../utils/object-id.js";
import { parse } from "../../utils/validate.js";

export const adminUsersRouter = Router();
const users = () => collection<UserDoc>("users");

const listSchema = paginationSchema.extend({
  search: z.string().trim().max(80).optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(["active", "blocked"]).optional(),
});

adminUsersRouter.get("/users", async (request, response) => {
  const query = parse(listSchema, request.query);
  const filter: Filter<UserDoc> = {};
  if (query.role) filter.role = query.role;
  if (query.status) filter.status = query.status;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }
  const [data, total] = await Promise.all([
    users()
      .find(filter, { projection: { name: 1, email: 1, image: 1, role: 1, status: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    users().countDocuments(filter),
  ]);
  response.json({ data, meta: pageMeta(total, query) });
});

adminUsersRouter.get("/users/:id", async (request, response) => {
  const _id = toObjectId(request.params.id, "user id");
  const user = await users().findOne({ _id }, { projection: { wishlist: 0 } });
  if (!user) throw ApiError.notFound("User not found.");
  const [orders, products] = await Promise.all([
    collection("orders")
      .aggregate([
        { $match: { buyerId: _id, paymentStatus: "paid" } },
        { $group: { _id: null, count: { $sum: 1 }, spent: { $sum: "$total" } } },
      ])
      .next(),
    collection("products").countDocuments({ sellerId: _id }),
  ]);
  response.json({
    data: { ...user, stats: { orders: orders?.count ?? 0, spent: orders?.spent ?? 0, products } },
  });
});

/** Stops the platform from ending up without an active administrator. */
async function assertNotLastAdmin(target: UserDoc) {
  if (target.role !== "admin" || target.status !== "active") return;
  const activeAdmins = await users().countDocuments({ role: "admin", status: "active" });
  if (activeAdmins <= 1) {
    throw ApiError.conflict("This is the only active admin. Promote another admin first.");
  }
}

async function revokeSessions(user: UserDoc) {
  await getDb()
    .collection("session")
    .deleteMany({ userId: { $in: [user._id, user._id.toHexString()] } });
}

adminUsersRouter.patch("/users/:id/role", async (request, response) => {
  const { role } = parse(z.object({ role: z.enum(ROLES, { message: "Choose buyer, seller or admin." }) }), request.body);
  const target = await users().findOne({ _id: toObjectId(request.params.id, "user id") });
  if (!target) throw ApiError.notFound("User not found.");
  if (target.role === role) {
    response.json({ message: `${target.name} is already ${role === "admin" ? "an" : "a"} ${role}.` });
    return;
  }
  if (target.role === "admin") await assertNotLastAdmin(target);
  await users().updateOne({ _id: target._id }, { $set: { role, updatedAt: new Date() } });
  response.json({ message: `${target.name} is now ${role === "admin" ? "an" : "a"} ${role}.` });
});

adminUsersRouter.patch("/users/:id/status", async (request, response) => {
  const { status } = parse(z.object({ status: z.enum(["active", "blocked"]) }), request.body);
  const target = await users().findOne({ _id: toObjectId(request.params.id, "user id") });
  if (!target) throw ApiError.notFound("User not found.");
  if (status === "blocked") {
    if (target._id.equals(currentUser(request)._id)) throw ApiError.conflict("You cannot block your own account.");
    await assertNotLastAdmin(target);
  }
  await users().updateOne({ _id: target._id }, { $set: { status, updatedAt: new Date() } });
  // Blocking signs the user out everywhere; the auth middleware rejects any token they still hold.
  if (status === "blocked") await revokeSessions(target);
  response.json({ message: status === "blocked" ? `${target.name} has been blocked.` : `${target.name} has been unblocked.` });
});

/* ---------- Seller applications ---------- */

adminUsersRouter.get("/seller-applications", async (request, response) => {
  const query = parse(
    paginationSchema.extend({ status: z.enum(["pending", "approved", "rejected"]).optional() }),
    request.query,
  );
  const filter: Filter<UserDoc> = { sellerApplication: { $exists: true } };
  if (query.status) filter["sellerApplication.status"] = query.status;
  const [data, total] = await Promise.all([
    users()
      .find(filter, { projection: { name: 1, email: 1, image: 1, role: 1, status: 1, sellerApplication: 1 } })
      .sort({ "sellerApplication.submittedAt": -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    users().countDocuments(filter),
  ]);
  response.json({ data, meta: pageMeta(total, query) });
});

const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("approve") }),
  z.object({
    decision: z.literal("reject"),
    reason: z.string().trim().min(10, "Give the applicant a reason (10+ characters).").max(300),
  }),
]);

adminUsersRouter.patch("/seller-applications/:userId", async (request, response) => {
  const body = parse(decisionSchema, request.body);
  const _id = toObjectId(request.params.userId, "user id");
  const target = await users().findOne({ _id, "sellerApplication.status": "pending" });
  if (!target) throw ApiError.notFound("No pending application for this user.");

  if (body.decision === "approve") {
    // Approval and role change happen in one update so they can never drift apart.
    await users().updateOne(
      { _id },
      {
        $set: {
          role: target.role === "admin" ? "admin" : "seller",
          "sellerApplication.status": "approved",
          "sellerApplication.reviewedAt": new Date(),
          updatedAt: new Date(),
        },
        $unset: { "sellerApplication.rejectionReason": "" },
      },
    );
    response.json({ message: `${target.name} is now a seller.` });
    return;
  }
  await users().updateOne(
    { _id },
    {
      $set: {
        "sellerApplication.status": "rejected",
        "sellerApplication.rejectionReason": body.reason,
        "sellerApplication.reviewedAt": new Date(),
        updatedAt: new Date(),
      },
    },
  );
  response.json({ message: "Application rejected." });
});
