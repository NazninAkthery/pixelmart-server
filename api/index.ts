import type { IncomingMessage, ServerResponse } from "node:http";
import type { Request, Response } from "express";
import { app } from "../src/app.js";
import { connectDb } from "../src/config/db.js";

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  await connectDb();
  app(request as Request, response as Response);
}
