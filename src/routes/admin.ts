import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  categories,
  severities,
  spoilerLevels,
  verificationStatuses,
  type ParentsGuideStore,
} from "../domain.js";
import { escapeHtml, sanitizeText } from "../lib/text.js";

const moderationSchema = z.object({
  status: z.enum(["approved", "rejected", "needs_changes"]),
  notes: z.string().max(1000).optional(),
});
const mergeSchema = z.object({
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
});
const categorySchema = z.object({
  severity: z.enum(severities),
  summary: z.string().max(1000).nullable().optional(),
  spoilerLevel: z.enum(spoilerLevels).default("none"),
});
const sceneSchema = z.object({
  description: z.string().min(5).max(1000),
  startSeconds: z.coerce.number().int().nonnegative().nullable().optional(),
  endSeconds: z.coerce.number().int().nonnegative().nullable().optional(),
  seasonNumber: z.coerce.number().int().positive().nullable().optional(),
  episodeNumber: z.coerce.number().int().positive().nullable().optional(),
  spoilerLevel: z.enum(spoilerLevels).default("none"),
  verificationStatus: z
    .enum(verificationStatuses)
    .default("moderator_verified"),
});
const guideSchema = z.object({
  titleIdentityId: z.string().min(1),
  overallStatus: z.enum(["available", "partial", "unavailable", "disputed"]),
  overallSummary: z.string().max(1000).nullable().optional(),
  minimumSuggestedAge: z.number().int().min(0).max(21).nullable().optional(),
  editionLabel: z.string().max(120).nullable().optional(),
  sourceName: z.string().min(1).max(200),
  attributionText: z.string().max(500).nullable().optional(),
  categories: z
    .array(
      z.object({
        category: z.enum(categories),
        severity: z.enum(severities),
        summary: z.string().max(1000).nullable().optional(),
        spoilerLevel: z.enum(spoilerLevels).default("none"),
      }),
    )
    .min(1),
});

export async function registerAdminRoutes(
  app: FastifyInstance,
  store: ParentsGuideStore,
): Promise<void> {
  app.addHook("preHandler", async (request, reply) => {
    if (!request.url.startsWith("/admin")) return;
    const configured = app.config.adminToken;
    if (!configured)
      return reply
        .code(503)
        .send({ error: "Admin authentication is not configured" });
    const header = request.headers.authorization ?? "";
    const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
    const valid =
      supplied.length === configured.length &&
      timingSafeEqual(Buffer.from(supplied), Buffer.from(configured));
    if (!valid)
      return reply
        .header("WWW-Authenticate", "Bearer")
        .code(401)
        .send({ error: "Unauthorized" });
  });

  app.get("/admin", async (_request, reply) => {
    const [pending, audit] = await Promise.all([
      store.listPending(),
      store.listAudit(),
    ]);
    const rows = (pending as any[])
      .map(
        (item) =>
          `<tr><td>${escapeHtml(item.titleIdentity?.title)}</td><td>${escapeHtml(item.category)}</td><td>${escapeHtml(item.severity)}</td><td>${escapeHtml(item.description)}</td><td><form method="post" action="/admin/submissions/${encodeURIComponent(item.id)}"><select name="status"><option>approved</option><option>needs_changes</option><option>rejected</option></select><input name="notes" placeholder="Moderation notes"><button>Apply</button></form></td></tr>`,
      )
      .join("");
    const auditRows = (audit as any[])
      .slice(0, 50)
      .map(
        (item) =>
          `<li>${escapeHtml(item.createdAt)} — ${escapeHtml(item.action)} ${escapeHtml(item.entityType)} ${escapeHtml(item.entityId)}</li>`,
      )
      .join("");
    return reply.type("text/html").send(adminPage(rows, auditRows));
  });

  app.post<{ Params: { id: string } }>(
    "/admin/submissions/:id",
    async (request, reply) => {
      const parsed = moderationSchema.safeParse(request.body);
      if (!parsed.success)
        return reply.code(400).send({ error: "Invalid moderation action" });
      await store.moderateSubmission(
        request.params.id,
        parsed.data.status,
        sanitizeText(parsed.data.notes) ?? undefined,
      );
      return reply.redirect("/admin");
    },
  );

  app.post("/admin/identities/merge", async (request, reply) => {
    const parsed = mergeSchema.safeParse(request.body);
    if (!parsed.success)
      return reply.code(400).send({ error: "Invalid merge request" });
    await store.mergeIdentities(parsed.data.sourceId, parsed.data.targetId);
    return reply.redirect("/admin");
  });

  app.get("/admin/search", async (request, reply) => {
    const parsed = z
      .object({ query: z.string().min(2).max(120) })
      .safeParse(request.query);
    if (!parsed.success)
      return reply.code(400).send({ error: "Invalid search" });
    return store.search(parsed.data.query);
  });

  app.post("/admin/guides", async (request, reply) => {
    const parsed = guideSchema.safeParse(request.body);
    if (!parsed.success)
      return reply
        .code(400)
        .send({ error: "Invalid guide", details: parsed.error.issues });
    return reply.code(201).send(await store.createGuide(parsed.data));
  });

  app.patch<{ Params: { id: string } }>(
    "/admin/categories/:id",
    async (request, reply) => {
      const parsed = categorySchema.safeParse(request.body);
      if (!parsed.success)
        return reply.code(400).send({ error: "Invalid category" });
      return store.updateCategory(request.params.id, parsed.data);
    },
  );

  app.post<{ Params: { id: string } }>(
    "/admin/categories/:id/scenes",
    async (request, reply) => {
      const parsed = sceneSchema.safeParse(request.body);
      if (!parsed.success)
        return reply.code(400).send({ error: "Invalid scene" });
      return reply
        .code(201)
        .send(await store.createScene(request.params.id, parsed.data));
    },
  );

  app.patch<{ Params: { id: string } }>(
    "/admin/scenes/:id",
    async (request, reply) => {
      const parsed = sceneSchema.partial().safeParse(request.body);
      if (!parsed.success)
        return reply.code(400).send({ error: "Invalid scene" });
      return store.updateScene(request.params.id, parsed.data);
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/admin/scenes/:id",
    async (request, reply) => {
      await store.deleteScene(request.params.id);
      return reply.code(204).send();
    },
  );

  app.post("/admin/identities/duplicates", async (request, reply) => {
    const parsed = z
      .object({
        titleIdentityId: z.string().min(1),
        duplicateOfId: z.string().min(1),
      })
      .safeParse(request.body);
    if (!parsed.success)
      return reply.code(400).send({ error: "Invalid duplicate flag" });
    return reply
      .code(201)
      .send(
        await store.flagDuplicate(
          parsed.data.titleIdentityId,
          parsed.data.duplicateOfId,
        ),
      );
  });
}

function adminPage(rows: string, auditRows: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Parents Guide moderation</title><style>body{font:15px system-ui;margin:2rem;line-height:1.4}table{border-collapse:collapse;width:100%}th,td{padding:.6rem;border:1px solid #ccd;text-align:left;vertical-align:top}form{display:flex;gap:.4rem;flex-wrap:wrap}input,select,button{font:inherit;padding:.4rem}@media(max-width:700px){table,tbody,tr,td{display:block}thead{display:none}td{border-bottom:0}tr{margin-bottom:1rem}}</style></head><body><h1>Nuvio Parents Guide moderation</h1><p>Only approved, sourced records are published. Submitter details stay private.</p><h2>Pending submissions</h2><table><thead><tr><th>Title</th><th>Category</th><th>Severity</th><th>Description</th><th>Action</th></tr></thead><tbody>${rows || '<tr><td colspan="5">No pending submissions.</td></tr>'}</tbody></table><h2>Merge duplicate identities</h2><form method="post" action="/admin/identities/merge"><input name="sourceId" placeholder="Duplicate identity ID" required><input name="targetId" placeholder="Canonical identity ID" required><button>Merge</button></form><h2>Audit history</h2><ol>${auditRows || "<li>No audit events.</li>"}</ol></body></html>`;
}
