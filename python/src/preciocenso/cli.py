"""The command ``uvx preciocenso``: local MCP server and balance of the key."""

from __future__ import annotations

from .client import BASE_URL, __version__
from .local_cli import LocalApp, run_cli

APP = LocalApp(
    name="preciocenso",
    version=__version__,
    title="Mercado Libre prices by PrecioCenso",
    mcp_url=BASE_URL + "/mcp",
    usage_url=BASE_URL + "/v1/usage",
    key_header="x-api-key",
    key_env=("PRECIOCENSO_KEY",),
    key_url="https://mercadolibre.checkleaked.cc/en/pricing",
)


def main() -> int:
    return run_cli(APP)
