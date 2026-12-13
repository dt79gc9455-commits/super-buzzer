#!/usr/bin/env bash
# Rend le jeu jouable depuis n'importe où (Wi-Fi ou 4G) via un tunnel Cloudflare gratuit.
# Prérequis : Node 20+ et cloudflared  (macOS : brew install cloudflared · Windows : winget install cloudflare.cloudflared)
set -e
[ -d node_modules ] || npm install --omit=dev
PORT=${PORT:-8080} node server/index.js &
SERVER=$!
trap "kill $SERVER 2>/dev/null" EXIT
sleep 2
echo "Ouvre l'adresse https://….trycloudflare.com affichée ci-dessous sur tous les téléphones :"
cloudflared tunnel --url http://localhost:${PORT:-8080}
