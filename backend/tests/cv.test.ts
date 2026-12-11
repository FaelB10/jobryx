import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { prisma } from '../src/services/prisma';
import { config } from '../src/config/env';

// Mock only the file parser so no real PDF/DOCX parsing happens.
// The real dictionary skills extractor runs on the text below.
jest.mock('../src/services/cvExtractor', () => {
  const actual = jest.requireActual('../src/services/cvExtractor');
  return {
    ...actual,
    extractTextFromBuffer: jest
      .fn()
      .mockResolvedValue(
        'Senior developer skilled in React, TypeScript, Node.js and PostgreSQL.',
      ),
  };
});

function tokenFor(userId: string, email: string): string {
  return jwt.sign({ sub: userId, email, role: 'USER' }, config.jwtSecret, { expiresIn: '15m' });
}

const TEST_USER_ID    = '11111111-1111-1111-1111-111111111111';
const TEST_USER_EMAIL = 'cv-test@jobryx.dev';

beforeAll(async () => {
  await prisma.user.upsert({
    where: { id: TEST_USER_ID },
    update: {},
    create: {
      id:            TEST_USER_ID,
      email:         'cv-test@jobryx.dev',
      username:      'cvtest',
      password_hash: 'irrelevant',
    },
  });
});

afterEach(async () => {
  await prisma.resume.deleteMany({ where: { user_id: TEST_USER_ID } });
});

afterAll(async () => {
  await prisma.user.delete({ where: { id: TEST_USER_ID } }).catch(() => {});
  await prisma.$disconnect();
});

describe('POST /api/v1/cv', () => {
  it('rejects unauthenticated requests', async () => {
    const res = await request(app)
      .post('/api/v1/cv')
      .attach('file', Buffer.from('hello'), { filename: 'cv.txt', contentType: 'text/plain' });
    expect(res.status).toBe(401);
  });

  it('rejects when no file is attached', async () => {
    const res = await request(app)
      .post('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`);
    expect(res.status).toBe(400);
  });

  it('rejects an unsupported MIME type', async () => {
    const res = await request(app)
      .post('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`)
      .attach('file', Buffer.from('binary'), { filename: 'image.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.detail).toMatch(/mime/i);
  });

  it('stores the extracted skills on first upload', async () => {
    const res = await request(app)
      .post('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`)
      .attach('file', Buffer.from('any content'), { filename: 'me.txt', contentType: 'text/plain' });

    expect(res.status).toBe(201);
    expect(res.body.skills).toEqual(['node', 'postgresql', 'react', 'typescript']);
    expect(res.body.filename).toBe('me.txt');

    const stored = await prisma.resume.findUnique({ where: { user_id: TEST_USER_ID } });
    expect(stored?.skills).toEqual(['node', 'postgresql', 'react', 'typescript']);
  });

  it('replaces the existing resume on second upload', async () => {
    await request(app)
      .post('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`)
      .attach('file', Buffer.from('v1'), { filename: 'first.txt', contentType: 'text/plain' });

    const res = await request(app)
      .post('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`)
      .attach('file', Buffer.from('v2'), { filename: 'second.txt', contentType: 'text/plain' });

    expect(res.status).toBe(201);
    expect(res.body.filename).toBe('second.txt');

    const count = await prisma.resume.count({ where: { user_id: TEST_USER_ID } });
    expect(count).toBe(1);
  });
});

describe('GET /api/v1/cv', () => {
  it('returns 404 when no resume', async () => {
    const res = await request(app)
      .get('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`);
    expect(res.status).toBe(404);
  });

  it('returns the resume when it exists', async () => {
    await prisma.resume.create({
      data: { user_id: TEST_USER_ID, filename: 'my-cv.pdf', skills: ['react', 'go'] },
    });
    const res = await request(app)
      .get('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ filename: 'my-cv.pdf', skills: ['react', 'go'] });
  });
});

describe('DELETE /api/v1/cv', () => {
  it('returns 204 even when no resume existed', async () => {
    const res = await request(app)
      .delete('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`);
    expect(res.status).toBe(204);
  });

  it('removes an existing resume', async () => {
    await prisma.resume.create({
      data: { user_id: TEST_USER_ID, filename: 'cv.pdf', skills: ['react'] },
    });
    const res = await request(app)
      .delete('/api/v1/cv')
      .set('Authorization', `Bearer ${tokenFor(TEST_USER_ID, TEST_USER_EMAIL)}`);
    expect(res.status).toBe(204);

    const remaining = await prisma.resume.count({ where: { user_id: TEST_USER_ID } });
    expect(remaining).toBe(0);
  });
});
