import type { PrismaClient } from "@prisma/client";
import {
  categoryLabels,
  type GuideLookup,
  type GuideRecord,
  type MediaType,
  type ParentsGuideStore,
  type PublicIdentity,
  type submissionSchema,
} from "../domain.js";
import { sanitizeText } from "../lib/text.js";
import type { z } from "zod";

const guideInclude = {
  titleIdentity: true,
  categories: { include: { scenes: true } },
  sources: true,
} as const;

export class PrismaParentsGuideStore implements ParentsGuideStore {
  constructor(private readonly db: PrismaClient) {}

  async findGuide(lookup: GuideLookup): Promise<GuideRecord | null> {
    const identity = await this.db.titleIdentity.findFirst({
      where: {
        ...(lookup.mediaType ? { mediaType: lookup.mediaType } : {}),
        ...(lookup.season ? { seasonNumber: lookup.season } : {}),
        ...(lookup.episode ? { episodeNumber: lookup.episode } : {}),
        OR: [
          ...(lookup.imdbId ? [{ imdbId: lookup.imdbId }] : []),
          ...(lookup.tmdbId ? [{ tmdbId: lookup.tmdbId }] : []),
          ...(lookup.stremioId ? [{ stremioId: lookup.stremioId }] : []),
        ],
      },
      include: {
        guides: {
          orderBy: { updatedAt: "desc" },
          take: 1,
          include: guideInclude,
        },
      },
    });
    const guide = identity?.guides[0];
    return guide ? serializeGuide(guide) : null;
  }

  async findGuideById(id: string): Promise<GuideRecord | null> {
    const guide = await this.db.parentsGuide.findUnique({
      where: { id },
      include: guideInclude,
    });
    return guide ? serializeGuide(guide) : null;
  }

  async search(
    query: string,
    year?: number,
    mediaType?: MediaType,
  ): Promise<PublicIdentity[]> {
    const rows = await this.db.titleIdentity.findMany({
      where: {
        title: { contains: query, mode: "insensitive" },
        ...(year ? { releaseYear: year } : {}),
        ...(mediaType ? { mediaType } : {}),
      },
      take: 25,
      orderBy: [{ title: "asc" }, { releaseYear: "desc" }],
    });
    return rows.map(serializeIdentity);
  }

  async createSubmission(
    input: z.infer<typeof submissionSchema>,
  ): Promise<{ id: string; status: string }> {
    const description = sanitizeText(input.description)!;
    const submitterDisplayName = sanitizeText(input.submitterDisplayName);
    const identityId =
      input.titleIdentityId ??
      (await this.db.titleIdentity.create({ data: input.identity! })).id;
    const submission = await this.db.submission.create({
      data: {
        titleIdentityId: identityId,
        category: input.category,
        severity: input.severity,
        description,
        startSeconds: input.startSeconds,
        endSeconds: input.endSeconds,
        submitterDisplayName,
      },
      select: { id: true, status: true },
    });
    await this.db.auditEvent.create({
      data: {
        entityType: "Submission",
        entityId: submission.id,
        action: "created",
        actor: "public",
      },
    });
    return submission;
  }

  listPending(): Promise<unknown[]> {
    return this.db.submission.findMany({
      where: { status: "pending" },
      include: { titleIdentity: true },
      orderBy: { createdAt: "asc" },
    });
  }

  async moderateSubmission(
    id: string,
    status: "approved" | "rejected" | "needs_changes",
    notes?: string,
  ): Promise<unknown> {
    const before = await this.db.submission.findUniqueOrThrow({
      where: { id },
    });
    const updated = await this.db.submission.update({
      where: { id },
      data: { status, moderationNotes: sanitizeText(notes) },
    });
    await this.db.auditEvent.create({
      data: {
        entityType: "Submission",
        entityId: id,
        action: status,
        actor: "admin",
        beforeJson: before,
        afterJson: updated,
      },
    });
    return updated;
  }

  async listAudit(): Promise<unknown[]> {
    return this.db.auditEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  }

  async mergeIdentities(sourceId: string, targetId: string): Promise<void> {
    if (sourceId === targetId)
      throw new Error("Cannot merge an identity into itself");
    await this.db.$transaction(async (tx) => {
      await tx.parentsGuide.updateMany({
        where: { titleIdentityId: sourceId },
        data: { titleIdentityId: targetId },
      });
      await tx.submission.updateMany({
        where: { titleIdentityId: sourceId },
        data: { titleIdentityId: targetId },
      });
      await tx.duplicateFlag.updateMany({
        where: { titleIdentityId: sourceId },
        data: { status: "merged" },
      });
      await tx.titleIdentity.delete({ where: { id: sourceId } });
      await tx.auditEvent.create({
        data: {
          entityType: "TitleIdentity",
          entityId: targetId,
          action: "merged",
          actor: "admin",
          beforeJson: { sourceId },
        },
      });
    });
  }

  async createGuide(input: any): Promise<unknown> {
    return this.db.$transaction(async (tx) => {
      const guide = await tx.parentsGuide.create({
        data: {
          titleIdentityId: input.titleIdentityId,
          overallStatus: input.overallStatus,
          overallSummary: sanitizeText(input.overallSummary),
          minimumSuggestedAge: input.minimumSuggestedAge,
          editionLabel: sanitizeText(input.editionLabel),
          categories: {
            create: input.categories.map((item: any) => ({
              ...item,
              summary: sanitizeText(item.summary),
            })),
          },
          sources: {
            create: {
              sourceType: "moderator_entry",
              sourceName: sanitizeText(input.sourceName)!,
              attributionText: sanitizeText(input.attributionText),
            },
          },
        },
        include: guideInclude,
      });
      await tx.auditEvent.create({
        data: {
          guideId: guide.id,
          entityType: "ParentsGuide",
          entityId: guide.id,
          action: "created",
          actor: "admin",
          afterJson: guide,
        },
      });
      return serializeGuide(guide);
    });
  }

  async updateCategory(id: string, input: any): Promise<unknown> {
    const before = await this.db.guideCategory.findUniqueOrThrow({
      where: { id },
    });
    const after = await this.db.guideCategory.update({
      where: { id },
      data: {
        severity: input.severity,
        summary: sanitizeText(input.summary),
        spoilerLevel: input.spoilerLevel,
      },
    });
    await this.db.auditEvent.create({
      data: {
        guideId: before.parentsGuideId,
        entityType: "GuideCategory",
        entityId: id,
        action: "updated",
        actor: "admin",
        beforeJson: before,
        afterJson: after,
      },
    });
    return after;
  }

  async createScene(categoryId: string, input: any): Promise<unknown> {
    const scene = await this.db.guideScene.create({
      data: {
        guideCategoryId: categoryId,
        ...input,
        description: sanitizeText(input.description)!,
      },
    });
    const category = await this.db.guideCategory.findUniqueOrThrow({
      where: { id: categoryId },
    });
    await this.db.auditEvent.create({
      data: {
        guideId: category.parentsGuideId,
        entityType: "GuideScene",
        entityId: scene.id,
        action: "created",
        actor: "admin",
        afterJson: scene,
      },
    });
    return scene;
  }

  async updateScene(id: string, input: any): Promise<unknown> {
    const before = await this.db.guideScene.findUniqueOrThrow({
      where: { id },
    });
    const after = await this.db.guideScene.update({
      where: { id },
      data: {
        ...input,
        description: input.description
          ? sanitizeText(input.description)!
          : undefined,
      },
    });
    const category = await this.db.guideCategory.findUniqueOrThrow({
      where: { id: before.guideCategoryId },
    });
    await this.db.auditEvent.create({
      data: {
        guideId: category.parentsGuideId,
        entityType: "GuideScene",
        entityId: id,
        action: "updated",
        actor: "admin",
        beforeJson: before,
        afterJson: after,
      },
    });
    return after;
  }

  async deleteScene(id: string): Promise<void> {
    const before = await this.db.guideScene.delete({ where: { id } });
    const category = await this.db.guideCategory.findUniqueOrThrow({
      where: { id: before.guideCategoryId },
    });
    await this.db.auditEvent.create({
      data: {
        guideId: category.parentsGuideId,
        entityType: "GuideScene",
        entityId: id,
        action: "deleted",
        actor: "admin",
        beforeJson: before,
      },
    });
  }

  async flagDuplicate(
    titleIdentityId: string,
    duplicateOfId: string,
  ): Promise<unknown> {
    return this.db.duplicateFlag.create({
      data: { titleIdentityId, duplicateOfId },
    });
  }
}

function serializeIdentity(identity: any): PublicIdentity {
  return {
    id: identity.id,
    mediaType: identity.mediaType,
    title: identity.title,
    releaseYear: identity.releaseYear,
    imdbId: identity.imdbId,
    tmdbId: identity.tmdbId,
    tvdbId: identity.tvdbId,
    stremioId: identity.stremioId,
    seasonNumber: identity.seasonNumber,
    episodeNumber: identity.episodeNumber,
    runtimeMinutes: identity.runtimeMinutes,
  };
}

function serializeGuide(guide: any): GuideRecord {
  const categories = [...guide.categories].sort(
    (a, b) =>
      Object.keys(categoryLabels).indexOf(a.category) -
      Object.keys(categoryLabels).indexOf(b.category),
  );
  return {
    identity: serializeIdentity(guide.titleIdentity),
    guide: {
      id: guide.id,
      overallStatus: guide.overallStatus,
      overallSummary: guide.overallSummary,
      minimumSuggestedAge: guide.minimumSuggestedAge,
      editionLabel: guide.editionLabel,
      contentVersion: guide.contentVersion,
      updatedAt: guide.updatedAt,
      categories: categories.map((category) => ({
        id: category.id,
        category: category.category,
        label: categoryLabels[category.category as keyof typeof categoryLabels],
        severity: category.severity,
        summary: category.summary,
        spoilerLevel: category.spoilerLevel,
        scenes: category.scenes.map((scene: any) => ({
          id: scene.id,
          description: scene.description,
          startSeconds: scene.startSeconds,
          endSeconds: scene.endSeconds,
          seasonNumber: scene.seasonNumber,
          episodeNumber: scene.episodeNumber,
          spoilerLevel: scene.spoilerLevel,
          verificationStatus: scene.verificationStatus,
        })),
      })),
      sources: guide.sources.map((source: any) => ({
        sourceType: source.sourceType,
        sourceName: source.sourceName,
        sourceUrl: source.sourceUrl,
        sourceLicense: source.sourceLicense,
        retrievedAt: source.retrievedAt,
        attributionText: source.attributionText,
      })),
    },
  };
}
