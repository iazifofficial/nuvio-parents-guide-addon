export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "Nuvio Parents Guide API",
    version: "1.0.0",
    description: "Moderated, provenance-aware parental content advisories.",
  },
  paths: {
    "/health": {
      get: {
        summary: "Liveness",
        responses: { "200": { description: "Healthy" } },
      },
    },
    "/ready": {
      get: {
        summary: "Database readiness",
        responses: {
          "200": { description: "Ready" },
          "503": { description: "Not ready" },
        },
      },
    },
    "/api/v1/guide": {
      get: {
        summary: "Find a guide by external identifier",
        parameters: [
          "imdbId",
          "tmdbId",
          "stremioId",
          "mediaType",
          "season",
          "episode",
          "language",
        ].map((name) => ({ name, in: "query", schema: { type: "string" } })),
        responses: {
          "200": { description: "Guide or structured unavailable result" },
          "400": { description: "Invalid identifier" },
        },
      },
    },
    "/api/v1/guide/{guideId}": {
      get: {
        summary: "Get a guide",
        parameters: [
          {
            name: "guideId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Guide or unavailable result" } },
      },
    },
    "/api/v1/search": {
      get: {
        summary: "Search title identities",
        responses: { "200": { description: "Results" } },
      },
    },
    "/api/v1/submissions": {
      post: {
        summary: "Submit an advisory for moderation",
        responses: {
          "202": { description: "Queued" },
          "400": { description: "Invalid submission" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/api/v1/config": {
      get: {
        summary: "Client configuration",
        responses: { "200": { description: "Configuration" } },
      },
    },
    "/parentsguide/{type}/{id}.json": {
      get: {
        summary: "Nuvio custom addon resource",
        responses: { "200": { description: "Guide" } },
      },
    },
  },
};
