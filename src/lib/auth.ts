import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { ObjectId } from "mongodb";
import { clientOrigins, env, isProduction } from "../config/env.js";
import { COLLECTIONS } from "../config/collections.js";
import { getDb, mongoClient } from "../config/db.js";

const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  appName: "PixelMart",
  database: mongodbAdapter(getDb(), { client: mongoClient }),
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: clientOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          prompt: "select_account",
        },
      }
    : {},
  user: {
    modelName: COLLECTIONS.users,
    additionalFields: {
      // input: false means sign-up and update-user requests can never set these.
      role: { type: "string", required: false, defaultValue: "buyer", input: false },
      status: { type: "string", required: false, defaultValue: "active", input: false },
      phone: { type: "string", required: false, defaultValue: "", input: false },
      bio: { type: "string", required: false, defaultValue: "", input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  account: {
    accountLinking: { enabled: true, trustedProviders: ["google"] },
  },
  advanced: {
    useSecureCookies: isProduction,
    defaultCookieAttributes: { sameSite: "lax", httpOnly: true, secure: isProduction },
  },
  plugins: [
    jwt({
      jwt: {
        expirationTime: "15m",
        definePayload: ({ user }) => ({ email: user.email, name: user.name }),
      },
    }),
  ],
  databaseHooks: {
    user: {
      create: {
        // Every new account, email or Google, starts as an active buyer.
        before: async (user) => ({
          data: { ...user, role: "buyer", status: "active", phone: "", bio: "" },
        }),
      },
    },
    session: {
      create: {
        before: async (session) => {
          const filter = ObjectId.isValid(session.userId)
            ? { _id: new ObjectId(session.userId) }
            : { id: session.userId };
          const user = await getDb()
            .collection(COLLECTIONS.users)
            .findOne(filter, { projection: { status: 1 } });
          if (user?.status === "blocked") {
            throw new APIError("FORBIDDEN", {
              message: "Your account has been blocked. Please contact support.",
            });
          }
        },
      },
    },
  },
});

export type Auth = typeof auth;
