#!/usr/bin/env bash
# Generates traffic so the Grafana dashboard has data. Press Ctrl+C to stop.
URL=${1:-http://localhost:8080}
echo "Sending traffic to $URL ... (Ctrl+C to stop)"
while true; do
  curl -s "$URL/"              > /dev/null
  curl -s "$URL/api/items"     > /dev/null
  curl -s "$URL/slow"          > /dev/null &
  [ $((RANDOM % 5)) -eq 0 ] && curl -s "$URL/error" > /dev/null
  sleep 0.2
done
