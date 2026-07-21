import "fastify";

declare module "fastify" {
  interface FastifyInstance {
    config: {
      publicBaseUrl: string;
      contactEmail: string;
      logoUrl: string;
      backgroundUrl: string;
      submissionRateLimit: number;
      submissionRateWindow: string;
      adminToken?: string;
    };
  }
}
