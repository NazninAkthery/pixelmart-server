import type { z } from "zod";
import { ApiError } from "./api-error.js";

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    throw ApiError.badRequest(fields[0]?.message ?? "Invalid request.", fields);
  }
  return result.data;
}
