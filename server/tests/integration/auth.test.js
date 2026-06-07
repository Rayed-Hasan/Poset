import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import app from "../../app.js";
import { supabase } from "../../supabaseClient.js";

describe("Auth middleware", () => {
  it("returns 401 when no Authorization header is provided", async () => {
    const res = await request(app).get("/api/workspaces");
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty("error");
  });

  it("returns 401 when Authorization header is malformed", async () => {
    const res = await request(app)
      .get("/api/workspaces")
      .set("Authorization", "NotBearer something");
    expect(res.status).toBe(401);
  });

  it("returns 401 when token is invalid", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
      data: { user: null },
      error: { message: "invalid token" },
    });

    const res = await request(app)
      .get("/api/workspaces")
      .set("Authorization", "Bearer invalid.jwt.token");

    expect(res.status).toBe(401);
  });
});

describe("Health checks", () => {
  it("GET /health/live returns 200", async () => {
    const res = await request(app).get("/health/live");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("live");
  });

  it("GET /health/metrics returns 200 with runtime metrics", async () => {
    // Prime request counters with at least one request before reading metrics.
    await request(app).get("/health/live");

    const res = await request(app).get("/health/metrics");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(typeof res.body?.metrics?.http?.requests_total).toBe("number");
    expect(res.body?.metrics?.http?.requests_total).toBeGreaterThan(0);
  });

  it("GET /health returns 200 with service info", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.service).toBe("poset API");
  });
});

describe("Waitlist endpoint", () => {
  it("returns 400 for invalid email", async () => {
    const res = await request(app)
      .post("/api/v1/public/waitlist")
      .send({ email: "not-an-email" });
    expect(res.status).toBe(400);
  });

  it("returns 200 for valid email", async () => {
    const res = await request(app)
      .post("/api/v1/public/waitlist")
      .send({ email: `test-${Date.now()}@example.com` });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

describe("API docs", () => {
  it("GET /api-docs.json returns OpenAPI specification", async () => {
    const res = await request(app).get("/api-docs.json");

    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.body.paths).toHaveProperty("/health/live");
  });

  it("GET /api-docs responds with Swagger UI endpoint", async () => {
    const res = await request(app).get("/api-docs");

    expect([200, 301, 302]).toContain(res.status);
    if (res.status === 200) {
      expect(res.text.toLowerCase()).toContain("swagger");
    }
  });
});
