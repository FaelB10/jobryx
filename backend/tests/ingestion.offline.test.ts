process.env['WELOVEDEVS_OFFLINE'] = 'true';
delete process.env['WELOVEDEVS_API_KEY'];

import { runIngestion } from '../src/services/ingestion';

jest.mock('../src/services/prisma', () => {
  const offers = new Map<string, unknown>();
  return {
    prisma: {
      offer: {
        findFirst: jest.fn(async ({ where }: { where: { title: string; company: string } }) =>
          [...offers.values()].find((o: any) => o.title === where.title && o.company === where.company) || null
        ),
        create: jest.fn(async ({ data }: { data: { title: string; company: string } }) => {
          const id = `${data.title}::${data.company}`;
          offers.set(id, data);
          return data;
        }),
      },
    },
  };
});

describe('runIngestion (offline snapshot)', () => {
  it('ingests every fixture offer without network access', async () => {
    const result = await runIngestion();

    expect(result.error).toBeUndefined();
    expect(result.offersFetched).toBe(5);
    expect(result.offersCreated).toBe(5);
    expect(result.offersSkipped).toBe(0);
  });

  it('skips already-present offers on a second run', async () => {
    const second = await runIngestion();
    expect(second.offersFetched).toBe(5);
    expect(second.offersCreated).toBe(0);
    expect(second.offersSkipped).toBe(5);
  });
});
