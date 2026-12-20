import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middleware/auth.js";
import { adminUsersRouter } from "./admin-users.routes.js";

export const adminRouter = Router();
adminRouter.use(verifyToken, verifyAdmin);
adminRouter.use(adminUsersRouter);
