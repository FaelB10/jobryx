# Jobryx — CV Upload & Skills Matching Design Spec

**Date:** 2026-05-19
**Owner:** Sohan (frontend + integration), Backend pair for API/Prisma
**Status:** Draft — pending user review

---

## 1. Goal

Allow each authenticated user to upload a single CV (PDF, DOCX or TXT).
A Groq-hosted LLM extracts the technical skills, persists them on the user,
and the existing `GET /api/v1/jobs` endpoint returns a compatibility score
for each offer plus a default sort by match descending.

Out of scope (V1): saving the raw file, multi-CV, semantic embeddings,
per-user dashboards or analytics on extracted skills.

---

## 2. User stories

| ID | Story |
|----|-------|
| US-1 | As a logged-in user, I can upload my CV from a Profile page. |
| US-2 | After upload I see the list of skills the AI extracted and can remove or replace the CV. |
| US-3 | When I open the jobs list, each offer shows a compatibility score (0–100%) and offers are sorted from best match to worst. |
| US-4 | If I have not uploaded a CV, the jobs list behaves exactly as today. |
| US-5 | I can delete my CV; the matching score then disappears from the jobs list. |

---

## 3. Architecture

```
┌──────────┐  upload   ┌───────────┐  text   ┌──────────┐  skills[]   ┌─────────┐
│ Frontend │──────────►│ POST /cv  │────────►│  Groq    │────────────►│ Resume  │
│  (React) │  PDF/DOCX │ + multer  │ extract │  Llama   │             │  table  │
│  /profile│   /TXT    │ + parser  │         │ 3.1 8B   │             │ (skills)│
└──────────┘           └───────────┘         └──────────┘             └─────────┘
                              │                                            │
                              │ parse via pdf-parse / mammoth / utf8       │
                              ▼                                            │
                          plain text                                       │
                                                                           │
┌──────────┐  GET /jobs ┌───────────┐  if user has CV: compute match       │
│ Frontend │───────────►│ GET /jobs │◄──────────────────────────────────────┘
│  cards   │            │           │  score = |skills ∩ tags| / |tags|
│  + score%│◄───────────│ jobs[]+   │  sort by score DESC
└──────────┘            │ match     │
                        └───────────┘
```

Matching is computed at read-time on the pageful (≤ 50 offers), not in a
batch job. The cost is an in-memory set intersection — negligible.

---

## 4. Data model

New Prisma model in `backend/prisma/schema.prisma`:

```prisma
model Resume {
  id          String   @id @default(uuid())
  user_id     String   @unique
  user        User     @relation(fields: [user_id], references: [id], onDelete: Cascade)
  filename    String                    // original filename, sanitized
  skills      String[]                  // normalized, lowercase, deduplicated, max 50
  uploaded_at DateTime @default(now())
}
```

Companion change on `User`:

```prisma
model User {
  // ...existing fields...
  resume Resume?
}
```

Single Resume per user enforced via `@unique` on `user_id`. Replace = `upsert`.
No file is persisted — only the extracted skills and the filename for display.

Migration: `add_resume_table`.

---

## 5. API surface

All routes require `requireAuth` (JWT).

### 5.1 `POST /api/v1/cv`

- Body: `multipart/form-data` with field `file`.
- Constraints: ≤ 5 MB, MIME ∈ `{application/pdf, application/vnd.openxmlformats-officedocument.wordprocessingml.document, text/plain}`.
- Rate-limit: 5 uploads / hour / user (re-uses `express-rate-limit`).
- Flow:
  1. `multer.memoryStorage()` parses the request.
  2. `extractText(buffer, mimetype)` returns plain text (uses `pdf-parse`, `mammoth`, or `buffer.toString('utf8')`).
  3. `extractSkills(text)` calls Groq, returns `string[]` (validated, normalized, capped to 50).
  4. `prisma.resume.upsert({ where: { user_id }, create: ..., update: ... })`.
- Response: `201` `{ filename, skills, uploaded_at }`.
- Errors:
  - `400` empty file, wrong MIME, unparsable.
  - `413` over 5 MB (multer limit).
  - `429` rate-limit.
  - `502` Groq down or returned invalid JSON.

### 5.2 `GET /api/v1/cv`

- Response: `200 { filename, skills, uploaded_at }` or `404 { error: 'Not found' }`.

### 5.3 `DELETE /api/v1/cv`

- Response: `204` (idempotent — `204` even if no resume existed).

### 5.4 `GET /api/v1/jobs` *(modified)*

- New behaviour: if the authenticated user has a Resume, every offer in the
  page response is augmented with `match_score: number` (0–100, integer)
  and the list is ordered by `match_score DESC, score DESC` (existing
  freshness `score` becomes the tie-breaker).
- If the user has no Resume, the response is byte-identical to today.
- Pagination, filters (`contract`, `q`) and `total` are unchanged. Sorting
  is applied on the page after fetch, NOT in SQL, because skills live on
  the user side and offer tags are an unindexed array — sorting in SQL
  would require a denormalization we don't need yet.

Trade-off: ordering is per-page, not global. Acceptable for V1 with
`limit ≤ 50`; called out in §10.

---

## 6. Skills extraction (Groq)

New service `backend/src/services/cvExtractor.ts`.

- SDK: official `groq-sdk` (MIT).
- Model: `llama-3.1-8b-instant` (free tier, ~30 req/min, fast enough for an
  interactive upload). Switchable via `GROQ_MODEL` env var.
- Env vars (new): `GROQ_API_KEY` (required at boot in non-test env), `GROQ_MODEL` (optional, defaulted).
- Prompt (system + user):
  ```
  System:
  You extract a list of technical skills from CVs. Skills include
  programming languages, frameworks, libraries, tools, databases,
  cloud services. Return ONLY a JSON array of lowercase strings, no
  prose, no markdown, no duplicates. Cap the list at 50 items.

  User:
  CV text:
  <truncated to 12 000 chars to fit context window>
  ```
- Response handling:
  1. `JSON.parse` the model output. Reject if not `Array<string>`.
  2. Normalize each item: `trim().toLowerCase()`, drop empty, dedup, cap 50.
  3. Apply alias map (see §7).
- If parsing fails or the API errors: throw `GroqExtractionError`, the route
  returns `502` and **no Resume is created** (no partial state).

---

## 7. Matching algorithm

New util `backend/src/utils/matching.ts`.

```ts
const ALIASES: Record<string, string> = {
  reactjs: 'react',
  'react.js': 'react',
  nodejs: 'node',
  'node.js': 'node',
  ts: 'typescript',
  js: 'javascript',
  postgres: 'postgresql',
  // ~20 entries total, hand-curated
};

function normalize(skill: string): string {
  const s = skill.trim().toLowerCase();
  return ALIASES[s] ?? s;
}

export function computeMatchScore(userSkills: string[], offerTags: string[]): number {
  if (offerTags.length === 0) return 0;
  const user  = new Set(userSkills.map(normalize));
  const offer = new Set(offerTags.map(normalize));
  let hits = 0;
  for (const t of offer) if (user.has(t)) hits++;
  return Math.round((hits / offer.size) * 100);
}
```

Rationale for `|intersection| / |offer|` instead of Jaccard: we score
*"what fraction of the offer's requirements does the candidate cover"*,
which is the question that matters to a candidate. Jaccard would penalize
candidates with broad skill sets unfairly.

---

## 8. Frontend

New page `frontend/src/pages/Profile.tsx`, route `/profile`, link in `Navbar`
(visible only when authenticated).

States of the Profile page:

- **No CV** — drop-zone + `<input type="file" accept=".pdf,.docx,.txt">`.
- **Loading** — spinner during upload + extraction.
- **CV present** — filename, upload date, skills chips, `Replace` and `Delete` buttons.
- **Error** — inline message (rate-limit, parse failure, Groq down).

Modified component `frontend/src/pages/Dashboard.tsx` (the jobs list):

- If `GET /jobs` returns `match_score` on each offer, render a colored
  badge on each card:
  - ≥ 70 → green `XX% match`
  - 40–69 → yellow
  - < 40 → grey
- No badge when the user has no CV.

New service functions in `frontend/src/services/api.ts`:
`uploadCV(file)`, `getCV()`, `deleteCV()`.

No new state management library — local `useState` + a small `useCV` hook is enough.

---

## 9. Security & limits

| Concern | Mitigation |
|---|---|
| Malicious file upload | MIME whitelist + extension check + 5 MB cap |
| Path traversal on filename | `path.basename` on the original name before persisting |
| Cost explosion on Groq | Per-user rate-limit 5/h + free tier ceiling (≈ 30 req/min) |
| Leaked `GROQ_API_KEY` | Loaded from `.env`, never logged, surfaced via `config/env.ts` |
| Prompt injection via CV content | Output is forced to JSON-only; we parse strictly and never `eval`. Worst case: a junk skill list — no code execution |
| GDPR / data minimization | No raw file persisted, `DELETE /cv` available, `onDelete: Cascade` on user removal |

---

## 10. Known limitations & follow-ups

- **Per-page sort, not global**: see §5.4. Move to a SQL-side sort using a
  denormalized `match_score` column refreshed on CV change if we ever paginate
  deeply.
- **No semantic matching**: "React developer" with a CV mentioning only
  "Next.js" scores low. Could be improved with embeddings (HuggingFace
  `sentence-transformers` or Groq's embedding endpoint when available).
- **Alias map is hand-curated**: works for the top ~50 ecosystem entries,
  will miss long-tail. Could be auto-populated by clustering ingested tags.
- **No CV re-extraction button**: since we don't store the file, replacing a
  CV requires re-uploading. Acceptable — user has the original anyway.

---

## 11. Test plan

Unit (`backend/tests/unit/`):
- `matching.test.ts` — empty offer tags → 0, full overlap → 100, partial overlap, alias resolution, case-insensitivity.
- `cvExtractor.test.ts` — mock Groq client, assert prompt shape, parse success, parse failure → throws.

Integration (`backend/tests/integration/`, supertest + Jest):
- `POST /cv` happy path with a tiny in-memory PDF/DOCX/TXT fixture.
- `POST /cv` 400 wrong MIME, 413 too big, 429 over rate-limit, 502 Groq down.
- `GET /cv` 200 / 404.
- `DELETE /cv` 204 (idempotent).
- `GET /jobs` with no Resume → unchanged response.
- `GET /jobs` with Resume → each offer has `match_score`, ordering is correct.

Manual E2E:
- Upload a real CV PDF, verify skills list looks plausible, open jobs list, verify badges and order.

---

## 12. Implementation order

Suggested branches and PR sequence (each PR small enough to review):

1. **Prisma migration** — `Resume` model, regenerate client, no logic yet.
2. **Service layer** — `cvExtractor.ts` (with Groq mock in tests) + `matching.ts`, both fully unit-tested. No HTTP yet.
3. **Routes** — `routes/cv.ts` (POST/GET/DELETE), mount in `app.ts`, integration tests.
4. **`GET /jobs` augmentation** — wire matching into the existing handler, update tests.
5. **Frontend** — `services/api.ts` additions, `pages/Profile.tsx`, link in `Navbar`, badge in `Dashboard.tsx`.
6. **Docs** — update `docs/API.md` (new endpoints, modified `/jobs`), `docs/DATA.md` (CV pipeline).

---

## 13. Open questions

None at draft time. Add here if anything comes up during review.
