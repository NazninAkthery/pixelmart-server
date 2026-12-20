import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { clientOrigins } from "./config/env.js";
import { auth } from "./lib/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { stripeWebhookRouter } from "./modules/payments/payments.routes.js";
import { apiRouter } from "./routes.js";

export const app = express();

app.set("trust proxy", true);
app.disable("x-powered-by");

app.use(
  cors({
    origin: clientOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.get("/", (_request, response) => {
  response.json({ name: "PixelMart API", status: "ok" });
});

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", time: new Date().toISOString() });
});

// Better Auth reads the raw body itself, so it is mounted before the JSON parser.
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use("/api/payments/webhook", stripeWebhookRouter);

app.use(express.json({ limit: "1mb" }));
app.use("/api", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);
