import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrecioCenso, PrecioCensoError, productId, VERSION, type PrecioCensoOptions } from '../src/index.js';

type Answer = Response | Error;

function client(answers: Answer[] = [], options: PrecioCensoOptions = {}) {
  const calls: Array<{ url: string; headers: Record<string, string> }> = [];
  const fetch = async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers as Record<string, string> });
    const answer = answers.shift() ?? json({});
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { api: new PrecioCenso({ apiKey: 'test-key', fetch, ...options }), calls };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('requests', () => {
  it('reach every endpoint with their parameters, and the key only in its header', async () => {
    const { api, calls } = client();
    await api.search({ q: 'air fryer', country: 'MX', limit: 5, free_shipping: true });
    await api.product('MLA27172667', { include: ['product', 'reviews'] });
    await api.priceHistory('https://www.mercadolibre.com.ar/apple-iphone-15/p/MLA27172667#searchVariation=1');
    await api.searchHistory({ q: 'ps5', country: 'BR', days: 30 });
    await api.priceDrops({ country: 'CL', min_percent: 20 });
    await api.topics();
    await api.topic('iphone', { days: 7 });
    await api.usage({ days: 7 });
    expect(calls.map((call) => call.url.replace('https://mercadolibre-api.checkleaked.cc/v1', ''))).toEqual([
      '/search?q=air+fryer&country=MX&limit=5&free_shipping=true',
      '/products/MLA27172667?include=product%2Creviews',
      '/products/MLA27172667/history',
      '/search/history?q=ps5&country=BR&days=30',
      '/price-drops?country=CL&min_percent=20',
      '/topics',
      '/topics/iphone?days=7',
      '/usage?days=7',
    ]);
    expect(calls.every((call) => call.headers['x-api-key'] === 'test-key' && !call.url.includes('test-key'))).toBe(
      true,
    );
  });

  it('remember how many requests the key has left', async () => {
    const { api } = client([json({}, 200, { 'x-requests-left': '99' })]);
    expect(api.requestsLeft).toBeNull();
    await api.topics();
    expect(api.requestsLeft).toBe(99);
  });

  it('are repeated when the API is busy, waiting as long as it says', async () => {
    vi.useFakeTimers();
    const busy = json({ error: { code: 'too_fast', message: 'Too fast.' } }, 429, { 'retry-after': '2' });
    const { api, calls } = client([busy, json({ topics: [] })]);
    const answer = api.topics();
    await vi.advanceTimersByTimeAsync(1_900);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(200);
    await expect(answer).resolves.toEqual({ topics: [] });
  });

  it('are not repeated when the key has no requests left', async () => {
    const { api, calls } = client([json({ error: { code: 'used_up', message: 'No requests left.' } }, 429)]);
    await expect(api.topics()).rejects.toMatchObject({ code: 'used_up', status: 429, message: 'No requests left.' });
    expect(calls).toHaveLength(1);
  });

  it('say what failed when nobody answers, after the last try', async () => {
    const { api, calls } = client([new TypeError('fetch failed')], { retries: 0 });
    await expect(api.topics()).rejects.toMatchObject({ code: 'network' });
    expect(calls).toHaveLength(1);
  });

  it('are repeated when the connection did not open, and only then', async () => {
    vi.useFakeTimers();
    const failed = (code: string) => new TypeError('fetch failed', { cause: Object.assign(new Error(code), { code }) });
    const closed = client([failed('ECONNREFUSED'), failed('EAI_AGAIN'), json({})]);
    const answer = closed.api.topics();
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(answer).resolves.toEqual({});
    expect(closed.calls).toHaveLength(3);
    for (const code of ['UND_ERR_SOCKET', 'ECONNRESET']) {
      const dropped = client([failed(code), json({})]);
      await expect(dropped.api.topics()).rejects.toMatchObject({ code: 'network' });
      expect(dropped.calls).toHaveLength(1);
    }
  });

  it('are repeated after a 503, which is free, and after no other error of a server', async () => {
    vi.useFakeTimers();
    const busy = client([json({}, 503), json({})]);
    const answer = busy.api.topics();
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(answer).resolves.toEqual({});
    for (const status of [500, 502, 504]) {
      const broken = client([new Response('<html>', { status }), json({})]);
      await expect(broken.api.topics()).rejects.toMatchObject({ status });
      expect(broken.calls).toHaveLength(1);
    }
  });

  it('are not repeated when the time runs out, whatever name the error has', async () => {
    // Not every `fetch` rejects with the reason of the signal.
    let asked = 0;
    const fetch = (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        asked += 1;
        init.signal?.addEventListener('abort', () =>
          reject(new DOMException('This operation was aborted', 'AbortError')),
        );
      });
    await expect(client([], { fetch, timeoutMs: 20 }).api.topics()).rejects.toMatchObject({ code: 'timeout' });
    expect(asked).toBe(1);
  });

  it('stop at once when the caller aborts while it waits', async () => {
    const { api, calls } = client([json({}, 503, { 'retry-after': '30' })]);
    const controller = new AbortController();
    const answer = api.topics({ signal: controller.signal });
    setTimeout(() => controller.abort(new Error('stopped')), 5);
    await expect(answer).rejects.toThrow('stopped');
    expect(calls).toHaveLength(1);
  });

  it('are not repeated when a good answer arrives broken, because it was counted', async () => {
    const { api, calls } = client([new Response('{"topics": [')]);
    await expect(api.topics()).rejects.toMatchObject({ code: 'network', status: 200 });
    expect(calls).toHaveLength(1);
  });

  it('are not repeated when an answer is cut on the way, because it may have been counted', async () => {
    const cut = () => new ReadableStream({ start: (stream) => stream.error(new Error('socket closed')) });
    for (const status of [200, 404, 503]) {
      const { api, calls } = client([new Response(cut(), { status })]);
      await expect(api.topics()).rejects.toMatchObject({ code: 'network', status });
      expect(calls).toHaveLength(1);
    }
  });

  it('say that the time ran out also when half of the answer arrived', async () => {
    const fetch = async (_url: string, init: RequestInit) =>
      new Response(
        new ReadableStream({
          start: (stream) => init.signal?.addEventListener('abort', () => stream.error(init.signal?.reason)),
        }),
      );
    await expect(client([], { fetch, timeoutMs: 20 }).api.topics()).rejects.toMatchObject({ code: 'timeout' });
  });

  it('stop on time also when the body of the answer does not hear the signal', async () => {
    const stalled = async () => new Response(new ReadableStream());
    await expect(client([], { fetch: stalled, timeoutMs: 20 }).api.topics()).rejects.toMatchObject({ code: 'timeout' });
    const [mine, reason] = [new AbortController(), new Error('stopped')];
    setTimeout(() => mine.abort(reason), 20);
    await expect(client([], { fetch: stalled }).api.topics({ signal: mine.signal })).rejects.toBe(reason);
  });

  it('never follow a redirect with the key', async () => {
    const seen: RequestInit[] = [];
    const fetch = async (_url: string, init: RequestInit) => {
      seen.push(init);
      return json({});
    };
    await client([], { fetch }).api.topics();
    expect(seen[0]?.redirect).toBe('error');
  });

  it('survive an answer that is not from the API', async () => {
    const { api } = client([new Response('<html>', { status: 403 })]);
    await expect(api.topics()).rejects.toMatchObject({ status: 403, message: 'HTTP 403' });
  });
});

it('reads the id of an address and refuses one without it', () => {
  expect(productId('https://www.mercadolivre.com.br/x/up/MLBU123456')).toBe('MLBU123456');
  expect(productId(' mla27172667 ')).toBe('MLA27172667');
  expect(() => productId('https://www.mercadolibre.com.ar/ofertas')).toThrow(PrecioCensoError);
});

it('refuses a key that was pasted badly, without showing it', () => {
  expect(() => new PrecioCenso({ apiKey: 'secret\nsecond' })).toThrow(/^The key has a space/);
});

it('takes the key from the environment, and says where to get one', () => {
  vi.stubEnv('PRECIOCENSO_KEY', '');
  expect(() => new PrecioCenso()).toThrow('start?plan=trial');
  vi.stubEnv('PRECIOCENSO_KEY', 'from-env');
  expect(() => new PrecioCenso()).not.toThrow();
});

it('says the version of package.json', () => {
  expect((JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version).toBe(VERSION);
});
