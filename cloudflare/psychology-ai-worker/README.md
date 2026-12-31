# OBAID DOCTRINE Psychology AI Worker

## Current staging state

A Worker script named `obaid-doctrine-psychology-ai-staging` has been uploaded to the Cloudflare account and versioned.

- Model binding: `@cf/zai-org/glm-4.7-flash` (catalog visibility verified for this account; no inference request has been made).
- AI binding: `AI`.
- Rate limiter: `AI_RATE_LIMITER`, 10 requests per 60 seconds per client IP, approximate and location-local.
- `workers.dev`: disabled.
- Preview URLs: disabled.
- Custom routes/domains: none configured.
- No production app traffic is routed to this Worker.
- No model inference or paid AI usage was triggered during deployment.

The endpoint is intentionally not publicly reachable yet. Do not enable a public route until the app's client authentication/attestation and abuse controls have been reviewed.

## Pricing and limits checked

Cloudflare's Workers AI pricing documentation currently states a 10,000-Neuron daily free allocation, with additional usage on Workers Paid billed at $0.011 per 1,000 Neurons. The selected model catalog lists $0.0605 per million input tokens and $0.40 per million output tokens. Actual billing/availability must be rechecked in the Cloudflare dashboard before enabling inference. Worker requests also have their own Workers plan limits.

## Security notes

The IP-based limiter is a temporary baseline, not a strong identity system. Mobile carrier NAT and VPNs can cause users to share IP addresses. Cloudflare documents these limits as approximate and local to each Cloudflare location. Before production, add a short-lived signed app session or platform attestation and consider stricter centralized abuse controls. CORS is not authentication, especially for native mobile clients.

## API contract

`POST /` with JSON:
```json
{ "messages": [{ "role": "user", "content": "نفسیات کیا ہے؟" }] }
```

Success:
```json
{ "reply": "..." }
```

The Worker does not persist conversation messages. Its system prompt is educational and avoids diagnoses or treatment claims.

## Next steps before production

1. Review Cloudflare billing and usage limits in the account dashboard.
2. Implement and test signed app sessions / app attestation.
3. Add abuse monitoring and a stricter rate-limit strategy.
4. Test Urdu and English responses, prompt injection, safety cases, and latency in a controlled private test.
5. Connect the Android app only after the staging endpoint is deliberately made reachable for approved testers.
6. Obtain explicit approval before enabling public production traffic or paid usage.
