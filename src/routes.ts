import { Router } from "express";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { accountRouter } from "./modules/account/account.routes.js";
import { categoriesRouter } from "./modules/categories/categories.routes.js";
import { ordersRouter } from "./modules/orders/orders.routes.js";
import { paymentsRouter } from "./modules/payments/payments.routes.js";
import { productsRouter } from "./modules/products/products.routes.js";
import { reviewsRouter } from "./modules/reviews/reviews.routes.js";
import { sellerRouter } from "./modules/seller/seller.routes.js";
import { statsRouter } from "./modules/stats/stats.routes.js";
import { uploadsRouter } from "./modules/uploads/uploads.routes.js";

export const apiRouter = Router();

apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/products", productsRouter);
apiRouter.use("/uploads", uploadsRouter);
apiRouter.use("/seller", sellerRouter);
apiRouter.use("/account", accountRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/orders", ordersRouter);
apiRouter.use("/payments", paymentsRouter);
apiRouter.use("/reviews", reviewsRouter);
apiRouter.use("/stats", statsRouter);
