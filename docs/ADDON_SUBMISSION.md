# Addon submission

## Protocol findings

The published Stremio v3 protocol recognizes catalog, meta, stream, subtitles, and addon-catalog resources. It does not define `parentsGuide`. This addon therefore exposes a harmless no-op `meta` handler for manifest validity and a documented Nuvio extension at `/parentsguide/:type/:id.json`. Stock Stremio clients install the manifest but do not render the guide.

The former GitHub community list was archived on 6 November 2025 and directs publishers to [stremio-addons.net](https://stremio-addons.net/). Its current documentation says to submit the unconfigured base manifest URL, never a URL containing user/API-key configuration. A verified official Nuvio addon-directory submission portal was not found. Nuvio integration should be proposed through the [NuvioMobile repository](https://github.com/NuvioMedia/NuvioMobile) issue/discussion/PR flow and users can manually install the manifest URL.

## Listing data

- Name: Nuvio Parents Guide
- Addon ID: `community.nuvio.parentsguide`
- Version: `1.0.0`
- Short description: Detailed parental content advisories for movies and series.
- Long description: Review sex and nudity, violence, profanity, substance use and frightening content before watching. Expand each category to view available scene-level information, severity ratings and source details. Information may vary by release version and is continuously improved through moderated contributions.
- Tags: metadata, parental-guide, family, content-advisory, movies, series
- Manifest: `https://HOST/manifest.json`
- Configuration: `https://HOST/configure`
- Privacy: `https://HOST/PRIVACY.md` (or a hosted rendered policy page)
- Source/support: public repository and issue tracker URLs selected by the maintainer
- Contact: a monitored role address
- Logo: HTTPS PNG, monochrome-friendly, 256×256
- Background: HTTPS PNG/JPEG, at least 1024×786

The listing must not claim affiliation with Nuvio, Stremio, IMDb, TMDB, Common Sense Media, or any other provider.

## Checklist and process

1. Deploy source and database; migrate; set HTTPS, stable artwork, contact, privacy, support, and source URLs.
2. Test manifest JSON, CORS, configuration, guide lookup, unavailable behavior, submissions, moderation, and uptime externally.
3. Capture mobile screenshots: collapsed, categories expanded, scene expanded, partial, unavailable, dark/light, and accessibility text.
4. Submit the base `https://HOST/manifest.json` through [stremio-addons.net](https://stremio-addons.net/); do not submit an encoded configuration URL.
5. Open an upstream NuvioMobile issue/discussion and then the prepared scoped PR. State the custom-resource limitation and privacy behavior.
6. Until directory acceptance, users manually install `https://HOST/manifest.json`; the native feature may use the configured API endpoint directly.
