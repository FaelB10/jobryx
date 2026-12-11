-- The previous backfill built /app/fr/jobs/<company-title> URLs, but
-- welovedevs.com 404s on those slugs (the API's seoAlias doesn't match
-- the public app slug). Replace every WLD-sourced offer's source_url
-- with a real search URL prefilled with the offer title, which lands
-- on a valid results page.
--
-- Percent-encode the query value in order: %, then +, then the chars
-- that would otherwise break the query string (#, &, ?), finally turn
-- spaces into '+'. Accents are left raw — browsers UTF-8-encode them.

UPDATE "Offer"
SET source_url = 'https://welovedevs.com/fr/app/jobs?keywords=' ||
  replace(replace(replace(replace(replace(replace(title,
    '%', '%25'),
    '+', '%2B'),
    '#', '%23'),
    '&', '%26'),
    '?', '%3F'),
    ' ', '+')
WHERE source = 'welovedevs';
