# Public hosted mode

Open the HTTPS site. No login, account or personal access key is needed. With storage connected, press **Copy OBS URL** and paste the full link, including the fragment, into a Browser Source at 800 × 180. Replace links from older versions. Reloading the controller in the same browser restores the session.

## Default mode — temporary Vercel sync
Deploy the repository root with the supplied vercel.json. All state requests run in iad1. With neither Redis variable configured the Node function uses @vercel/functions Runtime Cache. The website checks a write and a separate read before enabling the copy button. A cookie with a 24-hour sliding lifetime controls the session. A private read-only fragment powers the OBS link. Use one controlling tab per browser profile. Never publish viewer links or include sensitive material in team names or crests.

The cache uses a project- and environment-specific namespace. A random HttpOnly writer cookie determines the match ID and an independent viewer capability. Cache keys are derived from the match and viewer capability. Neither credential is saved as cache data. Only public match graphics and transient versions are stored. Cache storage is shared within a Hobby team and is unsuitable for confidential data.

The latest scoreboard is retained for up to four hours per update. The viewer checks the revision every 1.25 seconds during play and backs off to 3.2 seconds when paused. The timer runs locally between updates. Large uploaded graphics are read only on a revision change. Keep device clocks synchronized. A hidden viewer suspends polling. After 30 minutes without a change while paused or four hours running without an update, refresh the OBS browser source to resume. The controller checks for eviction every minute when visible and active. If the cache entry is missing it can restore the same match using its cookie and browser-local draft. An expired or deleted cookie means a new session and a new OBS link. Browser drafts are retained locally until site data is cleared.

If the overlay loses contact it backs off, hides stale output and eventually stops. Click Retry sync, then refresh OBS and recopy the link if the session changed. The hosted mode fails closed if the runtime provider is absent, a write cannot be confirmed, or cookies are blocked. Local scoring remains available. Cache limits, platform incidents, browser throttling and evictions can delay or stop updates. There is no durability guarantee. Use local Node mode when necessary.

Requests are bounded at 850,000 bytes per cache snapshot. Temporary mode has best-effort per-instance limits per minute of 300 requests per IP, 12 new sessions per IP and 90 controller requests per match. The paid-plan-independent Hobby allowance is shared across the team. Check [Runtime Cache](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#getcache) and [pricing](https://vercel.com/docs/pricing) before high-volume use. Do not purge the team cache to reset a match.

## Optional Upstash configuration
Use the repository root with package.json, public, api and vercel.json on Vercel. Use the Other preset and the supplied public output directory. The hosting operator connects an Upstash Redis instance with REST Pub/Sub. Only the following server-side environment variables are required.

- UPSTASH_REDIS_REST_URL is the HTTPS REST endpoint.
- UPSTASH_REDIS_REST_TOKEN is the write-capable REST token.

If the integration uses other names, map the two values above in Vercel settings. Keep these values out of public files and use separate databases for untrusted previews. Redeploy after changing settings. Public visitors need access to the site and API. With only one Redis variable set, the server reports a configuration error. Changing storage modes requires copying a fresh OBS link. Local Node mode is independent of Redis.

## Optional Redis session behaviour

The server creates a random match ID and a separate random write secret in a Secure, HttpOnly, SameSite=Strict, host-only cookie. One browser profile controls one match per domain. Multiple tabs share the cookie, so use one controlling tab. Separate profiles start independent matches. Clearing cookies loses control of the existing match. No account recovery exists. The read-only viewer link uses a separate derived capability in its fragment. The overlay omits cookies from API requests. Anyone with this URL can view the match. Keep it private. Reset clears the scoreboard without rotating its URL.

Access expires after 24 hours without a controller visit or successful write. Uploaded crests are included in snapshots which expire 24 hours after the last write. Redis stores capability digests. The server limits snapshots to 1.1 MB and enforces per-minute limits of 240 requests per IP, 15 new matches per IP, 120 updates per match and 40 viewer connections per match. Monitor quotas and apply provider firewall limits for public traffic. Browser cookies must be enabled. Same-browser cookies are private to that host, so use one consistent domain.

The viewer receives Redis Pub/Sub changes through bounded streams. It reconnects after about 47 seconds and reads the latest snapshot. Keep both clocks synchronized. Verify a goal and refresh across at least one reconnect before streaming. HTTP 503 indicates missing storage settings. HTTP 429 means a rate limit was reached.

[Upstash Vercel integration](https://upstash.com/docs/redis/howto/vercelintegration) · [Redis REST Pub/Sub](https://upstash.com/docs/redis/features/restapi) · [Vercel function limits](https://vercel.com/docs/functions/limitations)
