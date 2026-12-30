# ChatGPT plugin

The package for the ChatGPT directory ([platform.openai.com/plugins](https://platform.openai.com/plugins)): the hosted MCP server and
the skill. It is prepared and **not listed yet**. Until it is, connect ChatGPT by hand as the [README](../../README.md) says.

```bash
python integrations/chatgpt-plugin/build.py --demo-url https://...
```

`plugin.json` has the listing and the test cases of the review, `mcp.json` the server. The tools work without an account; ChatGPT opens
the sign-in of PrecioCenso for people with a key.

Before the upload, the owner of the OpenAI organization needs:

1. A verified developer identity and a payment method in the settings of the organization.
2. To prove the domain: the portal gives a token, and `https://mercadolibre-api.checkleaked.cc/.well-known/openai-apps-challenge` has to
   answer it as plain text.
3. A recording of the test cases, and a demo account for the reviewers.
4. To read and accept the terms. The review can object to `mercadolibre_buy_requests`, which opens an order for request packs.
