# DevOps Mini Project: CI/CD + Kubernetes + Monitoring

```
 git push ──► GitHub Actions ──► test ► build ► kind smoke-test ► push to GHCR ► (optional) deploy
                                                                     │
                                          Kubernetes (kind) ◄────────┘
                                          ├─ devops-demo ns : Node.js app (2 replicas, probes, HPA)
                                          └─ monitoring  ns : Prometheus ► Grafana dashboard + alerts
```

## Prerequisites
Docker Desktop, `kind`, `kubectl`, Node.js 20, `make` (Windows: use Git Bash or WSL), Git.

## Run everything (5 commands)
```bash
make test        # 1. run unit tests
make build       # 2. build Docker image devops-demo-app:local
make cluster     # 3. create local k8s cluster (kind)
make load        #    load image into the cluster
make deploy      # 4. deploy the app
make monitoring  # 5. deploy Prometheus + Grafana
```
(or just `make all` after `make test`)

## URLs
| What | URL |
|---|---|
| App | http://localhost:8080 |
| Metrics | http://localhost:8080/metrics |
| Prometheus | http://localhost:9090 (Status > Targets, Alerts) |
| Grafana | http://localhost:3000 (admin / admin) > Dashboards > DevOps > "DevOps Demo App" |

## Generate traffic and watch the dashboard
```bash
make load-test   # Ctrl+C to stop
```
Hits `/`, `/api/items`, `/slow` (latency) and `/error` (500s). After ~1 min you will see
request rate, 5xx %, p95 latency and CPU. Keep it running >1 min with errors to fire the
`HighErrorRate` alert (Prometheus > Alerts).

## Demo: self-healing & rolling update
```bash
kubectl -n devops-demo get pods
kubectl -n devops-demo delete pod <one-pod-name>     # k8s recreates it
kubectl -n devops-demo scale deployment devops-demo-app --replicas=4
# rolling update: change message in app/src/app.js, then
make build && make load && kubectl -n devops-demo rollout restart deployment/devops-demo-app
kubectl -n devops-demo rollout status deployment/devops-demo-app
kubectl -n devops-demo rollout undo deployment/devops-demo-app   # rollback
```

## Optional: autoscaling (HPA)
```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl -n kube-system patch deployment metrics-server --type=json \
  -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
kubectl apply -f k8s/hpa.yaml
# hit the CPU endpoint from several terminals:
while true; do curl -s localhost:8080/cpu >/dev/null; done
kubectl -n devops-demo get hpa -w
```

## Without Kubernetes (quick check)
```bash
docker compose up --build     # app :3000, Prometheus :9090
```

## CI/CD setup (GitHub)
1. Create a GitHub repo and push this folder:
   ```bash
   git init && git add . && git commit -m "initial"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
2. Open the **Actions** tab. Pipeline stages:
   - **test**: `npm ci` + Jest
   - **k8s-smoke-test**: builds image, spins up a kind cluster in CI, deploys, curls `/health` and `/metrics`
   - **publish**: pushes `ghcr.io/<you>/<repo>:<sha>` and `:latest` (main only)
   - **deploy**: only if you set variable `DEPLOY_ENABLED=true` and secret `KUBE_CONFIG`
     (`cat ~/.kube/config | base64 -w0`). Needs a cluster reachable from GitHub (cloud, not local kind).
     Also change the image in `k8s/deployment.yaml` or rely on `kubectl set image` (already done in the workflow).
3. Make GHCR package public (or add an imagePullSecret) if your cluster pulls it.

## Cleanup
```bash
make down
```

## Troubleshooting
- `ImagePullBackOff` locally: run `make load` after every `make build`.
- Port already in use: change `hostPort` values in `kind-config.yaml`, recreate cluster.
- Grafana empty: wait 1 min, run `make load-test`; check Prometheus > Status > Targets shows 2 pods UP.
- `make` missing on Windows: run the commands inside the Makefile manually.

## Structure
```
app/            Node.js + Express app, Prometheus metrics, Jest tests, Dockerfile
k8s/            Namespaces, Deployment, Service, HPA
monitoring/     Prometheus (config + alerts), Grafana (datasource + dashboard)
.github/        CI/CD workflow
Makefile        One-line commands for everything
```
