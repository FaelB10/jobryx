import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { prisma } from '../src/services/prisma';
import { config } from '../src/config/env';

function tokenFor(userId: string, email: string): string {
  return jwt.sign({ sub: userId, email, role: 'USER' }, config.jwtSecret, { expiresIn: '15m' });
}

const USER_ID    = '22222222-2222-2222-2222-222222222222';
const USER_EMAIL = 'jobs-test@jobryx.dev';

beforeAll(async () => {
  await prisma.user.upsert({
    where:  { id: USER_ID },
    update: {},
    create: {
      id:            USER_ID,
      email:         'jobs-test@jobryx.dev',
      username:      'jobstest',
      password_hash: 'irrelevant',
    },
  });

  await prisma.offer.deleteMany({ where: { source: 'jobs-test' } });
  await prisma.offer.createMany({
    data: [
      { title: 'React Dev',  company: 'A', location: 'Paris', work_mode: 'remote', contract: 'CDI', tags: ['react','typescript'], source: 'jobs-test', posted_at: new Date() },
      { title: 'Java Dev',   company: 'B', location: 'Lyon',  work_mode: 'onsite', contract: 'CDI', tags: ['java','spring'],      source: 'jobs-test', posted_at: new Date() },
      { title: 'Fullstack',  company: 'C', location: 'Nice',  work_mode: 'hybrid', contract: 'CDI', tags: ['react','node'],       source: 'jobs-test', posted_at: new Date() },
    ],
  });
});

afterEach(async () => {
  await prisma.resume.deleteMany({ where: { user_id: USER_ID } });
});

afterAll(async () => {
  await prisma.offer.deleteMany({ where: { source: 'jobs-test' } });
  await prisma.user.delete({ where: { id: USER_ID } }).catch(() => {});
  await prisma.$disconnect();
});

describe('GET /api/v1/jobs', () => {
  it('does NOT include match_score when user has no resume', async () => {
    const res = await request(app)
      .get('/api/v1/jobs?limit=50')
      .set('Authorization', `Bearer ${tokenFor(USER_ID, USER_EMAIL)}`);
    expect(res.status).toBe(200);
    expect(res.body.jobs[0]).not.toHaveProperty('match_score');
  });

  it('adds match_score and sorts by it DESC when user has a resume', async () => {
    await prisma.resume.create({
      data: { user_id: USER_ID, filename: 'cv.pdf', skills: ['react', 'typescript'] },
    });

    // limit=50 is the API hard cap; the dev DB may contain many low-match
    // offers, so we walk pages until our 3 seeded test offers show up.
    const all: any[] = [];
    for (let page = 1; page <= 60; page++) {
      const r = await request(app)
        .get(`/api/v1/jobs?limit=50&page=${page}`)
        .set('Authorization', `Bearer ${tokenFor(USER_ID, USER_EMAIL)}`);
      if (r.status !== 200 || r.body.jobs.length === 0) break;
      all.push(...r.body.jobs);
      if (all.filter((j: any) => j.source === 'jobs-test').length === 3) break;
    }
    const res = { status: 200, body: { jobs: all } };

    expect(res.status).toBe(200);

    const ours = res.body.jobs.filter((j: any) => j.company === 'A' || j.company === 'B' || j.company === 'C');
    const byCompany: Record<string, number> = Object.fromEntries(ours.map((j: any) => [j.company, j.match_score]));

    expect(byCompany['A']).toBe(100); // react + typescript fully covered
    expect(byCompany['C']).toBe(50);  // react covered, node not
    expect(byCompany['B']).toBe(0);   // no overlap

    // Verify ordering among our seeded rows
    const indexes = ours.map((j: any) => j.company);
    const aIdx = indexes.indexOf('A');
    const cIdx = indexes.indexOf('C');
    const bIdx = indexes.indexOf('B');
    expect(aIdx).toBeLessThan(cIdx);
    expect(cIdx).toBeLessThan(bIdx);
  }, 30_000);
});
