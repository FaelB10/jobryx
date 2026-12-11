import { Router, type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import path from 'path';

import { prisma } from '../services/prisma';
import { requireAuth } from '../middleware/auth';
import {
  SUPPORTED_MIMES,
  extractTextFromBuffer,
  type SupportedMime,
} from '../services/cvExtractor';
import { extractSkillsFromText } from '../utils/skills';

const router = Router();

router.use(requireAuth);

// ─── Per-user rate-limit on uploads (5 / hour) ───────────────────────────────
// Disabled in development and test for convenience.
const isDev  = process.env['NODE_ENV'] === 'development';
const isTest = process.env['NODE_ENV'] === 'test';

const cvUploadLimiter = isDev || isTest
  ? ((_req: Request, _res: Response, next: NextFunction) => next())
  : rateLimit({
      windowMs:        60 * 60 * 1000,
      max:             5,
      standardHeaders: true,
      legacyHeaders:   false,
      // Rate-limit par user authentifié ; fallback IP avec ipKeyGenerator
      // qui normalise les IPv6 en /64 pour éviter qu'un attaquant change
      // d'IP dans son subnet pour bypasser la limite.
      keyGenerator:    (req: Request) => req.user?.sub ?? (req.ip ? ipKeyGenerator(req.ip) : 'anon'),
      handler:         (_req, res) => {
        res.status(429).json({
          error:  'Too many requests',
          detail: 'CV upload limit reached (5/hour). Please wait before retrying.',
        });
      },
    });

// ─── Multer (memory storage, 5 MB cap, MIME whitelist) ───────────────────────

const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if ((SUPPORTED_MIMES as readonly string[]).includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('UNSUPPORTED_MIME'));
    }
  },
});

function uploadSingle(req: Request, res: Response, next: NextFunction): void {
  upload.single('file')(req, res, (err: unknown) => {
    if (!err) { next(); return; }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Payload too large', detail: 'CV must be ≤ 5 MB.' });
        return;
      }
      res.status(400).json({ error: 'Bad request', detail: err.message });
      return;
    }
    if (err instanceof Error && err.message === 'UNSUPPORTED_MIME') {
      res.status(400).json({
        error:  'Bad request',
        detail: `Unsupported mime type. Accepted: ${SUPPORTED_MIMES.join(', ')}.`,
      });
      return;
    }
    next(err);
  });
}

// ─── POST /api/v1/cv ─────────────────────────────────────────────────────────

router.post('/', cvUploadLimiter, uploadSingle, async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Bad request', detail: 'No file uploaded (field name: "file").' });
    return;
  }

  const userId = req.user?.sub;
  if (!userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  let text: string;
  try {
    text = await extractTextFromBuffer(file.buffer, file.mimetype as SupportedMime);
  } catch {
    res.status(400).json({ error: 'Bad request', detail: 'Could not read CV content.' });
    return;
  }

  if (!text.trim()) {
    res.status(400).json({ error: 'Bad request', detail: 'CV appears to be empty.' });
    return;
  }

  const skills = extractSkillsFromText(text);

  const filename = path.basename(file.originalname).slice(0, 255);

  const resume = await prisma.resume.upsert({
    where:  { user_id: userId },
    create: { user_id: userId, filename, skills },
    update: { filename, skills, uploaded_at: new Date() },
  });

  res.status(201).json({
    filename:    resume.filename,
    skills:      resume.skills,
    uploaded_at: resume.uploaded_at,
  });
});

// ─── GET /api/v1/cv ──────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response) => {
  const userId = req.user?.sub;
  if (!userId) { res.status(401).json({ error: 'Unauthorized' }); return; }

  const resume = await prisma.resume.findUnique({ where: { user_id: userId } });
  if (!resume) { res.status(404).json({ error: 'Not found' }); return; }

  res.status(200).json({
    filename:    resume.filename,
    skills:      resume.skills,
    uploaded_at: resume.uploaded_at,
  });
});

// ─── DELETE /api/v1/cv ───────────────────────────────────────────────────────

router.delete('/', async (req: Request, res: Response) => {
  const userId = req.user?.sub;
  if (!userId) { res.status(401).json({ error: 'Unauthorized' }); return; }

  await prisma.resume.deleteMany({ where: { user_id: userId } });
  res.status(204).end();
});

export default router;
