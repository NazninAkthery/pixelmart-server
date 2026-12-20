/**
 * Promotes an existing account to admin. Useful after creating your own account in production.
 *
 *   npm run make-admin -- someone@example.com
 */
import { collection } from "../config/collections.js";
import { closeDb, connectDb } from "../config/db.js";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run make-admin -- <email>");
  await connectDb();
  const result = await collection("users").updateOne(
    { email },
    { $set: { role: "admin", status: "active", updatedAt: new Date() } },
  );
  if (!result.matchedCount) throw new Error(`No account found for ${email}. Register first, then run this again.`);
  console.log(`${email} is now an admin.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
