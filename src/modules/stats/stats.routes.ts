import { Router } from "express";
import { currentUser, verifyAdmin, verifyToken } from "../../middleware/auth.js";
import { adminOverview, buyerOverview } from "./stats.service.js";

export const statsRouter = Router();
statsRouter.use(verifyToken);

statsRouter.get("/admin", verifyAdmin, async (_request, response) => {
  response.json({ data: await adminOverview() });
});

// Any signed-in customer has a purchase history; sellers can buy from other creators too.
statsRouter.get("/buyer", async (request, response) => {
  response.json({ data: await buyerOverview(currentUser(request)._id) });
});
