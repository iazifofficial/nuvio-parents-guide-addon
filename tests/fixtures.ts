import type {
  GuideLookup,
  GuideRecord,
  ParentsGuideStore,
  PublicIdentity,
  submissionSchema,
} from "../src/domain.js";
import type { z } from "zod";
import { sanitizeText } from "../src/lib/text.js";

export const fixture: GuideRecord = {
  identity: {
    id: "title-1",
    mediaType: "movie",
    title: "Verified Test Fixture",
    releaseYear: 2026,
    imdbId: "tt1234567",
    tmdbId: 12345,
    stremioId: "tt1234567",
  },
  guide: {
    id: "guide-1",
    overallStatus: "available",
    overallSummary: "A test fixture, not real-world advisory data.",
    minimumSuggestedAge: null,
    editionLabel: "Test fixture",
    contentVersion: 1,
    categories: [
      {
        category: "violence_gore",
        label: "Violence & Gore",
        severity: "moderate",
        summary: "Test-only summary.",
        spoilerLevel: "minor",
        scenes: [
          {
            description: "Test-only scene.",
            startSeconds: 862,
            endSeconds: 875,
            spoilerLevel: "minor",
            verificationStatus: "moderator_verified",
          },
        ],
      },
    ],
    sources: [
      {
        sourceType: "moderator_entry",
        sourceName: "Test fixture",
        sourceUrl: null,
        sourceLicense: null,
        attributionText: "Test only",
      },
    ],
  },
};

export class MemoryStore implements ParentsGuideStore {
  submissions: any[] = [];
  async findGuide(lookup: GuideLookup) {
    return lookup.imdbId === "tt1234567" || lookup.tmdbId === 12345
      ? fixture
      : null;
  }
  async findGuideById(id: string) {
    return id === "guide-1" ? fixture : null;
  }
  async search(query: string): Promise<PublicIdentity[]> {
    return query === "__readiness_probe__" ? [] : [fixture.identity];
  }
  async createSubmission(input: z.infer<typeof submissionSchema>) {
    const item = {
      id: `submission-${this.submissions.length + 1}`,
      status: "pending",
      ...input,
      description: sanitizeText(input.description),
    };
    this.submissions.push(item);
    return { id: item.id, status: item.status };
  }
  async listPending() {
    return this.submissions;
  }
  async moderateSubmission(
    id: string,
    status: "approved" | "rejected" | "needs_changes",
    notes?: string,
  ) {
    return { id, status, notes };
  }
  async listAudit() {
    return [];
  }
  async mergeIdentities() {}
  async createGuide(input: any) {
    return input;
  }
  async updateCategory(id: string, input: any) {
    return { id, ...input };
  }
  async createScene(categoryId: string, input: any) {
    return { categoryId, ...input };
  }
  async updateScene(id: string, input: any) {
    return { id, ...input };
  }
  async deleteScene() {}
  async flagDuplicate(titleIdentityId: string, duplicateOfId: string) {
    return { titleIdentityId, duplicateOfId };
  }
}
