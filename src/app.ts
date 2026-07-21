import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import formbody from "@fastify/formbody";
import type { ParentsGuideStore } from "./domain.js";
import type { Environment } from "./config/env.js";
import { openapi } from "./openapi.js";
import { registerAddonRoutes } from "./routes/addon.js";
import { registerAdminRoutes } from "./routes/admin.js";
import { registerPublicRoutes } from "./routes/public.js";

export async function buildApp(
  environment: Environment,
  store: ParentsGuideStore,
) {
  const app = Fastify({
    logger:
      environment.NODE_ENV === "test"
        ? false
        : { level: environment.LOG_LEVEL },
    bodyLimit: environment.REQUEST_BODY_LIMIT_BYTES,
    trustProxy: true,
  });
  app.decorate("config", {
    publicBaseUrl: environment.PUBLIC_BASE_URL.replace(/\/$/, ""),
    contactEmail: environment.CONTACT_EMAIL,
    logoUrl: environment.ADDON_LOGO_URL,
    backgroundUrl: environment.ADDON_BACKGROUND_URL,
    submissionRateLimit: environment.SUBMISSION_RATE_LIMIT,
    submissionRateWindow: environment.SUBMISSION_RATE_WINDOW,
    adminToken: environment.PARENTS_GUIDE_ADMIN_TOKEN,
  });
  const origins = environment.CORS_ORIGINS.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  await app.register(cors, {
    origin: origins.includes("*") ? true : origins,
    methods: ["GET", "POST"],
  });
  await app.register(helmet, {
    contentSecurityPolicy: environment.NODE_ENV === "production",
  });
  await app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: "1 minute",
  });
  await app.register(formbody);
  app.get("/openapi.json", async () => openapi);
  app.get("/privacy", async (_request, reply) =>
    reply
      .type("text/html")
      .send(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Parents Guide privacy</title></head><body><main><h1>Privacy</h1><p>Guide lookups send only title identifiers, media type, optional season/episode and language. This service does not collect viewing history or sell personal information.</p><p>Submissions may include an optional display name that is never published. Operational logs must exclude request bodies and authorization headers.</p><p>Contact <a href="mailto:${environment.CONTACT_EMAIL}">${environment.CONTACT_EMAIL}</a> for access or deletion requests. See the repository PRIVACY.md for retention and operator details.</p></main></body></html>`,
      ),
  );
  await registerPublicRoutes(app, store);
  await registerAddonRoutes(app, store);
  await registerAdminRoutes(app, store);
  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error, requestId: request.id }, "request failed");
    const safeError = error as { statusCode?: number; message?: string };
    const status =
      safeError.statusCode && safeError.statusCode < 500
        ? safeError.statusCode
        : 500;
    reply.code(status).send({
      success: false,
      error: {
        code: status === 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR",
        message:
          status === 500 ? "An unexpected error occurred" : safeError.message,
      },
      meta: { version: "1", cached: false },
    });
  });
  return app;
}
