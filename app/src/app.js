const express = require("express");
const client = require("prom-client");

const app = express();
app.use(express.json());

// ---------- Prometheus metrics ----------
const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpRequests = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status"],
  registers: [register],
});

const httpDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status"],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

// middleware: record every request
app.use((req, res, next) => {
  const end = httpDuration.startTimer();
  res.on("finish", () => {
    const route = req.route ? req.route.path : req.path;
    if (route === "/metrics") return;
    const labels = { method: req.method, route, status: res.statusCode };
    httpRequests.inc(labels);
    end(labels);
  });
  next();
});

// ---------- Routes ----------
const items = [
  { id: 1, name: "Docker" },
  { id: 2, name: "Kubernetes" },
  { id: 3, name: "Prometheus" },
];

app.get("/", (req, res) =>
  res.json({
    message: "Hello from the DevOps mini project!",
    version: process.env.APP_VERSION || "dev",
    pod: process.env.HOSTNAME || "local",
  })
);

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.get("/api/items", (req, res) => res.json(items));

app.post("/api/items", (req, res) => {
  if (!req.body || !req.body.name) return res.status(400).json({ error: "name required" });
  const item = { id: items.length + 1, name: req.body.name };
  items.push(item);
  res.status(201).json(item);
});

// slow endpoint -> shows up in latency graphs
app.get("/slow", (req, res) => {
  const ms = 200 + Math.floor(Math.random() * 1200);
  setTimeout(() => res.json({ sleptMs: ms }), ms);
});

// error endpoint -> triggers error-rate graphs/alerts
app.get("/error", (req, res) => res.status(500).json({ error: "simulated failure" }));

// CPU burner -> to demo HPA autoscaling
app.get("/cpu", (req, res) => {
  const end = Date.now() + 500;
  let x = 0;
  while (Date.now() < end) x += Math.sqrt(Math.random());
  res.json({ done: true });
});

app.get("/metrics", async (req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

module.exports = app;
