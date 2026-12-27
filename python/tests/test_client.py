from __future__ import annotations

import http.client
import json
import pathlib
import re
import socket
import threading
import urllib.error
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Any, Dict, List, Mapping, Tuple

import pytest

from preciocenso import PrecioCenso, PrecioCensoError, __version__, product_id
from preciocenso import client as client_module

BASE = "https://mercadolibre-api.checkleaked.cc/v1"


def answer(body: Any, status: int = 200, **headers: str) -> Tuple[int, Dict[str, str], bytes]:
    return status, {name.replace("_", "-"): value for name, value in headers.items()}, json.dumps(body).encode()


def client(*answers: Any, **options: Any) -> Tuple[PrecioCenso, List[Tuple[str, Mapping[str, str]]]]:
    calls: List[Tuple[str, Mapping[str, str]]] = []
    waiting = list(answers)

    def send(url: str, headers: Mapping[str, str], timeout: float) -> Any:
        calls.append((url, headers))
        reply = waiting.pop(0) if waiting else answer({})
        if isinstance(reply, Exception):
            raise reply
        return reply

    return PrecioCenso("test-key", send=send, **options), calls


@pytest.fixture(autouse=True)
def waits(monkeypatch: pytest.MonkeyPatch) -> List[float]:
    seconds: List[float] = []
    monkeypatch.setattr(client_module.time, "sleep", seconds.append)
    return seconds


def test_every_endpoint_and_the_key_only_in_its_header() -> None:
    api, calls = client()
    api.search("air fryer", "MX", limit=5, free_shipping=True)
    api.product("MLA27172667", include=["product", "reviews"])
    api.price_history("https://www.mercadolibre.com.ar/apple-iphone-15/p/MLA27172667#searchVariation=1")
    api.search_history("ps5", "BR", days=30)
    api.price_drops("CL", min_percent=20)
    api.topics()
    api.topic("iphone", days=7)
    api.usage(days=7)
    assert [url.replace(BASE, "") for url, _ in calls] == [
        "/search?q=air+fryer&country=MX&limit=5&free_shipping=true",
        "/products/MLA27172667?include=product%2Creviews",
        "/products/MLA27172667/history",
        "/search/history?q=ps5&country=BR&days=30",
        "/price-drops?country=CL&min_percent=20",
        "/topics",
        "/topics/iphone?days=7",
        "/usage?days=7",
    ]
    assert all(headers["x-api-key"] == "test-key" and "test-key" not in url for url, headers in calls)


def test_requests_left_after_an_answer() -> None:
    api, _ = client(answer({}, x_requests_left="99"))
    assert api.requests_left is None
    api.topics()
    assert api.requests_left == 99


def test_a_busy_api_is_asked_again_after_the_time_it_says(waits: List[float]) -> None:
    api, calls = client(answer({"error": {"code": "too_fast", "message": "Too fast."}}, 429, retry_after="2"), answer({"a": 1}))
    assert api.topics() == {"a": 1}
    assert (len(calls), waits) == (2, [2.0])


def test_a_key_without_requests_is_not_asked_again() -> None:
    api, calls = client(answer({"error": {"code": "used_up", "message": "No requests left."}}, 429))
    with pytest.raises(PrecioCensoError, match="No requests left") as caught:
        api.topics()
    assert (caught.value.code, caught.value.status, len(calls)) == ("used_up", 429, 1)


def test_nobody_answers() -> None:
    api, calls = client(*[urllib.error.URLError("refused")] * 3)
    with pytest.raises(PrecioCensoError) as caught:
        api.topics()
    assert (caught.value.code, len(calls)) == ("network", 3)


def test_a_request_that_takes_too_long_is_not_asked_again() -> None:
    for error in (socket.timeout("timed out"), urllib.error.URLError(socket.timeout("timed out"))):
        api, calls = client(error)
        with pytest.raises(PrecioCensoError):
            api.topics()
        assert len(calls) == 1


def test_a_connection_that_breaks_is_not_asked_again() -> None:
    for error in (http.client.RemoteDisconnected("closed"), http.client.BadStatusLine("?"), ConnectionResetError("reset")):
        api, calls = client(error, answer({"a": 1}))
        with pytest.raises(PrecioCensoError) as caught:
            api.topics()
        assert (caught.value.code, len(calls)) == ("network", 1)


def test_only_a_503_is_asked_again_of_the_errors_of_a_server() -> None:
    api, calls = client((503, {}, b"<html>"), answer({"a": 1}))
    assert api.topics() == {"a": 1}
    assert len(calls) == 2
    for status in (500, 502, 504):
        api, calls = client((status, {}, b"<html>"), answer({"a": 1}))
        with pytest.raises(PrecioCensoError, match=f"HTTP {status}"):
            api.topics()
        assert len(calls) == 1


def test_an_answer_cut_on_the_way_is_not_asked_again() -> None:
    asked = []

    class Half(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            asked.append(self.path)
            self.send_response(200)
            self.send_header("content-length", "100")
            self.end_headers()
            self.wfile.write(b'{"topics"')

        def log_message(self, *args: Any) -> None:
            pass

    server = HTTPServer(("127.0.0.1", 0), Half)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with pytest.raises(PrecioCensoError, match="broke on the way") as caught:
            PrecioCenso("test-key", base_url=f"http://127.0.0.1:{server.server_port}").topics()
    finally:
        server.shutdown()
        server.server_close()
    assert (caught.value.code, caught.value.status, len(asked)) == ("network", 200, 1)


def test_a_broken_good_answer_is_not_asked_again() -> None:
    api, calls = client((200, {}, b'{"topics": ['))
    with pytest.raises(PrecioCensoError, match="not valid JSON"):
        api.topics()
    assert len(calls) == 1


def test_an_answer_that_is_not_from_the_api() -> None:
    api, _ = client((403, {}, b"<html>"))
    with pytest.raises(PrecioCensoError, match="HTTP 403"):
        api.topics()


def test_product_ids() -> None:
    assert product_id("https://www.mercadolivre.com.br/x/up/MLBU123456") == "MLBU123456"
    assert product_id(" mla27172667 ") == "MLA27172667"
    with pytest.raises(PrecioCensoError):
        product_id("https://www.mercadolibre.com.ar/ofertas")


def test_a_key_pasted_badly_is_refused_without_showing_it() -> None:
    with pytest.raises(PrecioCensoError, match="^The key has a space") as caught:
        PrecioCenso("secret\nsecond")
    assert "secret" not in str(caught.value)


def test_the_key_comes_from_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PRECIOCENSO_KEY", raising=False)
    with pytest.raises(PrecioCensoError, match="plan=trial"):
        PrecioCenso()
    monkeypatch.setenv("PRECIOCENSO_KEY", "from-env")
    PrecioCenso()


def test_the_version_is_the_one_of_the_package() -> None:
    text = (pathlib.Path(__file__).parents[1] / "pyproject.toml").read_text(encoding="utf-8")
    found = re.search(r'^version = "([^"]+)"', text, re.MULTILINE)
    assert found and found.group(1) == __version__
