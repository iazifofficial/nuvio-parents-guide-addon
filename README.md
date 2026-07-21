# Nuvio Parents Guide

An open-source, provenance-aware parental content advisory API and Nuvio/Stremio-compatible addon. It contains no streams and does not alter playback sources.

Public beta: [install and configuration page](https://nuvio-parents-guide-addon.vercel.app/) · [manifest](https://nuvio-parents-guide-addon.vercel.app/manifest.json) · [API documentation](https://nuvio-parents-guide-addon.vercel.app/openapi.json)

The hosted service is operational. Display inside the official NuvioMobile app depends on acceptance and release of [NuvioMobile feature request #1601](https://github.com/NuvioMedia/NuvioMobile/issues/1601) and [draft PR #1599](https://github.com/NuvioMedia/NuvioMobile/pull/1599).

## What it provides

- Five normalized advisory categories with severity, concise scenes, timestamps, spoiler levels, verification state, and sources.
- Versioned Fastify API, PostgreSQL/Prisma persistence, OpenAPI document, rate-limited community submissions, and protected moderation UI.
- A standards-shaped Stremio manifest plus Nuvio's custom `/parentsguide/:type/:id.json` extension.
- Structured unavailable responses instead of invented data.

The standard Stremio addon protocol has no Parents Guide resource. The manifest's `meta` handler intentionally returns `{ "meta": null }`; Nuvio reads the custom API and stock Stremio clients remain unaffected.

## Local setup

```sh
cp .env.example .env
docker compose up -d db
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:7000/configure`, `http://localhost:7000/openapi.json`, or use:

```sh
curl http://localhost:7000/health
curl 'http://localhost:7000/api/v1/guide?imdbId=tt1234567&mediaType=movie'
curl http://localhost:7000/parentsguide/movie/tt1234567.json
curl -X POST http://localhost:7000/api/v1/submissions -H 'content-type: application/json' --data '{"identity":{"mediaType":"movie","title":"A title","imdbId":"tt1234567"},"category":"violence_gore","severity":"mild","description":"A concise, neutral description for moderator review."}'
```

The seed uses only a clearly labeled fictional demonstration record (`demo:fictional:lantern`).

## Install

During local development, paste `http://localhost:7000/manifest.json` into an addon-capable client or open `/configure`. For the public beta, paste `https://nuvio-parents-guide-addon.vercel.app/manifest.json`. The guide UI requires the accompanying NuvioMobile contribution.

## Quality commands

```sh
npm run format
npm run lint
npm run typecheck
npm test
npm run build
```

## Screenshots

Screenshots will be captured from a runnable Nuvio build before directory submission. Do not submit placeholder artwork or screenshots.

## Policies

See [PRIVACY.md](PRIVACY.md), [CONTENT_POLICY.md](CONTENT_POLICY.md), [CONTRIBUTING.md](CONTRIBUTING.md), and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Licensed AGPL-3.0-only.
