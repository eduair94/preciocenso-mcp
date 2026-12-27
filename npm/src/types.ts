export type Country =
  | 'AR'
  | 'BO'
  | 'BR'
  | 'CL'
  | 'CO'
  | 'CR'
  | 'DO'
  | 'EC'
  | 'GT'
  | 'HN'
  | 'MX'
  | 'NI'
  | 'PA'
  | 'PE'
  | 'PY'
  | 'SV'
  | 'UY'
  | 'VE';

export interface SearchParams {
  q: string;
  country: Country;
  /** Results per page, up to 50. */
  limit?: number;
  page?: number;
  sort?: 'relevance' | 'price_asc' | 'price_desc';
  /** In the currency of the country. */
  min_price?: number;
  max_price?: number;
  condition?: 'new' | 'used' | 'refurbished';
  free_shipping?: boolean;
  /** Category id, as in `available_filters` of an answer. */
  category?: string;
}

export interface Price {
  amount: number | null;
  currency: string;
  /** The crossed-out price of the page. */
  original_amount?: number | null;
  discount_percent?: number | null;
  [key: string]: unknown;
}

export interface SearchResult {
  /** Listing of one seller. */
  id: string;
  /** The product, for `product` and `priceHistory`. */
  catalog_product_id?: string | null;
  title: string;
  permalink: string;
  condition?: string | null;
  price: Price;
  image?: string | null;
  reviews?: { rating: number; total: number } | null;
  free_shipping?: boolean;
  is_ad?: boolean;
  [key: string]: unknown;
}

export interface SearchResponse {
  query: string;
  paging: { total: number; offset: number; limit: number; returned: number };
  results: SearchResult[];
  [key: string]: unknown;
}

export type ProductPart = 'product' | 'specs' | 'description' | 'reviews' | 'sellers' | 'category';

export interface ProductResponse {
  product: {
    id: string;
    title: string;
    brand?: string | null;
    model?: string | null;
    condition?: string | null;
    price?: Price | null;
    description?: string | null;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface ProductHistoryResponse {
  id: string;
  country: string;
  title: string;
  currency: string;
  price: number;
  /** The crossed-out price of the page. */
  original_price: number | null;
  first_seen: string;
  /** How many days the history rests on. */
  days_seen: number;
  lowest: { price: number; date: string };
  highest: { price: number; date: string };
  last_change: Record<string, unknown> | null;
  /** The price of today against what the product cost most of the time. */
  assessment: {
    verdict: string;
    usual_price: number | null;
    percent_vs_usual: number | null;
    claimed_discount_percent: number | null;
    original_price_seen: boolean | null;
    [key: string]: unknown;
  };
  followed_daily: boolean;
  history: Array<{ date: string; price: number; day_low: number; day_high: number; original_price: number | null }>;
  [key: string]: unknown;
}

/** What a search cost on one day. */
export interface PriceDay {
  date: string;
  currency: string;
  median: number;
  median_usd: number | null;
  lowest: number;
  p25: number;
  p75: number;
  highest: number;
  prices_read: number;
  /** From 0 to 1. */
  new_share: number | null;
  total_results: number | null;
  [key: string]: unknown;
}

export interface TopProduct {
  id: string;
  title: string;
  price: number;
  [key: string]: unknown;
}

export interface SearchHistoryResponse {
  query: string;
  country: string;
  days: PriceDay[];
  top: TopProduct[];
  [key: string]: unknown;
}

export interface PriceDropsParams {
  country: Country;
  /** How many days back the price may have fallen, up to 30. */
  days?: number;
  /** Smallest fall, in percent. */
  min_percent?: number;
  /** `product` for product pages, `listing` for single listings. */
  kind?: 'product' | 'listing';
  limit?: number;
  page?: number;
}

export interface PriceDropsResponse {
  country: string;
  kind: string;
  days: number;
  min_percent: number;
  page: number;
  limit: number;
  results: Array<{
    id: string;
    title: string;
    currency: string;
    price: number;
    original_price: number | null;
    drop: { date: string; percent: number; previous_price: number };
    lowest: { price: number; date: string };
    days_seen: number;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export interface TopicSummary {
  id: string;
  group: string;
  name: { en: string; es: string; pt: string };
  /** Newest figures by country. */
  latest: Record<string, PriceDay>;
  [key: string]: unknown;
}

export interface TopicsResponse {
  countries: string[];
  topics: TopicSummary[];
  [key: string]: unknown;
}

export interface TopicResponse {
  id: string;
  group: string;
  name: { en: string; es: string; pt: string };
  countries: Array<{ country: string; query: string; days: PriceDay[]; top: TopProduct[] }>;
  [key: string]: unknown;
}
