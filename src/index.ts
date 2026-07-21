import { buildApp } from "./app.js";
import { loadEnvironment } from "./config/env.js";
import { prisma, disconnectPrisma } from "./db/prisma.js";
import { PrismaParentsGuideStore } from "./db/prisma-store.js";

const environment = loadEnvironment();
const app = await buildApp(environment, new PrismaParentsGuideStore(prisma()));

const shutdown = async () => {
  await app.close();
  await disconnectPrisma();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

try {
  await app.listen({ host: environment.HOST, port: environment.PORT });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
