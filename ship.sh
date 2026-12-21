#!/bin/sh
set -e
cd /workspace/vloghub
node build.mjs
node deploy.mjs blindtechhub-vlog site > /tmp/dep.json 2>&1
DID=$(grep -o 'dpl_[A-Za-z0-9]*' /tmp/dep.json | head -1)
echo "deploy $DID"
VT=$(cat /home/sandbox/.vault/vercel-token-blind-tech-hub-team-92c496/password | tr -d '\n')
TEAM=team_PoalyLVf7bGhP4Z3unSWSVKM
curl -s -X POST -H "Authorization: Bearer $VT" -H "Content-Type: application/json" \
  "https://api.vercel.com/v2/deployments/$DID/aliases?teamId=$TEAM" -d '{"alias":"blindtechhub-vlog.vercel.app"}' | jq -c '{alias}'
GT=$(cat /home/sandbox/.vault/github-token-2ddc96/password | tr -d '\n')
git add -A
git commit -qm "Rebuild page" || true
git push -q "https://x-access-token:$GT@github.com/Blind-tech-hub/vlog-hub.git" main
echo shipped
