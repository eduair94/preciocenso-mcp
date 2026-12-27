import type { KeyUsage } from './key-usage.js';
import type {
  Country,
  PriceDropsParams,
  PriceDropsResponse,
  ProductHistoryResponse,
  ProductPart,
  ProductResponse,
  SearchHistoryResponse,
  SearchParams,
  SearchResponse,
  TopicResponse,
  TopicsResponse,
} from './types.js';

export const BASE_URL = 'https://mercadolibre-api.checkleaked.cc';
export const VERSION = '1.0.0';

type Fetch = (url: string, init: RequestInit) => Promise<Response>;
type Query = Record<string, string | number | boolean | undefined>;

export interface PrecioCensoOptions {
  /** Default: the variable PRECIOCENSO_KEY. Free trial key: https://mercadolibre.checkleaked.cc/en/pricing */
  apiKey?: string;
  baseUrl?: string;
  /** Longest wait for one answer, in milliseconds. Default 60000: some pages are read at that moment. */
  timeoutMs?: number;
  /** Times a request is repeated when the API is busy or does not answer. Default 2. Those are not counted. */
  retries?: number;
  fetch?: Fetch;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

/** A refused or failed request. `code` is the one of the API, or `config`, `network` and `timeout`. */
export class PrecioCensoError extends Error {
  override readonly name = 'PrecioCensoError';

  constructor(
    message: string,
    readonly code: string,
    readonly status?: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

/** Mercado Libre products, prices and price history. */
export class PrecioCenso {
  /** Requests the key had left at the last answer. */
  requestsLeft: number | null = null;

  readonly #key: string;
  readonly #baseUrl: string;
  readonly #timeoutMs: number;
  readonly #retries: number;
  readonly #fetch: Fetch;

  constructor(options: PrecioCensoOptions = {}) {
    const key = (options.apiKey ?? globalThis.process?.env?.PRECIOCENSO_KEY ?? '').trim();
    if (!key) {
      throw new PrecioCensoError(
        'Set PRECIOCENSO_KEY or pass `apiKey`. Free trial key: https://mercadolibre.checkleaked.cc/en/start?plan=trial',
        'config',
      );
    }
    if (!/^[\x21-\x7e]+$/.test(key)) {
      // Sent as it is, the error of `fetch` would show it.
      throw new PrecioCensoError(
        'The key has a space, a line break or another character that keys do not have.',
        'config',
      );
    }
    this.#key = key;
    this.#baseUrl = (options.baseUrl ?? BASE_URL).replace(/\/+$/, '');
    this.#timeoutMs = options.timeoutMs ?? 60_000;
    this.#retries = options.retries ?? 2;
    this.#fetch = options.fetch ?? ((url, init) => fetch(url, init));
  }

  /** Products of a live search in one country. */
  search(params: SearchParams, options?: RequestOptions): Promise<SearchResponse> {
    return this.#get('/v1/search', { ...params }, options);
  }

  /** A whole product page. `include` asks only for some parts, which is faster. */
  product(
    idOrUrl: string,
    params: { include?: ProductPart[] } = {},
    options?: RequestOptions,
  ): Promise<ProductResponse> {
    return this.#get(
      `/v1/products/${encodeURIComponent(productId(idOrUrl))}`,
      { include: params.include?.join(',') || undefined },
      options,
    );
  }

  /** Every price on record for a product, and whether the price of today is good. */
  priceHistory(idOrUrl: string, options?: RequestOptions): Promise<ProductHistoryResponse> {
    return this.#get(`/v1/products/${encodeURIComponent(productId(idOrUrl))}/history`, {}, options);
  }

  /** What the products of a search cost, day by day, in local currency and in dollars. */
  searchHistory(
    params: { q: string; country: Country; days?: number },
    options?: RequestOptions,
  ): Promise<SearchHistoryResponse> {
    return this.#get('/v1/search/history', { ...params }, options);
  }

  /** Products whose recorded price fell in the last days, biggest fall first. */
  priceDrops(params: PriceDropsParams, options?: RequestOptions): Promise<PriceDropsResponse> {
    return this.#get('/v1/price-drops', { ...params }, options);
  }

  /** The searches that are repeated every day, with their newest figures. */
  topics(options?: RequestOptions): Promise<TopicsResponse> {
    return this.#get('/v1/topics', {}, options);
  }

  /** One of them in eight countries, day by day. */
  topic(id: string, params: { days?: number } = {}, options?: RequestOptions): Promise<TopicResponse> {
    return this.#get(`/v1/topics/${encodeURIComponent(id)}`, { ...params }, options);
  }

  /** Requests left, when the key ends and what it asked, 1 to 90 days back. Free: it is not counted. */
  usage(params: { days?: number } = {}, options?: RequestOptions): Promise<KeyUsage> {
    return this.#get('/v1/usage', { ...params }, options);
  }

  async #get<T>(path: string, query: Query, options: RequestOptions = {}): Promise<T> {
    const url = new URL(this.#baseUrl + path);
    for (const [name, value] of Object.entries(query))
      if (value !== undefined) url.searchParams.set(name, String(value));
    for (let attempt = 0; ; attempt += 1) {
      const last = attempt >= this.#retries;
      let wait = 500 * 2 ** attempt;
      try {
        const response = await this.#ask(url.toString(), options.signal);
        const text = await response.text().catch((cause: Error) => {
          // A good answer that breaks on the way was counted already: asking again would count twice.
          if (!response.ok || options.signal?.aborted || cause.name === 'TimeoutError') throw cause;
          throw new PrecioCensoError('The answer of the API broke on the way.', 'network', response.status, { cause });
        });
        const left = response.headers.get('x-requests-left');
        if (left !== null) this.requestsLeft = Number(left);
        if (response.ok) return parsed(text) as T;
        // Without retry-after, 429 means that the key has no requests left.
        const seconds = Number(response.headers.get('retry-after') ?? Number.NaN);
        if (last || !(response.status >= 500 || (response.status === 429 && seconds >= 0))) {
          throw refusal(response.status, text);
        }
        if (seconds >= 0) wait = Math.min(seconds, 60) * 1000;
      } catch (error) {
        if (error instanceof PrecioCensoError || options.signal?.aborted) throw error;
        const timeout = error instanceof Error && error.name === 'TimeoutError';
        const reason = timeout ? `No answer in ${this.#timeoutMs} ms` : `Could not reach the API: ${String(error)}`;
        if (last || timeout)
          throw new PrecioCensoError(reason, timeout ? 'timeout' : 'network', undefined, { cause: error });
      }
      await sleep(wait, options.signal);
    }
  }

  #ask(url: string, signal?: AbortSignal): Promise<Response> {
    const timeout = AbortSignal.timeout(this.#timeoutMs);
    return this.#fetch(url, {
      // The API never redirects. Following one would send the key to another address.
      redirect: 'error',
      headers: { accept: 'application/json', 'x-api-key': this.#key, 'user-agent': `preciocenso-npm/${VERSION}` },
      signal: signal ? anySignal(signal, timeout) : timeout,
    });
  }
}

/** The id in the address of a product page, or the text itself when it is an id already. */
export function productId(idOrUrl: string): string {
  const text = idOrUrl.trim();
  const id = /^https?:/i.test(text) ? /\/u?p\/(M[A-Z]{2}U?\d{4,14})/i.exec(text)?.[1] : text;
  if (!id) throw new PrecioCensoError('That address has no product id: it comes after /p/ or /up/.', 'config');
  return id.toUpperCase();
}

/** The JSON of a good answer. It was counted already, so a broken one is an error and not a reason to ask again. */
function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new PrecioCensoError('The answer of the API is not valid JSON.', 'network', 200, { cause });
  }
}

function refusal(status: number, text: string): PrecioCensoError {
  try {
    const { error } = JSON.parse(text) as { error: { code: string; message: string } };
    if (error.message) return new PrecioCensoError(error.message, error.code, status);
  } catch {
    // Not our JSON: a proxy on the way answered.
  }
  return new PrecioCensoError(`HTTP ${status}`, 'http', status);
}

/** `AbortSignal.any`, which Node 18 does not have. */
function anySignal(...signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  for (const signal of signals) {
    if (signal.aborted) controller.abort(signal.reason);
    else
      signal.addEventListener('abort', () => controller.abort(signal.reason), {
        once: true,
        signal: controller.signal,
      });
  }
  return controller.signal;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener('abort', stop, { once: true });
  });
}
