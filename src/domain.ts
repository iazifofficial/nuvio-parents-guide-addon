import { z } from "zod";

export const mediaTypes = ["movie", "series", "episode"] as const;
export const categories = [
  "sex_nudity",
  "violence_gore",
  "profanity",
  "alcohol_drugs_smoking",
  "frightening_intense",
] as const;
export const severities = [
  "none",
  "mild",
  "moderate",
  "severe",
  "unknown",
] as const;
export const spoilerLevels = ["none", "minor", "major"] as const;
export const verificationStatuses = [
  "unverified",
  "community_verified",
  "moderator_verified",
] as const;
export const sourceTypes = [
  "official_rating",
  "licensed_provider",
  "community_submission",
  "moderator_entry",
  "imported_dataset",
] as const;

export type MediaType = (typeof mediaTypes)[number];
export type Category = (typeof categories)[number];
export type Severity = (typeof severities)[number];
export type SpoilerLevel = (typeof spoilerLevels)[number];

export const categoryLabels: Record<Category, string> = {
  sex_nudity: "Sex & Nudity",
  violence_gore: "Violence & Gore",
  profanity: "Profanity",
  alcohol_drugs_smoking: "Alcohol, Drugs & Smoking",
  frightening_intense: "Frightening & Intense Scenes",
};

export const guideQuerySchema = z
  .object({
    imdbId: z
      .string()
      .regex(/^tt\d{5,12}$/)
      .optional(),
    tmdbId: z.coerce.number().int().positive().optional(),
    stremioId: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[\w:.-]+$/)
      .optional(),
    mediaType: z.enum(mediaTypes).optional(),
    season: z.coerce.number().int().positive().optional(),
    episode: z.coerce.number().int().positive().optional(),
    language: z
      .string()
      .regex(/^[a-z]{2,3}(?:-[A-Z]{2})?$/)
      .default("en"),
  })
  .refine((value) => value.imdbId || value.tmdbId || value.stremioId, {
    message: "At least one recognized identifier is required",
  });

export const searchQuerySchema = z.object({
  query: z.string().trim().min(2).max(120),
  year: z.coerce.number().int().min(1870).max(2200).optional(),
  mediaType: z.enum(mediaTypes).optional(),
});

export const submissionSchema = z
  .object({
    titleIdentityId: z.string().min(1).max(64).optional(),
    identity: z
      .object({
        mediaType: z.enum(mediaTypes),
        title: z.string().trim().min(1).max(200),
        releaseYear: z.number().int().min(1870).max(2200).nullable().optional(),
        imdbId: z
          .string()
          .regex(/^tt\d{5,12}$/)
          .nullable()
          .optional(),
        tmdbId: z.number().int().positive().nullable().optional(),
        stremioId: z
          .string()
          .max(128)
          .regex(/^[\w:.-]+$/)
          .nullable()
          .optional(),
        seasonNumber: z.number().int().positive().nullable().optional(),
        episodeNumber: z.number().int().positive().nullable().optional(),
      })
      .optional(),
    category: z.enum(categories),
    severity: z.enum(severities),
    description: z.string().trim().min(10).max(1000),
    startSeconds: z.number().int().nonnegative().nullable().optional(),
    endSeconds: z.number().int().nonnegative().nullable().optional(),
    submitterDisplayName: z.string().trim().max(80).nullable().optional(),
    website: z.string().max(0).optional(),
  })
  .refine((value) => value.titleIdentityId || value.identity, {
    message: "A titleIdentityId or identity is required",
  })
  .refine(
    (value) =>
      value.endSeconds == null ||
      value.startSeconds == null ||
      value.endSeconds >= value.startSeconds,
    {
      message: "endSeconds must be after startSeconds",
    },
  );

export interface PublicIdentity {
  id?: string;
  mediaType: MediaType;
  title: string;
  releaseYear: number | null;
  imdbId: string | null;
  tmdbId: number | null;
  tvdbId?: number | null;
  stremioId: string | null;
  seasonNumber?: number | null;
  episodeNumber?: number | null;
  runtimeMinutes?: number | null;
}

export interface PublicGuide {
  id: string;
  overallStatus: "available" | "partial" | "unavailable" | "disputed";
  overallSummary: string | null;
  minimumSuggestedAge: number | null;
  editionLabel: string | null;
  contentVersion: number;
  updatedAt?: Date | string;
  categories: Array<{
    id?: string;
    category: Category;
    label: string;
    severity: Severity;
    summary: string | null;
    spoilerLevel: SpoilerLevel;
    scenes: Array<{
      id?: string;
      description: string;
      startSeconds: number | null;
      endSeconds: number | null;
      seasonNumber?: number | null;
      episodeNumber?: number | null;
      spoilerLevel: SpoilerLevel;
      verificationStatus: (typeof verificationStatuses)[number];
    }>;
  }>;
  sources: Array<{
    sourceType: (typeof sourceTypes)[number];
    sourceName: string;
    sourceUrl: string | null;
    sourceLicense: string | null;
    retrievedAt?: Date | string | null;
    attributionText: string | null;
  }>;
}

export interface GuideRecord {
  identity: PublicIdentity;
  guide: PublicGuide;
}

export interface GuideLookup {
  imdbId?: string;
  tmdbId?: number;
  stremioId?: string;
  mediaType?: MediaType;
  season?: number;
  episode?: number;
}

export interface ParentsGuideStore {
  findGuide(lookup: GuideLookup): Promise<GuideRecord | null>;
  findGuideById(id: string): Promise<GuideRecord | null>;
  search(
    query: string,
    year?: number,
    mediaType?: MediaType,
  ): Promise<PublicIdentity[]>;
  createSubmission(
    input: z.infer<typeof submissionSchema>,
  ): Promise<{ id: string; status: string }>;
  listPending(): Promise<unknown[]>;
  moderateSubmission(
    id: string,
    status: "approved" | "rejected" | "needs_changes",
    notes?: string,
  ): Promise<unknown>;
  listAudit(): Promise<unknown[]>;
  mergeIdentities(sourceId: string, targetId: string): Promise<void>;
  createGuide(input: any): Promise<unknown>;
  updateCategory(id: string, input: any): Promise<unknown>;
  createScene(categoryId: string, input: any): Promise<unknown>;
  updateScene(id: string, input: any): Promise<unknown>;
  deleteScene(id: string): Promise<void>;
  flagDuplicate(
    titleIdentityId: string,
    duplicateOfId: string,
  ): Promise<unknown>;
}

export function unavailableRecord(lookup: GuideLookup): GuideRecord {
  return {
    identity: {
      mediaType: lookup.mediaType ?? "movie",
      title: "",
      releaseYear: null,
      imdbId: lookup.imdbId ?? null,
      tmdbId: lookup.tmdbId ?? null,
      stremioId: lookup.stremioId ?? null,
      seasonNumber: lookup.season ?? null,
      episodeNumber: lookup.episode ?? null,
    },
    guide: {
      id: "unavailable",
      overallStatus: "unavailable",
      overallSummary: null,
      minimumSuggestedAge: null,
      editionLabel: null,
      contentVersion: 1,
      categories: [],
      sources: [],
    },
  };
}
