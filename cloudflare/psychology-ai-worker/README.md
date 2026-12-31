# OBAID DOCTRINE Psychology AI Worker

## Current staging state

A Worker script named `obaid-doctrine-psychology-ai-staging` has been uploaded to Cloudflare and versioned.

- Model binding: `@cf/zai-org/glm-4.7-flash` (catalog visibility was checked; no inference request has been made).
- AI binding: `AI`.
- Rate limiter: `AI_RATE_LIMITER`; configured for 10 events per 60 seconds per key. Cloudflare's simple limiter is approximate and location-local.
- `workers.dev`: disabled.
- Preview URLs: disabled.
- Custom routes/domains: none configured.
- No production app traffic is routed to this Worker.
- No model inference or paid AI usage has been triggered.

The endpoint remains intentionally unreachable from the public internet. Repository changes do not publish or route traffic to the Worker.

## Authentication and request protection

Every POST request must include a Nhost session access token:

`Authorization: Bearer <Nhost session access token>`

The Worker validates the token by calling the Nhost Auth `GET /user` endpoint over HTTPS. It does not trust a user ID supplied by the client, decode an unverified JWT, or treat CORS as authentication. Invalid/missing tokens receive 401; Nhost verification outages fail closed with 503.

Rate limiting is applied separately to the authenticated Nhost user ID and client IP. This is an additional abuse control, not a substitute for authentication. The binding must be present; if it is missing, requests are rejected before inference.

Official Nhost reference: https://docs.nhost.io/reference/auth/get-user

## Pricing and limits checked

Cloudflare's Workers AI pricing and model availability must be rechecked in the account dashboard immediately before enabling inference. No AI inference has been called during this staging work. Workers AI free allocations and paid overages depend on the account plan and current pricing; do not assume a zero-cost production workload.

## API contract

`POST /` with a valid Nhost bearer token and JSON:

```json
{ "messages": [{ "role": "user", "content": "نفسیات کیا ہے؟" }] }
```

Success:

```json
{ "reply": "..." }
```

The Worker does not persist conversation messages. The system prompt is educational and avoids diagnoses or treatment claims. Input is limited to 1–12 messages, 3,000 characters per message, and a 16 KB declared request body.

## Remaining production gates

1. Add automated tests for missing, invalid, expired, and valid Nhost sessions; authentication-service outage; limiter absence; malformed payloads; and AI failure.
2. Add authenticated Android UI flow so a user can sign in before using AI; guest browsing remains available.
3. Verify token refresh behaviour and ensure the app sends only the short-lived access token, never the refresh token.
4. Add monitoring/alerts and confirm abuse thresholds against expected usage.
5. Recheck account pricing, quotas, and model availability immediately before controlled inference testing.
6. Run Urdu/English quality, prompt-injection, safety, latency, and privacy tests in a controlled private test.
7. Obtain explicit approval before enabling public production traffic or paid inference.

No public route, Play Store release, or paid inference is authorized by these code changes.
