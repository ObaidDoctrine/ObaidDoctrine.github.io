# OBAID DOCTRINE Psychology AI Worker

This is an implementation scaffold only. It has **not** been deployed and does not yet serve the Android app.

## Before deployment
1. Create/enable a Workers AI binding named `AI` for this Worker.
2. Verify the selected model is available for the account and check current usage pricing/limits.
3. Add an edge rate limit and abuse protection before exposing the endpoint publicly. CORS is not authentication and does not protect native apps.
4. Configure a production app origin and review privacy/data-retention requirements.
5. Deploy to a staging URL and run bilingual safety, latency, and abuse tests.
6. Only then connect the Android app to the staging/production endpoint.

## API
`POST /` with JSON:
```json
{ "messages": [{ "role": "user", "content": "نفسیات کیا ہے؟" }] }
```

Success:
```json
{ "reply": "..." }
```

The Worker does not store conversation messages. The prompt is educational and does not provide diagnoses or treatment.
