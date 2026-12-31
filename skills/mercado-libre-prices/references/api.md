# PrecioCenso requests and recipes

## REST

Base address `https://api.preciocenso.com`, key in the `x-api-key` header. REST always needs a key. All requests
are GET. OpenAPI file: <https://api.preciocenso.com/openapi.json>. Interactive reference:
<https://preciocenso.com/en/docs/reference>.

| Tool | Address |
| --- | --- |
| `mercadolibre_search` | `/v1/search?q=&country=&limit=&page=&sort=&min_price=&max_price=&condition=&free_shipping=&category=` |
| `mercadolibre_product` | `/v1/products/{id}?include=` |
| `mercadolibre_product_specs` (classified ads: vehicles, property; for a product use `include=specs`) | `/v1/products/{id}/specs?country=` |
| `mercadolibre_product_variations` | `/v1/products/{id}/variations?country=` |
| `mercadolibre_price_history` | `/v1/products/{id}/history` |
| `mercadolibre_search_history` | `/v1/search/history?q=&country=&days=` |
| `mercadolibre_price_drops` | `/v1/price-drops?country=&days=&min_percent=&kind=&limit=&page=` |
| `mercadolibre_topics` | `/v1/topics` |
| `mercadolibre_topic` | `/v1/topics/{id}?days=` |
| `falabella_search` | `/v1/falabella/search?q=&country=&limit=&page=&sort=&min_price=&max_price=&free_shipping=&category=&collection=&filters=` |
| `falabella_product` | `/v1/falabella/products/{id}?country=&include=` |
| `falabella_price_history` | `/v1/falabella/products/{id}/history?country=&sku=` |
| `falabella_search_history` | `/v1/falabella/search/history?q=&country=&days=` |
| `falabella_reviews` | `/v1/falabella/products/{id}/reviews?country=&sort=&limit=&page=` |
| `falabella_stores` | `/v1/falabella/products/{id}/stores?country=&latitude=&longitude=` |
| `falabella_recommendations` | `/v1/falabella/products/{id}/recommendations?country=` |
| `falabella_sponsored` | `/v1/falabella/products/{id}/sponsored?country=` |
| `falabella_price_drops` | `/v1/falabella/price-drops?country=&days=&min_percent=&limit=&page=` |
| `falabella_topics` | `/v1/falabella/topics` |
| `falabella_topic` | `/v1/falabella/topics/{id}?days=` |
| `falabella_menu` | `/v1/falabella/menu?country=&q=&limit=` |
| `falabella_categories` | `/v1/falabella/categories?country=&q=&limit=` |
| `falabella_suggestions` | `/v1/falabella/suggestions?q=&country=` |
| `falabella_countries` | `/v1/falabella/countries` |

- `sort`: `relevance`, `price_asc`, `price_desc`, and `rating` at Falabella. `condition`: `new`, `used`, `refurbished`.
- `include`: any of `product,specs,description,reviews,sellers,category`.
- `kind`: `product` for product pages, `listing` for single listings.
- `category`: an id from `available_filters` of a Mercado Libre search, or from `falabella_menu` and `falabella_categories`.
- `filters` (Falabella): a JSON object, copied from `facets[].values[].filter` of a search.

```bash
curl "https://api.preciocenso.com/v1/search?q=air%20fryer&country=MX" -H "x-api-key: $PRECIOCENSO_KEY"
```

Without a key, call the MCP address:

```bash
curl -X POST https://api.preciocenso.com/mcp \
  -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"mercadolibre_topic","arguments":{"id":"iphone"}}}'
```

## Buying requests

`GET https://preciocenso.com/api/agent` has the packs, their prices and the steps. The user agrees to the price first
and pays on the page of the answer.

```bash
curl -X POST https://preciocenso.com/api/agent/orders -H "content-type: application/json" \
  -d '{"requests":20000,"email":"USER_EMAIL","payWith":"paypal"}'
curl -X POST https://preciocenso.com/api/agent/orders/status -H "content-type: application/json" \
  -d '{"orderId":"ORDER_ID","token":"TOKEN"}'
```

The answers are under `data`: `{"success":true,"data":{...}}`. In it, the first gives `orderId`, `token`, `amount` and `payUrl`;
the second, every 10 seconds, gives `apiKey` once `status` is `paid`, and until then a `note` that says what to do.

A refusal here is `{"success":false,"code":"AMOUNT_NOT_SOLD","error":"..."}`: `code` for programs, `error` to read. With
`TOO_MANY` (429), ask again after `retryAfterSeconds` and do not open another order: it says nothing about the payment.

## Errors

Refusals look like `{"error":{"code":"key","message":"..."}}`, except those of the buying requests above.

| Status | Meaning | Counted |
| --- | --- | --- |
| 400 | A value is missing or wrong; the message names it | no |
| 401 | The key is missing, wrong or has ended | no |
| 404 | Nothing under that id or search, or not enough prices yet | yes |
| 429 | Too fast, or the pack is used up | no |
| 503 | The shop or the service did not answer; wait and ask again | no |

## Recipes

**Is this a real discount?** Take the id from the link, call `mercadolibre_price_history`, and answer from `assessment`:
the usual price, how far today's price is from it, and whether the crossed-out price was ever seen. Say how many days it
rests on.

**What price should I sell at?** `mercadolibre_search_history` for the median and the middle half of the market (`p25` to
`p75`), then `mercadolibre_search condition=new` for who sells it now. Leave out ads, accessories and other models.

**Where is it cheapest?** `mercadolibre_topic` when the product is a topic. Order the countries by `median_usd` of the same
date. Taxes, shipping and customs are not in the price: say so.

**Mercado Libre or Falabella?** `mercadolibre_topic` and `falabella_topic` with the same id: compare `median_usd` of the same country and
date. For one model, search both shops with the same words and compare only the results that are that model.

**What got cheaper today?** `mercadolibre_price_drops country=MX days=2 min_percent=15`. An empty list means that no
recorded price fell that much, not that there are no offers.

**Watch some products.** Call `mercadolibre_price_history` once for each. A product with a product page is then read daily for 90 days while
there is room (`followed_daily: true`), so asking once a week is enough.
