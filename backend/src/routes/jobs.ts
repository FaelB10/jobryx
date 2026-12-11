import { Router } from 'express';
import { query } from 'express-validator';
import { requireAuth } from '../middleware/auth';
import { handleValidation } from '../middleware/validate';
import { prisma } from '../services/prisma';
import { computeMatchScore } from '../utils/matching';

const router = Router();

router.use(requireAuth);

// Defined locally so express-validator can reuse the list in its `isIn` check.
const VALID_CONTRACTS = ['CDI', 'STAGE', 'ALTERNANCE', 'FREELANCE'] as const;
type ContractType = typeof VALID_CONTRACTS[number];

// ─── GET /api/v1/jobs ─────────────────────────────────────────────────────────

router.get(
  '/',
  [
    query('contract')
      .optional()
      .isIn(VALID_CONTRACTS)
      .withMessage(`contract must be one of: ${VALID_CONTRACTS.join(', ')}`),
    query('q')
      .optional()
      .isString()
      .isLength({ max: 100 })
      .withMessage('Search query too long.'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('page must be a positive integer.'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('limit must be between 1 and 50.'),
  ],
  handleValidation,
  async (req: import('express').Request, res: import('express').Response) => {
    const raw_contract = req.query['contract'];
    const contract = typeof raw_contract === 'string' ? raw_contract as ContractType : undefined;
    const raw_q = req.query['q'];
    const q = typeof raw_q === 'string' ? raw_q : undefined;
    const page  = parseInt(String(req.query['page']  ?? '1'), 10);
    const limit = parseInt(String(req.query['limit'] ?? '20'), 10);

    const where = {
      is_active: true,
      ...(contract ? { contract } : {}),
      ...(q ? {
        OR: [
          { title:   { contains: q, mode: 'insensitive' as const } },
          { company: { contains: q, mode: 'insensitive' as const } },
        ],
      } : {}),
    };

    const userId = req.user?.sub;
    const resume = userId
      ? await prisma.resume.findUnique({ where: { user_id: userId }, select: { skills: true } })
      : null;

    // When the user has a CV, match_score is the primary sort key. It can't
    // be computed in SQL (it depends on the JS-side normalizeSkill alias
    // table), so we fetch the whole active set, score in memory, sort by
    // match_score then by stored relevance score, and paginate after.
    // For a dev/MVP scale (≤ a few thousand offers) this is fine; if the
    // table grows past tens of thousands of active offers, push the scoring
    // into Postgres via an array-overlap expression and an index on tags.
    if (resume) {
      const all = await prisma.offer.findMany({ where });
      const scored = all
        .map(j => ({ ...j, match_score: computeMatchScore(resume.skills, j.tags) }))
        .sort((a, b) => b.match_score - a.match_score || b.score - a.score);

      const total     = scored.length;
      const start_idx = (page - 1) * limit;
      const augmented = scored.slice(start_idx, start_idx + limit);

      res.status(200).json({ jobs: augmented, total, page, limit });
      return;
    }

    // No CV → cheap path: paginate in SQL by stored relevance score.
    const [jobs, total] = await Promise.all([
      prisma.offer.findMany({
        where,
        orderBy: { score: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.offer.count({ where }),
    ]);

    res.status(200).json({ jobs, total, page, limit });
  }
);

// ─── GET /api/v1/jobs/:id ─────────────────────────────────────────────────────

router.get('/:id', async (req: import('express').Request, res: import('express').Response) => {
  const raw_id = req.params['id'];
  const id = typeof raw_id === 'string' ? raw_id : '';

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_RE.test(id)) {
    res.status(400).json({ error: 'Bad request', detail: 'Invalid offer id.' });
    return;
  }

  const job = await prisma.offer.findFirst({ where: { id, is_active: true } });
  if (!job) {
    res.status(404).json({ error: 'Not found', detail: 'Offer not found.' });
    return;
  }

  res.status(200).json({ job });
});

export default router;
