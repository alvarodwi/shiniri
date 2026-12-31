import json
from datetime import datetime

import httpx

from shiniri_cli.gametime import WIB
from shiniri_cli.union.data import UnionData
from shiniri_cli.union.digest import render
from shiniri_cli.watch import telegram
from shiniri_cli.watch.telegram import Bot, should_remind


def at(h, m=59):
    return datetime(2026, 12, 3, h, m, tzinfo=WIB)


def test_should_remind_window():
    assert not should_remind(at(20), False)
    assert should_remind(at(21), False)
    assert should_remind(at(23), False)
    assert not should_remind(at(0), False)
    assert not should_remind(at(22), True)


class Sheet:
    def __init__(self, col):
        self.col = col

    def get_values(self, range_, unformatted=False):
        return [[v] for v in self.col]


def test_anomaly_logged_reads_text_and_serial():
    assert telegram.anomaly_logged(Sheet(["date", "2026-12-03"]), "2026-12-03")
    assert not telegram.anomaly_logged(Sheet(["date", "2026-12-02"]), "2026-12-03")


def test_foreign_chat_ignored():
    bot = Bot("t", 1, httpx.Client())
    ups = [
        {"message": {"chat": {"id": 2}, "text": "/union"}},
        {"message": {"chat": {"id": 1}, "text": "/union@my_bot"}},
    ]
    assert bot.commands(ups) == ["/union"]


def test_remind_sends_once_and_never_raises(store, monkeypatch):
    sent = []
    monkeypatch.setattr(Bot, "send_message", lambda self, t: sent.append(t))
    store.config_dir.mkdir(exist_ok=True)
    (store.config_dir / "telegram.json").write_text(
        json.dumps({"bot_token": "t", "chat_id": 1})
    )
    assert (
        telegram.remind(store, Sheet(["date"]), at(21), "2026-12-03")
        == "telegram: reminded"
    )
    assert len(sent) == 1
    telegram.remind(store, Sheet(["date", "2026-12-03"]), at(22), "2026-12-03")
    assert len(sent) == 1
    monkeypatch.setattr(Bot, "send_message", lambda self, t: 1 / 0)
    assert "ZeroDivisionError" in telegram.remind(
        store, Sheet(["date"]), at(23), "2026-12-03"
    )


def test_remind_unconfigured(store, monkeypatch):
    monkeypatch.delenv("TELEGRAM_BOT_TOKEN", raising=False)
    assert telegram.remind(store, Sheet([]), at(21), "d") == ""


def test_render_has_no_external_urls():
    html = render(UnionData({1: {}}, [], {}, None, None), 1)
    assert "http" not in html and "<table" in html


def no_content():
    raise AssertionError("/content was not asked")


def _ask(on_union, on_content, *texts):
    """The replies to `texts`, all sent in one batch of updates."""
    import threading

    sent, stop = [], threading.Event()

    class B(Bot):
        def get_updates(self, offset, timeout=25):
            if offset == -1:
                return []
            stop.set()
            return [
                {"update_id": i, "message": {"chat": {"id": 1}, "text": t}}
                for i, t in enumerate(texts, 1)
            ]

        def send_message(self, text):
            sent.append(text)

    telegram.poll(B("t", 1, httpx.Client()), on_union, on_content, stop)
    return sent


def test_content_command_replies_with_the_result():
    assert _ask(no_content, lambda: "content: nothing new", "/content") == [
        "content: nothing new"
    ]


def test_a_failed_command_replies_and_does_not_drop_the_other():
    def boom():
        raise ValueError("no sheets.json")

    assert _ask(lambda: (None, None), boom, "/content", "/union") == [
        "no union raid running right now",
        "/content failed: no sheets.json",
    ]
    assert _ask(boom, lambda: "content: nothing new", "/content", "/union") == [
        "/union failed: no sheets.json",
        "content: nothing new",
    ]


def test_poll_replies_when_no_live_season():
    import threading

    sent, stop = [], threading.Event()

    class B(Bot):
        def get_updates(self, offset, timeout=25):
            if offset == -1:
                return []
            stop.set()
            return [{"update_id": 1, "message": {"chat": {"id": 1}, "text": "/union"}}]

        def send_message(self, text):
            sent.append(text)

    telegram.poll(B("t", 1, httpx.Client()), lambda: (None, None), no_content, stop)
    assert sent == ["no union raid running right now"]


def test_poll_skips_backlog_and_reports_failure():
    import threading

    sent, calls, stop = [], [], threading.Event()
    cmd = {"chat": {"id": 1}, "text": "/union"}

    class B(Bot):
        def get_updates(self, offset, timeout=25):
            calls.append(offset)
            if offset == -1:
                return [{"update_id": 7, "message": cmd}]  # old, before startup
            stop.set()
            return [{"update_id": 8, "message": cmd}]

        def send_message(self, text):
            sent.append(text)

    def boom():
        raise ValueError("in maintenance")

    stop.wait = lambda _: None
    telegram.poll(B("t", 1, httpx.Client()), boom, no_content, stop)
    assert calls == [-1, 8]
    assert sent == ["/union failed: in maintenance"]


def _union_command(store, monkeypatch, put):
    """`/union` through start_poller's callback and the real poll loop, with a stub bot and the
    Edelweiss push on `put`. Returns the replies."""
    import threading
    import time

    from shiniri_cli.blablalink import fetch
    from shiniri_cli.union import data as union

    real_client, real_poll = httpx.Client, telegram.poll
    monkeypatch.setattr(
        httpx, "Client", lambda **kw: real_client(transport=httpx.MockTransport(put))
    )
    monkeypatch.setattr(fetch, "load_cookie", lambda s: {"game_openid": "me"})

    async def no_live(store_, client, now, live_only=False):
        assert live_only
        return {}

    monkeypatch.setattr(union, "fetch_union", no_live)
    callbacks, sent, stop = [], [], threading.Event()
    monkeypatch.setattr(
        telegram, "poll", lambda bot, cb, on_content, stop_: callbacks.append(cb)
    )

    class B(Bot):
        def get_updates(self, offset, timeout=25):
            if offset == -1:
                return []
            stop.set()
            return [{"update_id": 1, "message": {"chat": {"id": 1}, "text": "/union"}}]

        def send_message(self, text):
            sent.append(text)

    bot = B("t", 1, real_client())
    telegram.start_poller(store, bot, lambda line: None, no_content)
    while not callbacks:  # start_poller hands the callback to poll on its own thread
        time.sleep(0.01)
    real_poll(bot, callbacks[0], no_content, stop)
    return sent


def _configure_edelweiss(
    store, monkeypatch, cfg='{"url": "https://e", "token": "sekret"}'
):
    monkeypatch.delenv("EDELWEISS_URL", raising=False)
    monkeypatch.delenv("EDELWEISS_INGEST_TOKEN", raising=False)
    store.config_dir.mkdir(parents=True, exist_ok=True)
    (store.config_dir / "edelweiss.json").write_text(cfg, encoding="utf-8")


def test_union_command_pushes_after_the_digest(store, monkeypatch):
    seen = []

    def put(req):
        seen.append((req.url.path, req.headers["authorization"]))
        return httpx.Response(204)

    _configure_edelweiss(store, monkeypatch)
    sent = _union_command(store, monkeypatch, put)
    assert seen and all(auth == "Bearer sekret" for _, auth in seen)
    assert sent[0] == "no union raid running right now"
    assert sent[1].startswith("edelweiss: pushed ") and len(sent) == 2
    assert not any("sekret" in m for m in sent)


def test_union_command_failed_push_still_sends_the_digest(store, monkeypatch):
    def down(req):
        raise httpx.ConnectError("refused")

    _configure_edelweiss(store, monkeypatch)
    sent = _union_command(store, monkeypatch, down)
    assert sent[0] == "no union raid running right now"
    assert sent[1].startswith("edelweiss: ConnectError on ") and "sekret" not in sent[1]


def test_union_command_bad_config_is_a_line(store, monkeypatch):
    _configure_edelweiss(store, monkeypatch, cfg="{not json")
    sent = _union_command(store, monkeypatch, lambda req: httpx.Response(204))
    assert sent == ["no union raid running right now", "edelweiss: JSONDecodeError"]


def test_union_command_without_config_is_unchanged(store, monkeypatch):
    monkeypatch.delenv("EDELWEISS_URL", raising=False)
    monkeypatch.delenv("EDELWEISS_INGEST_TOKEN", raising=False)

    def put(req):
        raise AssertionError("no push without config")

    assert _union_command(store, monkeypatch, put) == [
        "no union raid running right now"
    ]


def test_bot_errors_never_carry_the_token():
    import pytest

    def handler(req):
        if req.url.path.endswith("/sendMessage"):
            return httpx.Response(429)
        raise httpx.ConnectError(f"failed for {req.url}")

    bot = Bot("123:SECRET", 1, httpx.Client(transport=httpx.MockTransport(handler)))
    with pytest.raises(telegram.TelegramError) as status:
        bot.send_message("hi")
    with pytest.raises(telegram.TelegramError) as transport:
        bot.get_updates(0)
    assert str(status.value) == "sendMessage: HTTP 429"
    assert str(transport.value) == "getUpdates: ConnectError"
    for e in (status.value, transport.value):  # nor in a printed traceback's chain
        assert e.__cause__ is None and e.__suppress_context__
