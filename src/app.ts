import express from "express";
import cors from "cors";
import { clientOrigins } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";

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

app.use(express.json({ limit: "1mb" }));

app.use(notFoundHandler);
app.use(errorHandler);
