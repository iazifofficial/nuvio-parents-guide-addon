import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

await db.titleIdentity.upsert({
  where: { id: "demo-title-fictional" },
  update: {},
  create: {
    id: "demo-title-fictional",
    mediaType: "movie",
    title: "The Lantern Beyond the Hill (FICTIONAL DEMO)",
    releaseYear: 2099,
    stremioId: "demo:fictional:lantern",
    guides: {
      create: {
        id: "demo-guide-fictional",
        overallStatus: "available",
        overallSummary:
          "FICTIONAL DEMO DATA — contains mild fantasy peril and no other notable content.",
        editionLabel: "Fictional demonstration record; not factual",
        categories: {
          create: [
            {
              category: "sex_nudity",
              severity: "none",
              summary: "FICTIONAL DEMO: no content recorded.",
            },
            {
              category: "violence_gore",
              severity: "mild",
              summary: "FICTIONAL DEMO: brief non-graphic fantasy peril.",
              scenes: {
                create: [
                  {
                    description:
                      "FICTIONAL DEMO: a shadow chases the characters without injury.",
                    spoilerLevel: "minor",
                    verificationStatus: "moderator_verified",
                  },
                ],
              },
            },
            {
              category: "profanity",
              severity: "none",
              summary: "FICTIONAL DEMO: no content recorded.",
            },
            {
              category: "alcohol_drugs_smoking",
              severity: "none",
              summary: "FICTIONAL DEMO: no content recorded.",
            },
            {
              category: "frightening_intense",
              severity: "mild",
              summary: "FICTIONAL DEMO: a short suspense sequence.",
            },
          ],
        },
        sources: {
          create: {
            sourceType: "moderator_entry",
            sourceName: "Nuvio Parents Guide fictional demonstration",
            attributionText: "FICTIONAL DEMO DATA — for development only",
          },
        },
      },
    },
  },
});

await db.$disconnect();
