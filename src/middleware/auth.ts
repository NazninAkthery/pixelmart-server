import type { Request, RequestHandler } from "express";
import { createLocalJWKSet, errors as joseErrors, jwtVerify, type JSONWebKeySet } from "jose";
import { fromNodeHeaders } from "better-auth/node";
import { ObjectId } from "mongodb";
import { auth } from "../lib/auth.js";
import { env } from "../config/env.js";
import { collection } from "../config/collections.js";
import { ApiError } from "../utils/api-error.js";

export const ROLES = ["buyer", "seller", "admin"] as const;
export type Role = (typeof ROLES)[number];

export interface AuthUser {
  id: string;
  _id: ObjectId;
  email: string;
  name: string;
  image: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Public keys come from Better Auth's own JWKS table, so no network round trip is needed.
let jwks: ReturnType<typeof createLocalJWKSet> | undefined;
async function loadJwks(force = false) {
  if (!jwks || force) {
    const keySet = (await auth.api.getJwks()) as JSONWebKeySet;
    jwks = createLocalJWKSet(keySet);
  }
  return jwks;
}

function bearerToken(request: Request): string | undefined {
  const [scheme, token] = request.headers.authorization?.split(" ") ?? [];
  return scheme?.toLowerCase() === "bearer" && token ? token : undefined;
}

async function verifyJwt(token: string): Promise<string> {
  const options = { issuer: env.BETTER_AUTH_URL, audience: env.BETTER_AUTH_URL };
  try {
    const { payload } = await jwtVerify(token, await loadJwks(), options);
    if (!payload.sub) throw ApiError.unauthorized("Your session token is not valid.");
    return payload.sub;
  } catch (error) {
    if (error instanceof joseErrors.JWTExpired) {
      throw ApiError.unauthorized("Your session has expired. Please sign in again.");
    }
    if (error instanceof joseErrors.JWKSNoMatchingKey) {
      // Keys may have rotated since we cached them; retry once with a fresh set.
      const { payload } = await jwtVerify(token, await loadJwks(true), options).catch(() => {
        throw ApiError.unauthorized("Your session token is not valid.");
      });
      if (payload.sub) return payload.sub;
    }
    if (error instanceof ApiError) throw error;
    throw ApiError.unauthorized("Your session token is not valid.");
  }
}

/**
 * Resolves the signed-in user from a Better Auth JWT (Authorization: Bearer) or,
 * when no bearer token is sent, from the Better Auth session cookie.
 * Identity and role always come from the database, never from the request body.
 */
async function resolveUser(request: Request): Promise<AuthUser | undefined> {
  const token = bearerToken(request);
  let userId: string | undefined;

  if (token) {
    userId = await verifyJwt(token);
  } else {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
    userId = session?.user.id;
  }
  if (!userId) return undefined;
  if (!ObjectId.isValid(userId)) throw ApiError.unauthorized("Your session token is not valid.");

  const user = await collection("users").findOne({ _id: new ObjectId(userId) });
  if (!user) throw ApiError.unauthorized("This account no longer exists.");
  if (user.status === "blocked") {
    throw ApiError.forbidden("Your account has been blocked. Please contact support.");
  }
  const role: Role = ROLES.includes(user.role) ? user.role : "buyer";
  return {
    id: userId,
    _id: user._id,
    email: user.email,
    name: user.name ?? "",
    image: user.image ?? "",
    role,
  };
}

export const verifyToken: RequestHandler = async (request, _response, next) => {
  const user = await resolveUser(request);
  if (!user) throw ApiError.unauthorized();
  request.user = user;
  next();
};

/** Attaches the user when a valid session exists, but lets guests through. */
export const optionalAuth: RequestHandler = async (request, _response, next) => {
  try {
    request.user = await resolveUser(request);
  } catch {
    request.user = undefined;
  }
  next();
};

export function requireRole(...roles: Role[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.user) throw ApiError.unauthorized();
    if (!roles.includes(request.user.role)) {
      throw ApiError.forbidden(`This action requires the ${roles.join(" or ")} role.`);
    }
    next();
  };
}

export const verifyAdmin = requireRole("admin");
export const verifySeller = requireRole("seller");
export const verifyBuyer = requireRole("buyer");
/** Anyone who can purchase and review products (buyers and sellers, not admins). */
export const verifyCustomer = requireRole("buyer", "seller");

export function currentUser(request: Request): AuthUser {
  if (!request.user) throw ApiError.unauthorized();
  return request.user;
}
