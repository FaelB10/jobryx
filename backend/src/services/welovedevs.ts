import axios from 'axios';
import { fetchAllJobsOffline } from './welovedevs.offline';

const BASE_URL = 'https://epi-api.welovedevs.com';
const ENDPOINT = '/v1';

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    ...(process.env['WELOVEDEVS_API_KEY']
      ? { 'X-API-Key': process.env['WELOVEDEVS_API_KEY'] }
      : {}),
    'Content-Type': 'application/json',
  },
  timeout: 15_000,
});

export interface WLDSkill {
  name:   string;
  value?: number;
}

export interface WLDSalary {
  currency?:   string;
  min?:        number;
  max?:        number;
  recurrence?: string;
}

export interface WLDRemotePolicy {
  frequency?:   string;
  daysPerWeek?: number;
}

export interface WLDJob {
  id?:                 string;
  reference?:          string;
  title?:              string;
  descriptionPreview?: string;
  contractTypes?:      string[];
  details?: {
    remotePolicy?: WLDRemotePolicy;
    salary?:       WLDSalary;
  };
  smallCompany?: {
    companyName?: string;
  };
  formattedPlaces?: string[];
  skillsList?:      WLDSkill[];
  publishDate?:     number;
  seoAlias?:        string;
}

interface WLDResponse {
  totalCount: number;
  values:     WLDJob[];
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function fetchJobsPage(page: number, size = 20): Promise<WLDResponse> {
  const res = await client.get<WLDResponse>(ENDPOINT, { params: { page, size } });
  return res.data;
}

/**
 * Async generator that yields every job from WeLoveDevs API,
 * paginating automatically and respecting the 1 req/s rate limit.
 */
export async function* fetchAllJobs(): AsyncGenerator<WLDJob> {
  const SIZE = 20;
  let page    = 0;
  let yielded = 0;

  while (true) {
    const result = await fetchJobsPage(page, SIZE);
    const jobs   = Array.isArray(result.values) ? result.values : [];

    if (jobs.length === 0) break;

    for (const job of jobs) {
      yield job;
      yielded++;
    }

    if (yielded >= (result.totalCount ?? 0)) break;

    page++;
    await sleep(1_100); // respect 1 req/s
  }
}

export function isOfflineMode(): boolean {
  return process.env['WELOVEDEVS_OFFLINE'] === 'true';
}

export function fetchAllJobsAuto(): AsyncGenerator<WLDJob> {
  return isOfflineMode() ? fetchAllJobsOffline() : fetchAllJobs();
}
