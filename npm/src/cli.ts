import { BASE_URL, VERSION } from './client.js';
import { runCli } from './local-cli.js';

process.exitCode = await runCli({
  name: 'preciocenso',
  version: VERSION,
  title: 'Mercado Libre prices by PrecioCenso',
  mcpUrl: `${BASE_URL}/mcp`,
  usageUrl: `${BASE_URL}/v1/usage`,
  keyHeader: 'x-api-key',
  keyEnv: ['PRECIOCENSO_KEY'],
  keyUrl: 'https://mercadolibre.checkleaked.cc/en/pricing',
});
