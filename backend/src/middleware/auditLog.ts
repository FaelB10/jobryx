import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../services/prisma';

export function auditLog(action: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const actorId = req.user?.sub;
    if (!actorId) {
      next();
      return;
    }

    const target = typeof req.params['id'] === 'string' ? req.params['id'] : null;
    const ip     = req.ip ?? req.socket.remoteAddress ?? null;

    res.on('finish', () => {
      // Best-effort logging: never block the response on a DB hiccup.
      prisma.auditLog
        .create({
          data: {
            actor_id:   actorId,
            action,
            target,
            ip,
            created_at: new Date(),
          },
        })
        .catch(() => undefined);
    });

    next();
  };
}
