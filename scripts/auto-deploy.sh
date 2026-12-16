#!/bin/bash
set -euo pipefail

export GIT_TERMINAL_PROMPT=0
cd /opt/devops-platform

REMOTE_SHA=$(git ls-remote origin refs/heads/main | cut -f1)
DEPLOYED_FILE=/var/lib/devops-platform/deployed-sha
DEPLOYED_SHA=$(cat "$DEPLOYED_FILE" 2>/dev/null || true)

if [ -z "$REMOTE_SHA" ]; then
    echo "Could not find GitHub main branch."
    exit 1
fi

if [ "$REMOTE_SHA" = "$DEPLOYED_SHA" ]; then
    echo "Already up to date. No deployment needed."
    exit 0
fi

echo "New commit detected: $REMOTE_SHA"
echo "Checking GitHub Actions CI status..."

API="https://api.github.com/repos/khizarArshad0/devOps-platform/actions/workflows/ci.yml/runs"

RESPONSE=$(curl -fsSL --max-time 20 \
    -H "Accept: application/vnd.github+json" \
    "$API?branch=main&event=push&head_sha=$REMOTE_SHA&status=success")

if printf '%s' "$RESPONSE" | python3 -c '
import json, sys
sha = sys.argv[1]
data = json.load(sys.stdin)
runs = data.get("workflow_runs", [])
sys.exit(0 if any(
    r.get("head_sha") == sha and
    r.get("conclusion") == "success" and
    r.get("event") == "push"
    for r in runs
) else 1)
' "$REMOTE_SHA"; then
    echo "CI passed. Deploying..."
    ./scripts/deploy.sh
    install -d -m 700 /var/lib/devops-platform
    git rev-parse HEAD > "$DEPLOYED_FILE"
else
    echo "CI has not passed yet. Skipping deployment."
fi
