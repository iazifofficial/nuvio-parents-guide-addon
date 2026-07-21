import type { FastifyInstance } from "fastify";
import {
  guideQuerySchema,
  searchQuerySchema,
  submissionSchema,
  unavailableRecord,
  type ParentsGuideStore,
} from "../domain.js";
import { envelope } from "../lib/envelope.js";

export async function registerPublicRoutes(
  app: FastifyInstance,
  store: ParentsGuideStore,
): Promise<void> {
  app.get("/health", async () => ({ status: "ok", version: "1.0.0" }));
  app.get("/ready", async (_request, reply) => {
    try {
      await store.search("__readiness_probe__");
      return { status: "ready" };
    } catch {
      return reply.code(503).send({ status: "not_ready" });
    }
  });

  app.get("/api/v1/guide", async (request, reply) => {
    const parsed = guideQuerySchema.safeParse(request.query);
    if (!parsed.success)
      return reply.code(400).send(validationError(parsed.error.issues));
    const lookup = {
      imdbId: parsed.data.imdbId,
      tmdbId: parsed.data.tmdbId,
      stremioId: parsed.data.stremioId,
      mediaType: parsed.data.mediaType,
      season: parsed.data.season,
      episode: parsed.data.episode,
    };
    return envelope(
      (await store.findGuide(lookup)) ?? unavailableRecord(lookup),
    );
  });

  app.get<{ Params: { guideId: string } }>(
    "/api/v1/guide/:guideId",
    async (request) => {
      return envelope(
        (await store.findGuideById(request.params.guideId)) ??
          unavailableRecord({}),
      );
    },
  );

  app.get("/api/v1/search", async (request, reply) => {
    const parsed = searchQuerySchema.safeParse(request.query);
    if (!parsed.success)
      return reply.code(400).send(validationError(parsed.error.issues));
    return envelope(
      await store.search(
        parsed.data.query,
        parsed.data.year,
        parsed.data.mediaType,
      ),
    );
  });

  app.post(
    "/api/v1/submissions",
    {
      config: {
        rateLimit: {
          max: app.config.submissionRateLimit,
          timeWindow: app.config.submissionRateWindow,
        },
      },
    },
    async (request, reply) => {
      const parsed = submissionSchema.safeParse(request.body);
      if (!parsed.success)
        return reply.code(400).send(validationError(parsed.error.issues));
      if (parsed.data.website)
        return reply.code(202).send(envelope({ status: "pending" }));
      const result = await store.createSubmission(parsed.data);
      return reply.code(202).send(envelope(result));
    },
  );

  app.get("/api/v1/config", async () =>
    envelope({
      apiVersion: "1",
      supportedMediaTypes: ["movie", "series", "episode"],
      supportedLanguages: ["en"],
      categoryOrder: [
        "sex_nudity",
        "violence_gore",
        "profanity",
        "alcohol_drugs_smoking",
        "frightening_intense",
      ],
      submissionsEnabled: true,
      privacyUrl: `${app.config.publicBaseUrl}/privacy`,
    }),
  );
}

function validationError(
  issues: Array<{ path: PropertyKey[]; message: string }>,
) {
  return {
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Request validation failed",
      details: issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    },
    meta: { version: "1", cached: false },
  };
}
