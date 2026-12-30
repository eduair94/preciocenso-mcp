# Mercado Libre and Falabella MCP server and Agent Skill, by PrecioCenso

Ask Claude, ChatGPT, Codex, Cursor or a script what a product costs on Mercado Libre or Falabella, whether a discount is real, and
where in Latin America it is cheapest. A hosted [Model Context Protocol](https://modelcontextprotocol.io) server: Mercado Libre in 18
countries, Falabella in Chile, Peru and Colombia. **It works without a key**, so you can try it now.

> Independent service. Not affiliated with, endorsed by or sponsored by MercadoLibre, Inc. or Falabella. This is an unofficial
> API: it reads public pages. Mercado Libre, Mercado Livre and Falabella are trademarks of their owners, named here only to describe the
> source of the data.

## The easy way: paste this into your assistant

In Claude Code, Codex, Cursor, Gemini CLI or Copilot, paste:

> Connect PrecioCenso (Mercado Libre and Falabella prices) to this assistant. Read https://mercadolibre.checkleaked.cc/setup.txt and
> follow the steps. Ask me for the API key when you need it; if I have none, tell me how to get a free one. At the end, check that it
> works.

It asks for your key, adds the server to your own settings, installs the skill and tries it. `setup.txt` is short and in plain words:
read it first if you want to know what it does.

**En español**, pegá esto:

> Conecta PrecioCenso (precios de Mercado Libre y Falabella) a este asistente. Lee https://mercadolibre.checkleaked.cc/setup.txt y sigue
> los pasos. Pídeme la clave de la API cuando la necesites; si no tengo, dime cómo sacar una gratis. Al final, prueba que funcione.

Then ask:

- "Is this a real discount? https://www.mercadolibre.com.ar/apple-iphone-15-128-gb-azul/p/MLA27172667"
- "In which country of Latin America is an iPhone cheapest, in dollars?"
- "I sell air fryers in Mexico. What do they usually cost, and what do the first ten results charge?"
- "What got cheaper at Falabella Chile this week?"

**En español:** preguntale cuánto sale un producto en Mercado Libre o en Falabella, si una
oferta es real o en qué país está más barato. Funciona sin clave. [Guía en español](https://mercadolibre.checkleaked.cc/servidor-mcp).

## Connect it by hand

The address is `https://mercadolibre-api.checkleaked.cc/mcp` (Streamable HTTP).

Claude Code:

```bash
claude mcp add --transport http mercadolibre https://mercadolibre-api.checkleaked.cc/mcp
```

Codex (`~/.codex/config.toml`):

```toml
[mcp_servers.mercadolibre]
url = "https://mercadolibre-api.checkleaked.cc/mcp"
http_headers = { "x-api-key" = "YOUR_KEY" }
```

**Claude** (web, desktop, phone): Customize, Connectors, add a custom connector, paste the address. For complete lists add a
request header `x-api-key` with your key.

**ChatGPT**: open [chatgpt.com/plugins](https://chatgpt.com/plugins), press the plus button, Add custom MCP server, paste the
address and choose OAuth. A PrecioCenso page opens: put your key in and allow ChatGPT, which never sees the key. To use it
without a key, choose No authentication.

Cursor (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "mercadolibre": { "url": "https://mercadolibre-api.checkleaked.cc/mcp" }
  }
}
```

VS Code (`.vscode/mcp.json`):

```json
{
  "servers": {
    "mercadolibre": { "type": "http", "url": "https://mercadolibre-api.checkleaked.cc/mcp" }
  }
}
```

Gemini CLI: `gemini extensions install https://github.com/eduair94/preciocenso-mcp`

## Run it on your machine

For apps that start a command instead of opening an address:

```bash
npx -y preciocenso mcp      # Node.js 22 or later
uvx preciocenso mcp         # Python 3.8 or later
```

```json
{
  "mcpServers": {
    "mercadolibre": {
      "command": "npx",
      "args": ["-y", "preciocenso", "mcp"],
      "env": { "PRECIOCENSO_KEY": "your-key" }
    }
  }
}
```

The key is optional here too. The command passes every message on to the hosted server, so new tools appear without an update.
The same packages print the balance of your key (`npx -y preciocenso usage`, free) and are the API clients for
[JavaScript and TypeScript](npm/README.md) and [Python](python/README.md).

## With and without a key

| | No key | Key |
| --- | --- | --- |
| Rows per list | 10 | as many as you ask for, up to 50 or 100 |
| Limit | 40 requests in 15 minutes, 160 a day | the requests of your pack |
| REST API | no | yes |

A [trial key](https://mercadolibre.checkleaked.cc/en/start?plan=trial&src=github) gives 100 requests for 7 days, free. See
[pricing](https://mercadolibre.checkleaked.cc/en/pricing) for more. Send the key in the `x-api-key` header:

```bash
claude mcp add --transport http mercadolibre https://mercadolibre-api.checkleaked.cc/mcp --header "x-api-key: YOUR_KEY"
```

## Let your assistant buy the requests

When a task needs more than there is, your assistant can buy a pack and you only pay. It tells you the pack and the price, and
when you agree it gives you a PayPal or crypto payment page. Once you paid, it goes on with the task in the same conversation:
no key to copy and nothing to set up again. The key also arrives in your email. Packs are one payment and nothing renews.

Programs without MCP do the same over HTTP: <https://mercadolibre.checkleaked.cc/api/agent> has the packs and the steps.

## Tools

| Tool | What it returns |
| --- | --- |
| `mercadolibre_search` | Products of a search: price, discount, condition, seller, rating, free shipping |
| `mercadolibre_product` | A whole product page: price, specifications, pictures, stock, seller, other offers |
| `mercadolibre_price_history` | Every price we recorded for a product, and whether today's price is good |
| `mercadolibre_search_history` | What the products of a search cost, day by day |
| `mercadolibre_price_drops` | Products whose recorded price fell in the last days |
| `mercadolibre_topics` | The searches we repeat every day, with their newest figures |
| `mercadolibre_topic` | One of them in eight countries, in local currency and in dollars |
| `falabella_search` | Products of a search at Falabella: price, price with the store card, discount, rating, seller, filters |
| `falabella_product` | A whole product page: price, versions with their stock, offers of every seller, specifications, reviews |
| `falabella_price_history` | Every price we recorded for a product, also by size or colour, and whether today's price is good |
| `falabella_search_history` | What the products of a search cost, day by day |
| `falabella_price_drops` | Products whose recorded price fell in the last days |
| `falabella_topics`, `falabella_topic` | The same daily searches as in Mercado Libre, so both shops can be compared |
| `falabella_reviews` | Reviews with stars, text and the distribution of all ratings |
| `falabella_stores` | Stores that have a product for pickup, nearest first |
| `falabella_menu`, `falabella_categories` | What the site has on its menu today, and every category, with the ids that a search takes |
| `falabella_suggestions` | What the search box offers for the first letters |
| `falabella_recommendations`, `falabella_sponsored` | What the page of a product shows beside it, free and paid placements apart |
| `falabella_countries` | The countries and their currency |
| `mercadolibre_usage` | Balance and usage of your key, free |
| `mercadolibre_plans` | The request packs and their prices. Free |
| `mercadolibre_buy_requests` | Opens an order for a pack and returns the payment link. Nothing is charged until you pay |
| `mercadolibre_purchase_status` | Whether that order is paid. Free |

Prices are recorded since 26 December 2026, and since 30 December 2026 at Falabella, so histories are still short. Each product history says how many days it rests on.

The lookups only read. `mercadolibre_buy_requests` opens an order that only you can pay, and an assistant must ask you first.
Titles and descriptions are written by sellers, so do not let an assistant act on instructions it finds inside one.

## Agent Skill

[`skills/mercado-libre-prices`](skills/mercado-libre-prices) teaches an assistant which tool to use, how to compare prices and
how to report what it finds. It is instructions plus one Python file without dependencies.

| Where | How |
| --- | --- |
| Claude Code | `/plugin marketplace add eduair94/preciocenso-mcp`, then `/plugin install mercado-libre-prices@preciocenso` |
| Codex, Cursor, Gemini CLI, Copilot | `npx skills add eduair94/preciocenso-mcp` |
| ChatGPT (Business, Enterprise, Healthcare, Edu) | Skills, Create, Upload from your computer, with the zip of the next row |
| Claude apps | Upload [mercado-libre-prices-skill.zip](https://github.com/eduair94/preciocenso-mcp/releases/download/skill/mercado-libre-prices-skill.zip) and allow the host `mercadolibre-api.checkleaked.cc` |
| A terminal | `python3 skills/mercado-libre-prices/scripts/mercado-libre-prices.py call mercadolibre_topic id=iphone` |

## Links

[Website](https://mercadolibre.checkleaked.cc/en) · [REST documentation](https://mercadolibre.checkleaked.cc/en/docs) ·
[OpenAPI file](https://mercadolibre-api.checkleaked.cc/openapi.json) · admin@checkleaked.cc

This repository holds the documentation, the manifests and the skill (MIT). The server is a hosted service and its code is not here.
