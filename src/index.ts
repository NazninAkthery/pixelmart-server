import { app } from "./app.js";
import { env } from "./config/env.js";
import { closeDb, connectDb } from "./config/db.js";

async function start() {
  await connectDb();
  const server = app.listen(env.PORT, () => {
    console.log(`PixelMart API running on http://localhost:${env.PORT}`);
  });
  const shutdown = () => server.close(() => void closeDb().then(() => process.exit(0)));
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((error: unknown) => {
  console.error("Failed to start PixelMart API:", error);
  process.exitCode = 1;
});
