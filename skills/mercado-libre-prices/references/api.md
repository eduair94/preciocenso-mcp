# PrecioCenso requests and recipes

## REST

Base address `https://mercadolibre-api.checkleaked.cc`, key in the `x-api-key` header. REST always needs a key. All requests
are GET. OpenAPI file: <https://mercadolibre-api.checkleaked.cc/openapi.json>. Interactive reference:
<https://mercadolibre.checkleaked.cc/en/docs/reference>.

| Tool | Address |
| --- | --- |
| `mercadolibre_search` | `/v1/search?q=&country=&limit=&page=&sort=&min_price=&max_price=&condition=&free_shipping=&category=` |
| `mercadolibre_product` | `/v1/products/{id}?include=` |
| `mercadolibre_price_history` | `/v1/products/{id}/history` |
| `mercadolibre_search_history` | `/v1/search/history?q=&country=&days=` |
| `mercadolibre_price_drops` | `/v1/price-drops?country=&days=&min_percent=&kind=&limit=&page=` |
| `mercadolibre_topics` | `/v1/topics` |
| `mercadolibre_topic` | `/v1/topics/{id}?days=` |

- `sort`: `relevance`, `price_asc`, `price_desc`. `condition`: `new`, `used`, `refurbished`.
- `include`: any of `product,specs,description,reviews,sellers,category`.
- `kind`: `product` for product pages, `listing` for single listings.
- `category`: an id from `available_filters` of a search answer.

```bash
curl "https://mercadolibre-api.checkleaked.cc/v1/search?q=air%20fryer&country=MX" -H "x-api-key: $PRECIOCENSO_KEY"
```

Without a key, call the MCP address:

```bash
curl -X POST https://mercadolibre-api.checkleaked.cc/mcp \
  -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"mercadolibre_topic","arguments":{"id":"iphone"}}}'
```

## Buying requests

`GET https://mercadolibre.checkleaked.cc/api/agent` has the packs, their prices and the steps. The user agrees to the price first
and pays on the page of the answer.

```bash
curl -X POST https://mercadolibre.checkleaked.cc/api/agent/orders -H "content-type: application/json" \
  -d '{"requests":20000,"email":"USER_EMAIL","payWith":"paypal"}'
curl -X POST https://mercadolibre.checkleaked.cc/api/agent/orders/status -H "content-type: application/json" \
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
| 503 | Mercado Libre or the service did not answer; wait and ask again | no |

## Recipes

**Is this a real discount?** Take the id from the link, call `mercadolibre_price_history`, and answer from `assessment`:
the usual price, how far today's price is from it, and whether the crossed-out price was ever seen. Say how many days it
rests on.

**What price should I sell at?** `mercadolibre_search_history` for the median and the middle half of the market (`p25` to
`p75`), then `mercadolibre_search condition=new` for who sells it now. Leave out ads, accessories and other models.

**Where is it cheapest?** `mercadolibre_topic` when the product is a topic. Order the countries by `median_usd` of the same
date. Taxes, shipping and customs are not in the price: say so.

**What got cheaper today?** `mercadolibre_price_drops country=MX days=2 min_percent=15`. An empty list means that no
recorded price fell that much, not that there are no offers.

**Watch some products.** Call `mercadolibre_price_history` once for each. A product with a product page is then read daily for 90 days while
there is room (`followed_daily: true`), so asking once a week is enough.
