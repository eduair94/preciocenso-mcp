# preciocenso

<!-- mcp-name: com.checkleaked/mercadolibre -->

Mercado Libre products, prices and price history in 18 countries, for Python and AI apps. One package with a client and a
local MCP server, and no dependencies. The same for Node.js: [`preciocenso` on npm](https://www.npmjs.com/package/preciocenso).

> Independent service. Not affiliated with, endorsed by or sponsored by MercadoLibre, Inc. This is an unofficial API: it
> reads public Mercado Libre pages. Mercado Libre and Mercado Livre are trademarks of their owner, named here only to
> describe the source of the data.

## MCP server on your machine

```bash
uvx preciocenso mcp
```

It works without a key, with lists of ten rows and 40 requests in 15 minutes, 160 a day. Put your key in `PRECIOCENSO_KEY` for the rest.

**Claude Code**

```bash
claude mcp add mercadolibre -e PRECIOCENSO_KEY=your-key -- uvx preciocenso mcp
```

**Claude Desktop, Cursor and other apps** with an `mcpServers` file:

```json
{
  "mcpServers": {
    "mercadolibre": {
      "command": "uvx",
      "args": ["preciocenso", "mcp"],
      "env": { "PRECIOCENSO_KEY": "your-key" }
    }
  }
}
```

The command connects your app to the hosted server `https://mercadolibre-api.checkleaked.cc/mcp`, so new tools appear
without an update. Apps that accept an address can use that one directly.

## Balance and usage of your key

```bash
PRECIOCENSO_KEY=your-key uvx preciocenso usage
```

In PowerShell: `$env:PRECIOCENSO_KEY="your-key"; uvx preciocenso usage`

Requests left, when the key ends, how long the balance lasts, and what you asked per day. It is free. In code it is
`usage()`, and in an AI app the tool `mercadolibre_usage`. The same on a page: [your panel](https://mercadolibre-key.checkleaked.cc).

## In your code

An answer uses one request. So does "not found" (404): nothing exists for that id or search, or there are too few prices.
What the API refuses or cannot read uses none. When an answer is lost on the way it may have been counted, so the client
does not ask again.

The API needs a key. A [trial key](https://mercadolibre.checkleaked.cc/en/start?plan=trial) gives 100 requests for 7 days,
free and without a card. For more, see the [prices](https://mercadolibre.checkleaked.cc/en/pricing).

```bash
pip install preciocenso
```

```python
from preciocenso import PrecioCenso

api = PrecioCenso()  # reads PRECIOCENSO_KEY

results = api.search("air fryer", "MX", condition="new", limit=10)["results"]
history = api.price_history("https://www.mercadolibre.com.ar/apple-iphone-15-128-gb-azul/p/MLA27172667")
print(history["assessment"]["verdict"], history["lowest"], api.requests_left)
```

| Method | What it returns |
| --- | --- |
| `search(q, country, ...)` | Products of a live search: price, discount, condition, rating, free shipping |
| `product(id, include=[...])` | A whole product page, or only some parts |
| `price_history(id)` | Every price on record, and whether the price of today is good |
| `search_history(q, country, days=)` | What the products of a search cost, day by day, also in dollars |
| `price_drops(country, days=, min_percent=)` | Products whose recorded price fell |
| `topics()`, `topic(id)` | Searches repeated every day in eight countries |
| `usage(days=)` | Balance and usage of your key, free |

`product` and `price_history` take an id or the address of the page. In a search result, the id of the product is
`catalog_product_id`; `id` is the listing of one seller.

A refused request raises `PrecioCensoError` with `code`, `status` and the reason as its text. When the API is busy the client
waits and asks again, twice at most; `PrecioCenso(retries=0)` turns that off. Python 3.8 or later.

Do not put your key in the code of a web page: everyone who opens it can read the key.

[Documentation](https://mercadolibre.checkleaked.cc/en/docs) · [Source](https://github.com/eduair94/preciocenso-mcp) · admin@checkleaked.cc · MIT
