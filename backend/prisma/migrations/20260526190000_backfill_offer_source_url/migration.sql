-- Backfill source_url for existing WeLoveDevs-sourced offers ingested
-- before the source_url column existed. Uses a "company-title" slug to
-- match the public welovedevs.com URL pattern. Accent stripping uses
-- the unaccent extension when available; falls back to dropping any
-- non-ASCII letters via the [a-z0-9] character class either way.

CREATE EXTENSION IF NOT EXISTS unaccent;

UPDATE "Offer"
SET source_url = 'https://welovedevs.com/app/fr/jobs/' ||
  trim(both '-' from
    regexp_replace(
      lower(unaccent(company || ' ' || title)),
      '[^a-z0-9]+', '-', 'g'
    )
  )
WHERE source_url IS NULL
  AND source = 'welovedevs';
