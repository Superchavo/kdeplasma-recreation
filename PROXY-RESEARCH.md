# Proxy research and Google test

## Selected candidate
Scramjet: https://github.com/MercuryWorkshop/scramjet
- Maintained, not archived; repository showed activity on 2026-12-11.
- Rewrites HTML, CSS, JavaScript, and requests, unlike X-Frame-Anywhere’s HTML-only reflection.
- Lists Google as supported upstream. That is an upstream claim, not a local test result.
- Ultraviolet's archived repository identifies Scramjet as its successor.
- Requires a service worker and transport/relay (the official playground used a Wisp transport).
- License: AGPL-3.0-only. No Scramjet source or bundles are shipped here.

## Actual tests in this session
1. Existing public CORS proxy candidates, requested Google homepage from the tool environment:
   - AllOrigins: timed out at 13 seconds.
   - CodeTabs: HTTP 521.
   - cors.lol: HTTP 401.
   - corsproxy.io: HTTP 401.
2. Browser test of the official Scramjet playground embedded in /proxy-test.html:
   - https://scramjet.mercurywork.shop/ failed with net::ERR_BLOCKED_BY_CLIENT.
   - Browser snapshot and screenshot confirmed an empty frame; iframe load did NOT prove success.
   - Therefore Google through Scramjet was NOT verified in this environment.
3. Separate Google-only server-side fallback test:
   - GET /api/google-test was tested against the actual project backend as an anonymous visitor.
   - Google returned HTTP 302 to https://www.google.com/sorry/index, its automated-traffic check.
   - The endpoint reports this as a 502 with an explicit explanation instead of displaying a fake Google page.
   - A Python-tool request to Google returned HTTP 200, but that runs in a different environment and is NOT evidence that the project backend or embedded browser works.

## Saved test page
/proxy-test.html runs the Google-only fallback live and shows the actual outcome. /api/google-test only forwards to hardcoded Google homepage/search endpoints, never arbitrary URLs. It does not forward visitor cookies, follow redirects, or store search queries. Returned HTML is displayed without upstream scripts in an opaque-origin sandbox. A parent-controlled bridge handles only Google GET searches.

This is an experiment, not a replacement for Firefox's current proxy. The main desktop and Firefox proxy remain unchanged. No service worker was added to the project, and no success is claimed for Google through Scramjet.
