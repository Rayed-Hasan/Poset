// =============================================================================
// Quick smoke test — run after migrations are done
// Usage: node tests/smoke.js
// =============================================================================

import dotenv from "dotenv";
dotenv.config();

const BASE = "http://localhost:5000";

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ ${name}`);
  } catch (err) {
    console.log(`  ❌ ${name} — ${err.message}`);
  }
}

async function run() {
  console.log("\n🧪 Velora Phase 1 — Smoke Tests\n");

  // 1. Health check
  await test("GET / returns 200 OK", async () => {
    const res = await fetch(`${BASE}/`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const data = await res.json();
    if (data.status !== "ok") throw new Error(`Expected status "ok", got "${data.status}"`);
  });

  // 2. Auth protection — workspaces
  await test("GET /api/workspaces returns 401 without auth", async () => {
    const res = await fetch(`${BASE}/api/workspaces`);
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  // 3. Auth protection — bots
  await test("GET /api/bots returns 401 without auth", async () => {
    const res = await fetch(`${BASE}/api/bots`);
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  // 4. Auth protection — message
  await test("POST /api/message returns 401 without auth", async () => {
    const res = await fetch(`${BASE}/api/message`, { method: "POST" });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  // 5. Widget endpoint requires API key
  await test("POST /api/message/widget returns 401 without bot API key", async () => {
    const res = await fetch(`${BASE}/api/message/widget`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "hello", visitor_id: "test" }),
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  // 6. 404 handler
  await test("GET /api/nonexistent returns 404", async () => {
    const res = await fetch(`${BASE}/api/nonexistent`);
    if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`);
  });

  // 7. Validation — POST workspace with empty body (after auth, so expect 401 first)
  await test("POST /api/workspaces with bad auth returns 401", async () => {
    const res = await fetch(`${BASE}/api/workspaces`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer fake-token-123",
      },
      body: JSON.stringify({ name: "Test", slug: "test" }),
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  // 8. Knowledge — auth protected (new route: /upload)
  await test("POST /api/knowledge/upload returns 401 without auth", async () => {
    const res = await fetch(`${BASE}/api/knowledge/upload`, { method: "POST" });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  console.log("\n✅ All smoke tests complete!\n");
}

run().catch(console.error);
