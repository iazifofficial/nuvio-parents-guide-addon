import { z } from "zod";

const schema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    HOST: z.string().default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65535).default(7000),
    DATABASE_URL: z
      .string()
      .min(1)
      .default(
        "postgresql://parentsguide:parentsguide@localhost:5432/parentsguide",
      ),
    CORS_ORIGINS: z.string().default("http://localhost:7000"),
    PUBLIC_BASE_URL: z.string().url().default("http://localhost:7000"),
    PARENTS_GUIDE_ADMIN_TOKEN: z.string().min(32).optional(),
    CONTACT_EMAIL: z.string().email().default("parents-guide@example.org"),
    LOG_LEVEL: z.string().default("info"),
    SUBMISSION_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
    SUBMISSION_RATE_WINDOW: z.string().default("1 hour"),
    REQUEST_BODY_LIMIT_BYTES: z.coerce
      .number()
      .int()
      .min(1024)
      .max(1_048_576)
      .default(32768),
    ADDON_LOGO_URL: z.string().url().optional(),
    ADDON_BACKGROUND_URL: z.string().url().optional(),
  })
  .transform((environment) => {
    const publicBaseUrl = environment.PUBLIC_BASE_URL.replace(/\/$/, "");
    return {
      ...environment,
      ADDON_LOGO_URL:
        environment.ADDON_LOGO_URL ??
        `${publicBaseUrl}/assets/parents-guide-logo.png`,
      ADDON_BACKGROUND_URL:
        environment.ADDON_BACKGROUND_URL ??
        `${publicBaseUrl}/assets/parents-guide-background.png`,
    };
  });

export type Environment = z.infer<typeof schema>;

export function loadEnvironment(
  input: NodeJS.ProcessEnv = process.env,
): Environment {
  return schema.parse(input);
}
