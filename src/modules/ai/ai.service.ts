import type { Filter } from "mongodb";
import { collection } from "../../config/collections.js";
import { generateJson } from "../../lib/gemini.js";
import type { ProductDoc } from "../../types/models.js";
import { ApiError } from "../../utils/api-error.js";
import { escapeRegex } from "../../utils/pagination.js";
import { cardProjection } from "../products/products.service.js";

const STOP_WORDS = new Set(
  "a an and the for with to of in on my me i need want looking some any that is are under below less than over above about something".split(
    " ",
  ),
);

/** Reads a budget such as "under $30" or "below 20 dollars" from the request. */
function parseBudget(query: string) {
  const match = query.match(/(?:under|below|less than|max(?:imum)?|up to|<)\s*\$?\s*(\d+(?:\.\d+)?)/i);
  return match ? Number(match[1]) : undefined;
}

/** Narrows the catalog to a short, relevant candidate list so the prompt stays small. */
async function findCandidates(query: string) {
  const products = collection<ProductDoc>("products");
  const budget = parseBudget(query);
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
    .slice(0, 8);

  const base: Filter<ProductDoc> = { status: "approved" };
  if (budget) base.effectivePrice = { $lte: budget };

  const projection = { ...cardProjection, tags: 1, software: 1 };
  const keywordMatches = words.length
    ? await products
        .find(
          {
            ...base,
            $or: words.flatMap((word) => {
              const pattern = new RegExp(escapeRegex(word), "i");
              return [
                { name: pattern },
                { tags: pattern },
                { software: pattern },
                { categoryName: pattern },
                { shortDescription: pattern },
                { fileType: pattern },
              ];
            }),
          },
          { projection },
        )
        .sort({ totalSales: -1 })
        .limit(30)
        .toArray()
    : [];

  if (keywordMatches.length >= 12) return { candidates: keywordMatches, budget, keywordMatches };
  const topUp = await products
    .find({ ...base, _id: { $nin: keywordMatches.map((product) => product._id) } }, { projection })
    .sort({ totalSales: -1, avgRating: -1 })
    .limit(30 - keywordMatches.length)
    .toArray();
  return { candidates: [...keywordMatches, ...topUp], budget, keywordMatches };
}

interface AiPick {
  id: string;
  reason: string;
}

export async function recommendProducts(query: string) {
  const { candidates, budget, keywordMatches } = await findCandidates(query);
  if (!candidates.length) {
    return {
      summary: "No products match that budget yet. Try a higher price range.",
      picks: [],
      source: "catalog" as const,
    };
  }

  const catalog = candidates.map((product) => ({
    id: product._id.toHexString(),
    name: product.name,
    category: product.categoryName,
    price: product.effectivePrice,
    rating: product.avgRating,
    sales: product.totalSales,
    fileType: product.fileType,
    software: product.software,
    tags: product.tags,
    about: product.shortDescription,
  }));

  const prompt = [
    "You are the shopping assistant of PixelMart, a marketplace for digital design and development assets.",
    "Pick the products from the catalog below that best fit the shopper's request.",
    "Only use ids that appear in the catalog. Prefer strong relevance over popularity.",
    budget ? `The shopper's budget is $${budget}.` : "",
    'Answer as JSON: {"summary": string (one friendly sentence), "picks": [{"id": string, "reason": string (max 25 words, specific to the request)}]} with 3 to 4 picks, best first.',
    `Shopper request: """${query}"""`,
    `Catalog: ${JSON.stringify(catalog)}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const answer = await generateJson<{ summary?: string; picks?: AiPick[] }>(prompt);
    const byId = new Map(candidates.map((product) => [product._id.toHexString(), product]));
    const picks = (answer.picks ?? [])
      .filter((pick) => typeof pick?.id === "string" && byId.has(pick.id))
      .slice(0, 4)
      .map((pick) => ({ product: byId.get(pick.id)!, reason: String(pick.reason ?? "").slice(0, 200) }));
    if (!picks.length) throw new ApiError(502, "The AI assistant could not find a match.");
    return {
      summary: String(answer.summary ?? "Here are a few picks for you.").slice(0, 240),
      picks,
      source: "ai" as const,
    };
  } catch (error) {
    // Fall back to plain keyword matches so the shopper still gets something useful.
    const fallback = (keywordMatches.length ? keywordMatches : candidates).slice(0, 4);
    const message = error instanceof ApiError ? error.message : "The AI assistant is unavailable right now.";
    return {
      summary: `${message} Here are the closest matches from our catalog instead.`,
      picks: fallback.map((product) => ({ product, reason: "Matches the keywords in your request." })),
      source: "fallback" as const,
    };
  }
}
