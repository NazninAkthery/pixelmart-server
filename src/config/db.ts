import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";

// Reuse one client across serverless invocations so cold starts don't open new pools.
const globalForMongo = globalThis as unknown as { pixelmartMongo?: MongoClient };
export const mongoClient =
  globalForMongo.pixelmartMongo ?? new MongoClient(env.MONGODB_URI, { maxPoolSize: 10 });
globalForMongo.pixelmartMongo = mongoClient;

let ready: Promise<void> | undefined;

export function getDb(): Db {
  return mongoClient.db(env.MONGODB_DB);
}

export async function connectDb(): Promise<void> {
  if (!ready) {
    ready = mongoClient
      .connect()
      .then(async () => {
        const { ensureIndexes } = await import("./indexes.js");
        await ensureIndexes(getDb());
      })
      .catch((error: unknown) => {
        ready = undefined;
        throw error;
      });
  }
  await ready;
}

export async function closeDb(): Promise<void> {
  await mongoClient.close();
}
