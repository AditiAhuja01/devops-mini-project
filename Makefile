IMAGE ?= devops-demo-app:local
CLUSTER ?= devops

.PHONY: test build cluster load deploy monitoring all status load-test down

test:
	cd app && npm ci && npm test

build:
	docker build -t $(IMAGE) ./app

cluster:
	kind create cluster --name $(CLUSTER) --config kind-config.yaml

load:
	kind load docker-image $(IMAGE) --name $(CLUSTER)

deploy:
	kubectl apply -f k8s/00-namespace.yaml
	kubectl apply -f k8s/deployment.yaml -f k8s/service.yaml
	kubectl -n devops-demo rollout status deployment/devops-demo-app --timeout=120s

monitoring:
	kubectl apply -f k8s/00-namespace.yaml
	kubectl -n monitoring create configmap grafana-dashboards \
	  --from-file=monitoring/grafana/dashboards/app-dashboard.json \
	  --dry-run=client -o yaml | kubectl apply -f -
	kubectl apply -f monitoring/prometheus.yaml -f monitoring/grafana/grafana.yaml
	kubectl -n monitoring rollout status deployment/prometheus --timeout=120s
	kubectl -n monitoring rollout status deployment/grafana --timeout=120s

all: build cluster load deploy monitoring

status:
	kubectl get pods -A | grep -E "devops-demo|monitoring"

load-test:
	bash scripts/load-test.sh

down:
	kind delete cluster --name $(CLUSTER)
