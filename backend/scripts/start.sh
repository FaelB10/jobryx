#!/bin/sh
set -e

echo "→ Applying database migrations…"
npx prisma migrate deploy

echo "→ Seeding database (idempotent)…"
node dist/seed.js || echo "⚠ Seed step failed, continuing anyway"

echo "→ Starting backend on port ${PORT:-3000}…"
exec node dist/index.js
