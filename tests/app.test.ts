import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadEnvironment } from "../src/config/env.js";
import { MemoryStore } from "./fixtures.js";

const environment = loadEnvironment({
  NODE_ENV: "test",
  PUBLIC_BASE_URL: "http://localhost:7000",
  CORS_ORIGINS: "http://localhost:7000",
  CONTACT_EMAIL: "test@example.org",
  SUBMISSION_RATE_LIMIT: "2",
  SUBMISSION_RATE_WINDOW: "1 hour",
  PARENTS_GUIDE_ADMIN_TOKEN: "12345678901234567890123456789012",
});

describe("parents guide API", () => {
  let store: MemoryStore;
  beforeEach(() => {
    store = new MemoryStore();
  });

  it("serves health and readiness", async () => {
    const app = await buildApp(environment, store);
    expect((await app.inject({ url: "/health" })).statusCode).toBe(200);
    expect((await app.inject({ url: "/ready" })).json()).toEqual({
      status: "ready",
    });
    await app.close();
  });

  it("publishes a protocol-shaped manifest with no streaming resource", async () => {
    const app = await buildApp(environment, store);
    const response = await app.inject({ url: "/manifest.json" });
    const manifest = response.json();
    expect(manifest).toMatchObject({
      id: "community.nuvio.parentsguide",
      name: "Nuvio Parents Guide",
      version: "1.0.0",
      logo: "http://localhost:7000/assets/parents-guide-logo.png",
      background: "http://localhost:7000/assets/parents-guide-background.png",
      types: ["movie", "series"],
      catalogs: [],
    });
    expect(
      manifest.resources.some(
        (resource: any) => resource === "stream" || resource.name === "stream",
      ),
    ).toBe(false);
    expect(await response.body).not.toContain("torrent");
    await app.close();
  });

  it.each([
    ["/api/v1/guide?imdbId=tt1234567&mediaType=movie", "tt1234567"],
    ["/api/v1/guide?tmdbId=12345&mediaType=movie", "tt1234567"],
  ])("looks up a guide", async (url, expected) => {
    const app = await buildApp(environment, store);
    const response = await app.inject({ url });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.identity.imdbId).toBe(expected);
    expect(body.data.guide.categories[0].scenes[0].startSeconds).toBe(862);
    expect(body.data.guide.sources[0].sourceName).toBe("Test fixture");
    await app.close();
  });

  it("returns structured unavailable data for a missing guide", async () => {
    const app = await buildApp(environment, store);
    const response = await app.inject({
      url: "/api/v1/guide?imdbId=tt9999999",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.guide.overallStatus).toBe("unavailable");
    await app.close();
  });

  it.each([
    "/api/v1/guide",
    "/api/v1/guide?imdbId=bad",
    "/api/v1/guide?tmdbId=-2",
  ])("rejects malformed identifiers", async (url) => {
    const app = await buildApp(environment, store);
    expect((await app.inject({ url })).statusCode).toBe(400);
    await app.close();
  });

  it("validates and sanitizes submissions", async () => {
    const app = await buildApp(environment, store);
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/submissions",
      payload: {
        identity: { mediaType: "movie", title: "Test", imdbId: "tt1234567" },
        category: "profanity",
        severity: "mild",
        description: "<script>alert(1)</script>A brief test-only description.",
      },
    });
    expect(response.statusCode).toBe(202);
    expect(store.submissions[0].description).toBe(
      "A brief test-only description.",
    );
    const bad = await app.inject({
      method: "POST",
      url: "/api/v1/submissions",
      payload: { category: "wrong", severity: "extreme", description: "short" },
    });
    expect(bad.statusCode).toBe(400);
    await app.close();
  });

  it("rate limits submissions", async () => {
    const app = await buildApp(environment, store);
    const payload = {
      identity: { mediaType: "movie", title: "Test", imdbId: "tt1234567" },
      category: "profanity",
      severity: "mild",
      description: "A sufficiently long test description.",
    };
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/submissions",
          payload,
        })
      ).statusCode,
    ).toBe(202);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/submissions",
          payload,
        })
      ).statusCode,
    ).toBe(202);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/submissions",
          payload,
        })
      ).statusCode,
    ).toBe(429);
    await app.close();
  });

  it("serves the custom Nuvio resource and a no-op standard meta resource", async () => {
    const app = await buildApp(environment, store);
    expect(
      (await app.inject({ url: "/parentsguide/movie/tt1234567.json" })).json()
        .data.guide.id,
    ).toBe("guide-1");
    expect(
      (await app.inject({ url: "/meta/movie/tt1234567.json" })).json(),
    ).toEqual({ meta: null });
    await app.close();
  });
});
