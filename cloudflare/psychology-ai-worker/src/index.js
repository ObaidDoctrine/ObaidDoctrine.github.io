/**
 * OBAID DOCTRINE Psychology Assistant API
 *
 * Staging deployment only. No workers.dev endpoint or custom route is enabled.
 * Keep this endpoint behind a rate limiter / Turnstile or authenticated app gateway
 * before enabling public traffic. Do not put Cloudflare credentials in the mobile app.
 */
const ALLOWED_ORIGINS = new Set([
  "https://www.obaiddoctrine.com",
  "https://obaiddoctrine.com",
]);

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
  const allowed = ALLOWED_ORIGINS.has(origin);
  return {
    "access-control-allow-origin": allowed ? origin : "https://www.obaiddoctrine.com",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "vary": "Origin",
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405, cors);
    }
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return json({ error: "Origin not allowed" }, 403);
    }
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    if (env.AI_RATE_LIMITER) {
      const { success } = await env.AI_RATE_LIMITER.limit({ key: ip });
      if (!success) return json({ error: "Too many requests. Please try again later." }, 429, cors);
    }

    if (!env.AI) {
      return json({ error: "AI service is not configured yet." }, 503, cors);
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 16000) return json({ error: "Request too large." }, 413, cors);

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Invalid JSON." }, 400, cors); }

    const messages = body?.messages;
    if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12) {
      return json({ error: "Send between 1 and 12 messages." }, 400, cors);
    }

    const cleanMessages = [];
    for (const item of messages) {
      if (!item || item.role !== "user" && item.role !== "assistant" || typeof item.content !== "string") {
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
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...cleanMessages,
        ],
        max_tokens: 700,
      });
      return json({ reply: result?.response || "معذرت، ابھی جواب تیار نہیں ہو سکا۔" }, 200, cors);
    } catch {
      return json({ error: "AI service temporarily unavailable." }, 502, cors);
    }
  },
};
