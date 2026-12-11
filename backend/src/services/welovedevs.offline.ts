import * as fs from 'node:fs';
import * as path from 'node:path';
import type { WLDJob } from './welovedevs';

interface OfflineSnapshot {
  totalCount: number;
  values:     WLDJob[];
}

let cached: OfflineSnapshot | null = null;

function loadSnapshot(): OfflineSnapshot {
  if (cached) return cached;
  const file = path.join(__dirname, '..', '..', 'fixtures', 'welovedevs-snapshot.json');
  const raw  = fs.readFileSync(file, 'utf-8');
  cached     = JSON.parse(raw) as OfflineSnapshot;
  return cached;
}

export async function* fetchAllJobsOffline(): AsyncGenerator<WLDJob> {
  const snapshot = loadSnapshot();
  for (const job of snapshot.values) {
    yield job;
  }
}
