import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.signature";

function env({ authStatus = 200, limiter = true, ai = true } = {}) {
  const calls = { ai: 0, limits: [] };
  return {
    calls,
    AI_RATE_LIMITER: limiter ? { limit: async ({ key }) => { calls.limits.push(key); return { success: true }; } } : undefined,
    AI: ai ? { run: async () => { calls.ai += 1; return { response: "test reply" }; } } : undefined,
    authStatus,
  };
}

function request({ bearer = token, origin, body = { messages: [{ role: "user", content: "Hello" }] } = {}) {
  const headers = { "content-type": "application/json" };
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  if (origin) headers.origin = origin;
  return new Request("https://worker.test/", { method: "POST", headers, body: JSON.stringify(body) });
}

test("rejects missing bearer token before inference", async () => {
  const state = env();
  globalThis.fetch = async () => { throw new Error("should not fetch without token"); };
  const response = await worker.fetch(request({ bearer: "" }), state);
  assert.equal(response.status, 401);
  assert.equal(state.calls.ai, 0);
});

test("rejects invalid Nhost session before inference", async () => {
  const state = env();
  globalThis.fetch = async () => new Response("{}", { status: 401 });
  const response = await worker.fetch(request(), state);
  assert.equal(response.status, 401);
  assert.equal(state.calls.ai, 0);
});

test("fails closed when Nhost cannot verify the session", async () => {
  const state = env();
  globalThis.fetch = async () => new Response("{}", { status: 503 });
  const response = await worker.fetch(request(), state);
  assert.equal(response.status, 503);
  assert.equal(state.calls.ai, 0);
});

test("fails closed when rate limiting is not configured", async () => {
  const state = env({ limiter: false });
  globalThis.fetch = async () => Response.json({ id: "user-123" });
  const response = await worker.fetch(request(), state);
  assert.equal(response.status, 503);
  assert.equal(state.calls.ai, 0);
});

test("valid session can reach inference and is rate-limited by user and IP", async () => {
  const state = env();
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /\/user$/);
    assert.equal(init.headers.authorization, `Bearer ${token}`);
    return Response.json({ id: "user-123" });
  };
  const response = await worker.fetch(request(), state);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { reply: "test reply" });
  assert.equal(state.calls.ai, 1);
  assert.deepEqual(state.calls.limits, ["user:user-123", "ip:unknown"]);
});

test("rejects non-allowlisted browser origins", async () => {
  const state = env();
  globalThis.fetch = async () => { throw new Error("must reject before auth"); };
  const response = await worker.fetch(request({ origin: "https://evil.example" }), state);
  assert.equal(response.status, 403);
  assert.equal(state.calls.ai, 0);
});

test("rejects malformed message payload without inference", async () => {
  const state = env();
  globalThis.fetch = async () => Response.json({ id: "user-123" });
  const response = await worker.fetch(request({ body: { messages: [] } }), state);
  assert.equal(response.status, 400);
  assert.equal(state.calls.ai, 0);
});
