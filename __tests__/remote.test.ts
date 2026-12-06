import { RemoteRepository } from '../src/data/remoteRepository';
import { isAppError } from '../src/domain/errors';

function mockFetch(handler: (url: string, init: RequestInit) => { status: number; body: unknown }) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = handler(url, init);
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body } as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe('RemoteRepository', () => {
  it('calls the API.md endpoints under the configured base URL, with a bearer token', async () => {
    const { impl, calls } = mockFetch((url) => {
      if (url.endsWith('/api/session')) return { status: 200, body: { token: 't1', role: 'customer' } };
      return { status: 200, body: { currentStamps: 7, totalEarned: 7, rewardsAvailable: 0 } };
    });
    const repo = new RemoteRepository({ baseUrl: 'http://10.0.0.5:3000/', fetchImpl: impl });
    const b = await repo.getBalance('mem_001');
    expect(b.currentStamps).toBe(7);
    expect(calls[0].url).toBe('http://10.0.0.5:3000/api/session');
    expect(calls[1].url).toBe('http://10.0.0.5:3000/api/me/balance');
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe('Bearer t1');
  });

  it('maps error bodies to the friendly tokens', async () => {
    const { impl } = mockFetch((url) =>
      url.endsWith('/api/session')
        ? { status: 200, body: { token: 't1', role: 'customer' } }
        : { status: 409, body: { error: 'NOT_ENOUGH_STAMPS', message: 'You need a full card to redeem.' } },
    );
    const repo = new RemoteRepository({ baseUrl: 'http://x', fetchImpl: impl });
    await expect(repo.redeemReward('mem_001')).rejects.toMatchObject({ token: 'NOT_ENOUGH_STAMPS' });
  });

  it('reports a network failure as NETWORK', async () => {
    const impl = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const repo = new RemoteRepository({ baseUrl: 'http://x', fetchImpl: impl });
    try {
      await repo.getSettings();
      throw new Error('expected failure');
    } catch (e) {
      expect(isAppError(e) && e.token).toBe('NETWORK');
    }
  });
});
