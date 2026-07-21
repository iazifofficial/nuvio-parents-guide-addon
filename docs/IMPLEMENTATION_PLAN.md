# Nuvio Parents Guide implementation plan

## Discovered environment and architecture

- Host: macOS Darwin 27.0.0, arm64.
- Node.js 25.1.0 and npm 11.6.2 are available.
- Xcode 26.6 is installed. Java, Android SDK environment variables, and Docker CLI are unavailable.
- NuvioMobile is checked out on `cmp-rewrite` at tag `0.3.1`.
- NuvioMobile is Kotlin Multiplatform/Compose Multiplatform. Shared UI and data code live under `composeApp/src/commonMain`; platform storage lives in Android/iOS source sets.
- The details UI is `MetaDetailsScreen.kt`, a keyed `LazyColumn` assembled through `configuredMetaSectionItems`. `DetailAdditionalInfoSection` is the Movie/Series Details block and recommendation rails follow it.
- Metadata models preserve a primary `MetaDetails.id`; common identifiers are IMDb `tt...`, `tmdb:<number>`, and series/episode variants with season and episode suffixes. TMDB resolution is already available via `TmdbService`.
- Existing addon networking uses a multiplatform `httpRequestRaw` expect/actual API. Existing Stremio addon models consume standard resources only.
- A player-only parental-warning overlay currently uses a separate third-party IMDb-shaped API. This contribution does not expand or depend on it.

## Files expected to change

- New backend/addon project: server, Prisma schema/migration, public API and addon routes, moderation UI, tests, Docker/deployment assets, policy and contributor documents.
- NuvioMobile: new `features/parentsguide` models/repository/cache/UI, details-screen placement, generated runtime API configuration, English resources, tests, and PR documentation.
- No streaming, torrent, provider, or playback-source code will be changed.

## Addon protocol limitation

The published Stremio protocol recognizes catalog, meta, stream, subtitles, and addon-catalog resources; it has no standard `parentsGuide` resource. A fake manifest resource would not be portable. The manifest therefore stays standards-shaped and advertises no streaming capability, while Nuvio uses the documented extension route `/parentsguide/:type/:id.json` or the equivalent public API directly. Manual installation remains useful for discovery/configuration, but stock Stremio clients will not render the custom guide.

## Data flow

`MetaDetailsScreen` resolves only the current title identifiers and asks `ParentsGuideRepository`. The repository uses a TTL cache, then calls the versioned API. The backend resolves indexed title identities, serializes moderated guide/category/scene/source records, and returns an unavailable result when no record exists. Submissions enter a pending moderation queue and never appear publicly until approved.

## Identifier resolution

Prefer an IMDb ID present in the metadata ID. Otherwise use a TMDB ID present in the ID, then existing `TmdbService` mapping when available. Preserve media type and optional season/episode numbers. The API requires at least one recognized identifier and uses compound identity matching for episode-level lookup, with client-side series fallback labeled as general guidance.

## Source and provenance policy

Every published guide or scene must have a `SourceRecord`. Permitted source types are official ratings, licensed providers, community submissions, moderator entries, and licensed imported datasets. Public output omits submitter identity. Demo data is fictional and explicitly labeled; it is never returned for a real title identifier. Copying or scraping protected review services is prohibited.

## Testing plan

- Backend: formatting, lint, TypeScript, Vitest route/repository/security tests, Prisma schema validation, production build, and runtime smoke tests.
- Mobile: serialization, identifier mapping, cache behavior, repository outcomes, ordering/severity/spoiler state tests, shared Kotlin tests, Android debug build, and iOS simulator compilation where toolchains permit.
- Verification records exact pass/fail/block reasons; no unavailable build is reported as successful.

## Deployment plan

Provide a multi-stage production Dockerfile and Compose PostgreSQL setup. Production uses PostgreSQL, migrations via `prisma migrate deploy`, explicit CORS origins, HTTPS at the hosting proxy, persistent database storage, structured logs, health/readiness checks, backups, and secrets supplied only through environment variables.

## Addon submission plan

Publish source and a stable HTTPS deployment, verify `/manifest.json`, `/configure`, privacy/support URLs, screenshots, and manual install. Document only verified Nuvio and Stremio directory processes. If Nuvio has no documented directory intake, open a scoped upstream discussion/PR rather than inventing a portal. Stock Stremio incompatibility with the custom guide resource will be stated prominently.
