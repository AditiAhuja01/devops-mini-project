const request = require("supertest");
const app = require("../src/app");

describe("API", () => {
  test("GET / returns greeting", async () => {
    const res = await request(app).get("/");
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/DevOps/);
  });

  test("GET /health returns ok", async () => {
    const res = await request(app).get("/health");
    expect(res.body.status).toBe("ok");
  });

  test("GET /api/items returns list", async () => {
    const res = await request(app).get("/api/items");
    expect(Array.isArray(res.body)).toBe(true);
  });

  test("POST /api/items validates input", async () => {
    const res = await request(app).post("/api/items").send({});
    expect(res.statusCode).toBe(400);
  });

  test("POST /api/items creates item", async () => {
    const res = await request(app).post("/api/items").send({ name: "Grafana" });
    expect(res.statusCode).toBe(201);
    expect(res.body.name).toBe("Grafana");
  });

  test("GET /metrics exposes prometheus metrics", async () => {
    await request(app).get("/");
    const res = await request(app).get("/metrics");
    expect(res.text).toContain("http_requests_total");
  });
});
