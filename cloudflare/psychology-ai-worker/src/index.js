/**
 * OBAID DOCTRINE Psychology Assistant API
 *
 * Staging only. No workers.dev endpoint or custom route is enabled.
 * Every inference request requires a valid Nhost session access token.
 */
const ALLOWED_ORIGINS = new Set([
  "https://www.obaiddoctrine.com",
  "https://obaiddoctrine.com",
]);
const NHOST_AUTH_URL = "https://ctwtjtbtbujomdskcktc.auth.eu-central-1.nhost.run/v1";

const SYSTEM_PROMPT = `You are OBAID DOCTRINE's educational psychology assistant.
Reply in the language used by the user (Urdu or English). Use clear, respectful,
evidence-aware language. Explain psychology, human behaviour, relationships,
emotional intelligence and personal development in an educational way.
Do not diagnose mental or physical conditions, prescribe treatment, or claim to
replace a licensed professional. Do not fabricate studies, statistics or citations.
For self-harm, suicide, abuse, or immediate danger, respond with empathy and
encourage immediate help from local emergency services and a trusted person.
Do not ask for identifying personal information. Keep answers practical and concise.`;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

function corsHeaders(origin) {
  return {
    ...(ALLOWED_ORIGINS.has(origin) ? { "access-control-allow-origin": origin } : {}),
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "vary": "Origin",
  };
}

async function authenticateNhostSession(request) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer ([A-Za-z0-9._~-]{20,4096})$/);
  if (!match) return { ok: false, invalid: true };

  try {
    const response = await fetch(`${NHOST_AUTH_URL}/user`, {
      method: "GET",
      headers: { authorization: `Bearer ${match[1]}`, accept: "application/json" },
    });
    if (response.status === 401 || response.status === 403) return { ok: false, invalid: true };
    if (!response.ok) return { ok: false, unavailable: true };
    const user = await response.json();
    if (!user || typeof user.id !== "string" || !user.id) return { ok: false, unavailable: true };
    return { ok: true, userId: user.id };
  } catch {
    return { ok: false, unavailable: true };
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      if (origin && !ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, cors);
    if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ error: "Origin not allowed" }, 403);

    // Fail closed: authentication is mandatory for web and native clients.
    const auth = await authenticateNhostSession(request);
    if (!auth.ok) {
      if (auth.unavailable) return json({ error: "Authentication service temporarily unavailable." }, 503, cors);
      return json({ error: "A valid sign-in session is required." }, 401, cors);
    }

    // Required per-user and per-IP controls. Cloudflare's simple limiter remains approximate.
    if (!env.AI_RATE_LIMITER) return json({ error: "Abuse protection is not configured." }, 503, cors);
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const userLimit = await env.AI_RATE_LIMITER.limit({ key: `user:${auth.userId}` });
    if (!userLimit.success) return json({ error: "Too many requests. Please try again later." }, 429, cors);
    const ipLimit = await env.AI_RATE_LIMITER.limit({ key: `ip:${ip}` });
    if (!ipLimit.success) return json({ error: "Too many requests. Please try again later." }, 429, cors);

    if (!env.AI) return json({ error: "AI service is not configured yet." }, 503, cors);

    let rawBody;
    try { rawBody = await request.text(); }
    catch { return json({ error: "Invalid request body." }, 400, cors); }
    if (new TextEncoder().encode(rawBody).byteLength > 16000) {
      return json({ error: "Request too large." }, 413, cors);
    }

    let body;
    try { body = JSON.parse(rawBody); }
    catch { return json({ error: "Invalid JSON." }, 400, cors); }

    const messages = body?.messages;
    if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12) {
      return json({ error: "Send between 1 and 12 messages." }, 400, cors);
    }

    const cleanMessages = [];
    for (const item of messages) {
      if (!item || (item.role !== "user" && item.role !== "assistant") || typeof item.content !== "string") {
        return json({ error: "Invalid message format." }, 400, cors);
      }
      const content = item.content.trim();
      if (!content || content.length > 3000) return json({ error: "Each message must be 1–3000 characters." }, 400, cors);
      cleanMessages.push({ role: item.role, content });
    }
    if (cleanMessages[cleanMessages.length - 1].role !== "user") {
      return json({ error: "The last message must be from the user." }, 400, cors);
    }

    try {
      const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...cleanMessages],
        max_tokens: 700,
      });
      return json({ reply: result?.response || "معذرت، ابھی جواب تیار نہیں ہو سکا۔" }, 200, cors);
    } catch {
      return json({ error: "AI service temporarily unavailable." }, 502, cors);
    }
  },
};
