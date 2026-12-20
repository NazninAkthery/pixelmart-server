import { Router } from "express";
import { z } from "zod";
import { aiConfigured } from "../../lib/gemini.js";
import { ApiError } from "../../utils/api-error.js";
import { parse } from "../../utils/validate.js";
import { recommendProducts } from "./ai.service.js";

export const aiRouter = Router();

// Small in-memory limiter: enough to stop someone hammering the AI key from one address.
const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;

const querySchema = z.object({
  query: z
    .string()
    .trim()
    .min(3, "Describe what you're looking for (3+ characters).")
    .max(300, "Keep it under 300 characters."),
});

aiRouter.post("/recommend", async (request, response) => {
  if (!aiConfigured) throw new ApiError(503, "The AI assistant is not available at the moment.");
  const key = request.ip ?? "unknown";
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    throw new ApiError(429, "Too many requests. Please wait a minute and try again.");
  }
  hits.set(key, [...recent, now]);

  const { query } = parse(querySchema, request.body);
  response.json({ data: await recommendProducts(query) });
});
