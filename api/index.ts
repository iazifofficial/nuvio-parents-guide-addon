import type { IncomingMessage, ServerResponse } from "node:http";

import { buildApp } from "../src/app.js";
import { loadEnvironment } from "../src/config/env.js";
import { prisma } from "../src/db/prisma.js";
import { PrismaParentsGuideStore } from "../src/db/prisma-store.js";

const appPromise = buildApp(
  loadEnvironment(),
  new PrismaParentsGuideStore(prisma()),
).then(async (app) => {
  await app.ready();
  return app;
});

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const app = await appPromise;
  app.server.emit("request", request, response);
}
