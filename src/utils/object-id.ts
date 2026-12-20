import { ObjectId } from "mongodb";
import { ApiError } from "./api-error.js";

export function toObjectId(value: unknown, label = "id"): ObjectId {
  if (typeof value !== "string" || !ObjectId.isValid(value)) {
    throw ApiError.badRequest(`Invalid ${label}.`);
  }
  return new ObjectId(value);
}
