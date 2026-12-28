# Public hosted mode

Open the HTTPS site. No login, account or personal access key is needed. With storage connected, press **Copy OBS URL** and paste the full link, including the fragment, into a Browser Source at 800 × 180. Replace links from older versions. Reloading the controller in the same browser restores the session.

## Hosting configuration

Use the repository root with package.json, public, api and vercel.json on Vercel. Use the Other preset and the supplied public output directory. The hosting operator connects an Upstash Redis instance with REST Pub/Sub. Only the following server-side environment variables are required.

- UPSTASH_REDIS_REST_URL is the HTTPS REST endpoint.
- UPSTASH_REDIS_REST_TOKEN is the write-capable REST token.

If the integration uses other names, map the two values above in Vercel settings. Keep these values out of public files and use separate databases for untrusted previews. Redeploy after changing settings. Public visitors need access to the site and API. With no Redis settings, scoring works as a local browser draft only and hosted OBS sync is disabled. A draft is not uploaded automatically when Redis becomes available. Local Node mode is independent of Redis.

## Session behaviour

The server creates a random match ID and a separate random write secret in a Secure, HttpOnly, SameSite=Strict, host-only cookie. One browser profile controls one match per domain. Multiple tabs share the cookie, so use one controlling tab. Separate profiles start independent matches. Clearing cookies loses control of the existing match. No account recovery exists. The read-only viewer link uses a separate derived capability in its fragment. The overlay omits cookies from API requests. Anyone with this URL can view the match. Keep it private. Reset clears the scoreboard without rotating its URL.

Access expires after 24 hours without a controller visit or successful write. Uploaded crests are included in snapshots which expire 24 hours after the last write. Redis stores capability digests. The server limits snapshots to 1.1 MB and enforces per-minute limits of 240 requests per IP, 15 new matches per IP, 120 updates per match and 40 viewer connections per match. Monitor quotas and apply provider firewall limits for public traffic. Browser cookies must be enabled. Same-browser cookies are private to that host, so use one consistent domain.

The viewer receives Redis Pub/Sub changes through bounded streams. It reconnects after about 47 seconds and reads the latest snapshot. Keep both clocks synchronized. Verify a goal and refresh across at least one reconnect before streaming. HTTP 503 indicates missing storage settings. HTTP 429 means a rate limit was reached.

[Upstash Vercel integration](https://upstash.com/docs/redis/howto/vercelintegration) · [Redis REST Pub/Sub](https://upstash.com/docs/redis/features/restapi) · [Vercel function limits](https://vercel.com/docs/functions/limitations)
