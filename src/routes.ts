import { Router } from "express";
import { accountRouter } from "./modules/account/account.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { aiRouter } from "./modules/ai/ai.routes.js";
import { categoriesRouter } from "./modules/categories/categories.routes.js";
import { ordersRouter } from "./modules/orders/orders.routes.js";
import { paymentsRouter } from "./modules/payments/payments.routes.js";
import { productsRouter } from "./modules/products/products.routes.js";
import { reviewsRouter } from "./modules/reviews/reviews.routes.js";
import { sellerRouter } from "./modules/seller/seller.routes.js";
import { statsRouter } from "./modules/stats/stats.routes.js";
import { uploadsRouter } from "./modules/uploads/uploads.routes.js";

export const apiRouter = Router();

// Public catalog
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/products", productsRouter);
apiRouter.use("/reviews", reviewsRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/uploads", uploadsRouter);

// Signed-in users
apiRouter.use("/account", accountRouter);
apiRouter.use("/orders", ordersRouter);
apiRouter.use("/payments", paymentsRouter);
apiRouter.use("/stats", statsRouter);

// Role dashboards
apiRouter.use("/seller", sellerRouter);
apiRouter.use("/admin", adminRouter);
