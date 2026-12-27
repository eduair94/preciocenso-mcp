"""Client of the PrecioCenso API, with the standard library only."""

from __future__ import annotations

import http.client
import json
import os
import re
import socket
import time
import urllib.error
import urllib.request
from typing import Any, Callable, Dict, Mapping, Optional, Sequence, Tuple, cast
from urllib.parse import quote, urlencode

from .key_usage import KeyUsage

BASE_URL = "https://mercadolibre-api.checkleaked.cc"
__version__ = "1.0.0"

Json = Dict[str, Any]
#: Status, headers with lower case names, and body of an answer.
Answer = Tuple[int, Mapping[str, str], bytes]


class PrecioCensoError(Exception):
    """A refused or failed request. ``code`` is the one of the API, or ``config`` and ``network``."""

    def __init__(self, message: str, code: str, status: Optional[int] = None) -> None:
        super().__init__(message)
        self.code = code
        self.status = status


def product_id(id_or_url: str) -> str:
    """The id in the address of a product page, or the text itself when it is an id already."""

    text = id_or_url.strip()
    if re.match(r"https?:", text, re.IGNORECASE):
        found = re.search(r"/u?p/(M[A-Z]{2}U?\d{4,14})", text, re.IGNORECASE)
        text = found.group(1) if found else ""
    if not text:
        raise PrecioCensoError("There is no product id there: it comes after /p/ or /up/ in the address.", "config")
    return text.upper()


class _SameHostOnly(urllib.request.HTTPRedirectHandler):
    """The API never redirects. Following one would send the key to another address."""

    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None


def _send(url: str, headers: Mapping[str, str], timeout: float) -> Answer:
    request = urllib.request.Request(url, headers=dict(headers))
    try:
        with urllib.request.build_opener(_SameHostOnly).open(request, timeout=timeout) as response:
            try:
                return response.status, _lower(response.headers), response.read()
            except (OSError, http.client.HTTPException) as error:
                # It was counted already: asking again would count twice.
                raise PrecioCensoError("The answer of the API broke on the way.", "network", response.status) from error
    except urllib.error.HTTPError as error:
        with error:
            return error.code, _lower(error.headers), error.read()


def _lower(headers: Any) -> Dict[str, str]:
    return {name.lower(): value for name, value in headers.items()}


class PrecioCenso:
    """Mercado Libre products, prices and price history.

    ``api_key`` defaults to the variable ``PRECIOCENSO_KEY``. ``retries`` is how often a request is repeated when the API
    is busy or cannot be reached; one that may have been counted is never repeated.
    """

    def __init__(
        self,
        api_key: Optional[str] = None,
        *,
        base_url: str = BASE_URL,
        timeout: float = 60.0,
        retries: int = 2,
        send: Callable[[str, Mapping[str, str], float], Answer] = _send,
    ) -> None:
        key = (api_key or os.environ.get("PRECIOCENSO_KEY", "")).strip()
        if not key:
            raise PrecioCensoError(
                "Set PRECIOCENSO_KEY or pass api_key. "
                "Free trial key: https://mercadolibre.checkleaked.cc/en/start?plan=trial",
                "config",
            )
        if not re.match(r"[\x21-\x7e]+\Z", key):
            # Sent as it is, the error of the standard library would show it.
            raise PrecioCensoError(
                "The key has a space, a line break or another character that keys do not have.", "config"
            )
        self._headers = {
            "accept": "application/json",
            "x-api-key": key,
            "user-agent": f"preciocenso-python/{__version__}",
        }
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout
        self._retries = retries
        self._send = send
        #: Requests the key had left at the last answer.
        self.requests_left: Optional[int] = None

    def search(
        self,
        q: str,
        country: str,
        *,
        limit: Optional[int] = None,
        page: Optional[int] = None,
        sort: Optional[str] = None,
        min_price: Optional[int] = None,
        max_price: Optional[int] = None,
        condition: Optional[str] = None,
        free_shipping: Optional[bool] = None,
        category: Optional[str] = None,
    ) -> Json:
        """Products of a live search. ``sort``: relevance, price_asc or price_desc. ``condition``: new, used, refurbished."""

        return self._get(
            "/v1/search",
            q=q,
            country=country,
            limit=limit,
            page=page,
            sort=sort,
            min_price=min_price,
            max_price=max_price,
            condition=condition,
            free_shipping=free_shipping,
            category=category,
        )

    def product(self, id_or_url: str, *, include: Optional[Sequence[str]] = None) -> Json:
        """A whole product page, or only the parts in ``include``, which is faster.

        Parts: product, specs, description, reviews, sellers, category.
        """

        parts = include if isinstance(include, str) else ",".join(include or ())
        return self._get(f"/v1/products/{quote(product_id(id_or_url), safe='')}", include=parts or None)

    def price_history(self, id_or_url: str) -> Json:
        """Every price on record for a product, and whether the price of today is good."""

        return self._get(f"/v1/products/{quote(product_id(id_or_url), safe='')}/history")

    def search_history(self, q: str, country: str, *, days: Optional[int] = None) -> Json:
        """What the products of a search cost, day by day, in local currency and in dollars."""

        return self._get("/v1/search/history", q=q, country=country, days=days)

    def price_drops(
        self,
        country: str,
        *,
        days: Optional[int] = None,
        min_percent: Optional[int] = None,
        kind: Optional[str] = None,
        limit: Optional[int] = None,
        page: Optional[int] = None,
    ) -> Json:
        """Products whose recorded price fell in the last days, biggest fall first. ``kind``: product or listing."""

        return self._get(
            "/v1/price-drops", country=country, days=days, min_percent=min_percent, kind=kind, limit=limit, page=page
        )

    def topics(self) -> Json:
        """The searches that are repeated every day, with their newest figures."""

        return self._get("/v1/topics")

    def topic(self, topic_id: str, *, days: Optional[int] = None) -> Json:
        """One of them in eight countries, day by day."""

        return self._get(f"/v1/topics/{quote(topic_id, safe='')}", days=days)

    def usage(self, *, days: Optional[int] = None) -> KeyUsage:
        """Requests left, when the key ends and what it asked, 1 to 90 days back. Free: it is not counted."""

        return cast(KeyUsage, self._get("/v1/usage", days=days))

    def _get(self, path: str, **query: Any) -> Json:
        given = {name: _text(value) for name, value in query.items() if value is not None}
        url = self._base_url + path + ("?" + urlencode(given) if given else "")
        attempt = 0
        while True:
            last = attempt >= self._retries
            wait = 0.5 * 2**attempt
            try:
                status, headers, body = self._send(url, self._headers, self._timeout)
            except (OSError, http.client.HTTPException) as error:
                # Before Python 3.10 a socket that waits too long has an error of its own.
                timed_out = isinstance(getattr(error, "reason", error), (TimeoutError, socket.timeout))
                # An error with a reason is of a connection that did not open. Once the request left, the API may have
                # counted it: asking again would count twice.
                if last or timed_out or not isinstance(error, urllib.error.URLError):
                    raise PrecioCensoError(f"Could not reach the API: {error}", "network") from error
            else:
                if "x-requests-left" in headers:
                    self.requests_left = int(headers["x-requests-left"])
                if 200 <= status < 300:
                    return _parsed(body, status)
                # Only 503 and a 429 that says when to come back are sure to be free. Without retry-after, 429 means that the
                # key has no requests left.
                after = headers.get("retry-after", "")
                if last or not (status == 503 or (status == 429 and after.isdigit())):
                    raise _refusal(status, body)
                if after.isdigit():
                    wait = min(float(after), 60.0)
            time.sleep(wait)
            attempt += 1


def _text(value: Any) -> str:
    return str(value).lower() if isinstance(value, bool) else str(value)


def _parsed(body: bytes, status: int) -> Json:
    """The JSON of a good answer. It was counted already, so a broken one is an error and not a reason to ask again."""

    try:
        return cast(Json, json.loads(body))
    except ValueError as error:
        raise PrecioCensoError("The answer of the API is not valid JSON.", "network", status) from error


def _refusal(status: int, body: bytes) -> PrecioCensoError:
    try:
        error = json.loads(body)["error"]
        return PrecioCensoError(error["message"], error["code"], status)
    except (ValueError, KeyError, TypeError):  # not our JSON: a proxy on the way answered
        return PrecioCensoError(f"HTTP {status}", "http", status)
