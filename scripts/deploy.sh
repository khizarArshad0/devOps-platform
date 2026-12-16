#!/bin/bash

set -euo pipefail

PROJECT="/opt/devops-platform"

cd "$PROJECT"

echo "Step 1: Downloading latest code from GitHub..."
git pull --ff-only origin main

echo "Step 2: Validating Docker Compose..."
docker compose config --quiet

echo "Step 3: Building updated Docker image..."
docker build \
    -t devops-platform-app:latest \
    -f docker/Dockerfile \
    ./app

echo "Step 4: Deploying updated application..."
docker compose up -d --no-deps --force-recreate app

echo "Step 5: Checking application health..."

for attempt in 1 2 3 4 5; do
    if curl -fsS --max-time 3 \
        http://127.0.0.1:4001/health > /dev/null; then
        echo "Deployment completed successfully!"
        exit 0
    fi
    sleep 2
done

echo "Deployment failed: application health check unsuccessful."
exit 1
