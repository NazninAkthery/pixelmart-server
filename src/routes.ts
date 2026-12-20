import { Router } from "express";
import { categoriesRouter } from "./modules/categories/categories.routes.js";
import { productsRouter } from "./modules/products/products.routes.js";
import { sellerRouter } from "./modules/seller/seller.routes.js";
import { uploadsRouter } from "./modules/uploads/uploads.routes.js";

export const apiRouter = Router();

apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/products", productsRouter);
apiRouter.use("/uploads", uploadsRouter);
apiRouter.use("/seller", sellerRouter);
