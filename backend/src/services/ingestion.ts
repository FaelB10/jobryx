import { prisma } from './prisma';
import { fetchAllJobsAuto, isOfflineMode, type WLDJob, type WLDSalary } from './welovedevs';
import {
  normalizeContractType,
  normalizeSalary,
  normalizeWorkMode,
  normalizeText,
  type ContractType,
} from '../utils/normalize';
import { extractKeywords } from '../utils/keywords';
import { computeRelevanceScore } from '../utils/scoring';

export interface IngestionResult {
  offersFetched: number;
  offersCreated: number;
  offersSkipped: number;
  durationMs:    number;
  error?:        string;
}

// WLD yearly salaries are expressed in thousands (e.g. min: 75 = 75 000 €/year).
// Convert to absolute units before passing to the generic normalizer.
function wldSalaryToString(raw: WLDSalary | undefined): string | null {
  if (!raw) return null;
  const multiplier = raw.recurrence === 'year' ? 1_000 : 1;
  return normalizeSalary({
    min: typeof raw.min === 'number' ? raw.min * multiplier : undefined,
    max: typeof raw.max === 'number' ? raw.max * multiplier : undefined,
  });
}

function wldLocationToString(job: WLDJob): string {
  const first = job.formattedPlaces?.find(p => typeof p === 'string' && p.trim().length > 0);
  return first ? first.trim() : 'Non précisé';
}

function wldTagsFromSkills(job: WLDJob): string[] {
  return (job.skillsList ?? [])
    .map(s => s?.name)
    .filter((n): n is string => typeof n === 'string' && n.trim().length > 0);
}

// WeLoveDevs' API seoAlias does NOT match their public app URL slugs, so
// building a direct /job/<slug> link 404s. Instead we link to the WLD job
// search prefilled with the offer title — that lands on a real results page
// where the original posting is the top hit.
const WLD_SEARCH_BASE = 'https://welovedevs.com/fr/app/jobs';

function wldPublicUrl(job: WLDJob): string {
  const title = typeof job.title === 'string' ? job.title.trim() : '';
  return title
    ? `${WLD_SEARCH_BASE}?keywords=${encodeURIComponent(title)}`
    : WLD_SEARCH_BASE;
}

/**
 * Fetches all jobs from WeLoveDevs, normalizes them and upserts into the DB.
 * Skips offers already present (matched on title + company + source).
 */
export async function runIngestion(): Promise<IngestionResult> {
  const start: number = Date.now();

  let offersFetched = 0;
  let offersCreated = 0;
  let offersSkipped = 0;

  if (!isOfflineMode() && !process.env['WELOVEDEVS_API_KEY']) {
    return {
      offersFetched: 0,
      offersCreated: 0,
      offersSkipped: 0,
      durationMs:    0,
      error:         'WELOVEDEVS_API_KEY is not set (and WELOVEDEVS_OFFLINE is not enabled).',
    };
  }

  try {
    for await (const job of fetchAllJobsAuto()) {
      offersFetched++;

      const title   = normalizeText(job.title ?? 'Untitled');
      const company = normalizeText(job.smallCompany?.companyName ?? 'Inconnu');

      const exists = await prisma.offer.findFirst({
        where: { title, company, source: 'welovedevs' },
        select: { id: true },
      });

      if (exists) {
        offersSkipped++;
        continue;
      }

      const contract: ContractType = normalizeContractType(job.contractTypes?.[0]);
      const salary                 = wldSalaryToString(job.details?.salary);
      const location               = wldLocationToString(job);
      const work_mode              = normalizeWorkMode(job.details?.remotePolicy?.frequency);
      const description            = normalizeText(job.descriptionPreview ?? '');
      // WLD timestamps are microseconds since epoch — convert to ms for JS Date.
      const posted_at              = typeof job.publishDate === 'number'
        ? new Date(Math.round(job.publishDate / 1000))
        : new Date();

      // Tags: WeLoveDevs' skillsList when provided, otherwise fall back to
      // RAKE on the description so the offer still has searchable keywords.
      const sourceTags = wldTagsFromSkills(job);
      const tags = sourceTags.length > 0 ? sourceTags : extractKeywords(description);

      // Relevance score: freshness + completeness + tag richness, computed
      // once at ingestion time. The route GET /jobs uses it as a tie-breaker
      // after match_score when a user has a CV.
      const score = computeRelevanceScore(posted_at, salary, tags);

      await prisma.offer.create({
        data: {
          title,
          company,
          description,
          location,
          work_mode,
          contract,
          salary,
          tags,
          score,
          source:     'welovedevs',
          source_url: wldPublicUrl(job),
          is_active:  true,
          posted_at,
        },
      });

      offersCreated++;
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Unknown ingestion error';
    return { offersFetched, offersCreated, offersSkipped, durationMs: Date.now() - start, error };
  }

  return { offersFetched, offersCreated, offersSkipped, durationMs: Date.now() - start };
}
