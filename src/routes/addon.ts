import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  unavailableRecord,
  type GuideLookup,
  type ParentsGuideStore,
} from "../domain.js";
import { envelope } from "../lib/envelope.js";
import { escapeHtml } from "../lib/text.js";

const configSchema = z.object({
  language: z.string().default("en"),
  hideSpoilers: z.coerce.boolean().default(true),
  showScenes: z.coerce.boolean().default(true),
  showTimestamps: z.coerce.boolean().default(true),
  minimumSeverity: z
    .enum(["none", "mild", "moderate", "severe"])
    .default("none"),
  communityEntries: z.coerce.boolean().default(true),
  apiBaseUrl: z.string().url().optional(),
});

export function buildManifest(app: FastifyInstance) {
  return {
    id: "community.nuvio.parentsguide",
    name: "Nuvio Parents Guide",
    version: "1.0.0",
    description: "Detailed parental content advisories for movies and series",
    logo: app.config.logoUrl,
    background: app.config.backgroundUrl,
    contactEmail: app.config.contactEmail,
    resources: [
      { name: "meta", types: ["movie", "series"], idPrefixes: ["tt", "tmdb:"] },
    ],
    types: ["movie", "series"],
    idPrefixes: ["tt", "tmdb:"],
    catalogs: [],
    behaviorHints: { configurable: true, configurationRequired: false },
  };
}

export async function registerAddonRoutes(
  app: FastifyInstance,
  store: ParentsGuideStore,
): Promise<void> {
  app.get("/manifest.json", async () => buildManifest(app));
  app.get<{ Params: { config: string } }>("/:config/manifest.json", async () =>
    buildManifest(app),
  );

  // A no-op standard resource keeps the manifest protocol-valid without replacing title metadata.
  app.get<{ Params: { type: string; id: string } }>(
    "/meta/:type/:id.json",
    async () => ({ meta: null }),
  );
  app.get<{ Params: { config: string; type: string; id: string } }>(
    "/:config/meta/:type/:id.json",
    async () => ({ meta: null }),
  );

  app.get<{ Params: { type: string; id: string } }>(
    "/parentsguide/:type/:id.json",
    async (request, reply) => {
      const lookup = parseAddonId(request.params.type, request.params.id);
      if (!lookup)
        return reply.code(400).send({
          success: false,
          error: {
            code: "INVALID_IDENTIFIER",
            message: "Unsupported identifier",
          },
        });
      return envelope(
        (await store.findGuide(lookup)) ?? unavailableRecord(lookup),
      );
    },
  );

  app.get("/configure", async (_request, reply) =>
    reply.type("text/html").send(configurationPage(app)),
  );
  app.post("/configure", async (request, reply) => {
    const parsed = configSchema.safeParse(request.body);
    if (!parsed.success)
      return reply
        .code(400)
        .type("text/html")
        .send(configurationPage(app, "Please correct the highlighted values."));
    const encoded = Buffer.from(JSON.stringify(parsed.data)).toString(
      "base64url",
    );
    const manifest = `${app.config.publicBaseUrl}/${encoded}/manifest.json`;
    return reply
      .type("text/html")
      .send(configurationPage(app, undefined, manifest));
  });
}

function parseAddonId(type: string, id: string): GuideLookup | null {
  const mediaType =
    type === "movie" ? "movie" : type === "series" ? "series" : null;
  if (!mediaType) return null;
  const decoded = decodeURIComponent(id);
  const imdb = decoded.match(/tt\d{5,12}/)?.[0];
  if (imdb) return { mediaType, imdbId: imdb, stremioId: decoded };
  const tmdb =
    decoded.match(/(?:^|:)tmdb:(\d+)/i)?.[1] ??
    decoded.match(/^tmdb:(\d+)/i)?.[1];
  if (tmdb) return { mediaType, tmdbId: Number(tmdb), stremioId: decoded };
  return null;
}

function configurationPage(
  app: FastifyInstance,
  error?: string,
  manifest?: string,
): string {
  const installUrl = manifest?.replace(/^https?:\/\//, "stremio://");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Nuvio Parents Guide configuration</title><style>body{font:16px system-ui;max-width:44rem;margin:2rem auto;padding:0 1rem;color:#18202a}form{display:grid;gap:1rem}label{display:grid;gap:.35rem}input,select,button{font:inherit;padding:.7rem}fieldset{display:grid;gap:.7rem}small{color:#59636e}.error{color:#a00}.result{background:#eef7ee;padding:1rem;overflow-wrap:anywhere}</style></head><body><h1>Nuvio Parents Guide</h1><p>Configure display preferences. The addon supplies advisory metadata only and never streams video.</p>${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}<form method="post"><label>Preferred language<select name="language"><option value="en">English</option></select></label><label>Minimum severity<select name="minimumSeverity"><option>none</option><option>mild</option><option>moderate</option><option>severe</option></select></label><label>API base URL (development only)<input name="apiBaseUrl" type="url" value="${escapeHtml(app.config.publicBaseUrl)}"></label><fieldset><legend>Display</legend><label><input name="hideSpoilers" type="checkbox" value="true" checked> Hide spoilers by default</label><label><input name="showScenes" type="checkbox" value="true" checked> Show scene descriptions</label><label><input name="showTimestamps" type="checkbox" value="true" checked> Show timestamps</label><label><input name="communityEntries" type="checkbox" value="true" checked> Enable approved community entries</label></fieldset><input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-10000px"><button type="submit">Generate install URL</button></form>${manifest ? `<div class="result"><p><strong>Manifest:</strong> ${escapeHtml(manifest)}</p><p><a href="${escapeHtml(installUrl)}">Install in Stremio</a></p></div>` : ""}<p><small>Stock Stremio does not render the custom Parents Guide resource. Nuvio uses the extension API.</small></p></body></html>`;
}
