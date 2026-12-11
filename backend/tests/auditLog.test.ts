import request from 'supertest';
import express from 'express';
import { auditLog } from '../src/middleware/auditLog';

jest.mock('../src/services/prisma', () => {
  const created: any[] = [];
  return {
    prisma: {
      auditLog: {
        create: jest.fn(async ({ data }: { data: unknown }) => {
          created.push(data);
          return data;
        }),
      },
      __getAuditLogs: () => created,
    },
  };
});

import { prisma } from '../src/services/prisma';

describe('auditLog middleware', () => {
  it('records actor (sub), action, target (params.id), ip, timestamp on a sensitive admin call', async () => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      (req as any).user = { sub: 'admin-uuid', email: 'a@b.c', role: 'ADMIN' };
      next();
    });
    app.delete('/admin/users/:id', auditLog('user.delete'), (_req, res) => res.status(204).end());

    await request(app).delete('/admin/users/target-uuid').expect(204);

    // Give the on-finish handler a tick to fire.
    await new Promise(r => setTimeout(r, 10));

    const logs = (prisma as any).__getAuditLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      actor_id: 'admin-uuid',
      action:   'user.delete',
      target:   'target-uuid',
    });
    expect(logs[0].created_at).toBeInstanceOf(Date);
    expect(logs[0].ip).toBeDefined();
  });

  it('does not block the request even if logging fails', async () => {
    (prisma.auditLog.create as jest.Mock).mockRejectedValueOnce(new Error('DB down'));

    const app = express();
    app.use((req, _res, next) => { (req as any).user = { sub: 'admin-uuid', email: 'x', role: 'ADMIN' }; next(); });
    app.delete('/admin/users/:id', auditLog('user.delete'), (_req, res) => res.status(204).end());

    await request(app).delete('/admin/users/target-uuid').expect(204);
  });
});
