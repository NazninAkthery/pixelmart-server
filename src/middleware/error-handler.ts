import type { ErrorRequestHandler, RequestHandler } from "express";
import { ApiError } from "../utils/api-error.js";

export const notFoundHandler: RequestHandler = (request, response) => {
  response.status(404).json({ message: `Route ${request.method} ${request.path} not found.` });
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ApiError) {
    response.status(error.status).json({ message: error.message, details: error.details });
    return;
  }
  if (error?.name === "MulterError") {
    response.status(400).json({ message: error.message });
    return;
  }
  if (error?.type === "entity.parse.failed") {
    response.status(400).json({ message: "Request body is not valid JSON." });
    return;
  }
  if (error?.code === 11000) {
    response.status(409).json({ message: "That record already exists." });
    return;
  }
  console.error("Unhandled API error:", error);
  response.status(500).json({ message: "Something went wrong on our side. Please try again." });
};
