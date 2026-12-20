import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middleware/auth.js";
import { adminProductsRouter } from "./admin-products.routes.js";
import { adminSalesRouter } from "./admin-sales.routes.js";
import { adminUsersRouter } from "./admin-users.routes.js";

export const adminRouter = Router();
adminRouter.use(verifyToken, verifyAdmin);
adminRouter.use(adminUsersRouter);
adminRouter.use(adminProductsRouter);
adminRouter.use(adminSalesRouter);
