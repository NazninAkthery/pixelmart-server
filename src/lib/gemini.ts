import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";

export const aiConfigured = Boolean(env.GEMINI_API_KEY);

/** Sends one prompt to Gemini and returns the parsed JSON reply. */
export async function generateJson<T>(prompt: string, timeoutMs = 15000): Promise<T> {
  if (!aiConfigured) throw new ApiError(503, "The AI assistant is not configured.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, responseMimeType: "application/json", maxOutputTokens: 2048 },
        }),
      },
    );
    if (!response.ok) {
      console.error("Gemini request failed:", response.status, await response.text().catch(() => ""));
      throw new ApiError(502, "The AI assistant is unavailable right now.");
    }
    const body = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    return JSON.parse(text.replace(/^```(?:json)?|```$/g, "").trim()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError(504, "The AI assistant took too long to answer.");
    }
    throw new ApiError(502, "The AI assistant returned an unexpected answer.");
  } finally {
    clearTimeout(timer);
  }
}
