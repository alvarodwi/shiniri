import json
from datetime import datetime

import httpx

from shiniri_cli import telegram
from shiniri_cli.profile import WIB
from shiniri_cli.telegram import Bot, should_remind
from shiniri_cli.union import UnionData
from shiniri_cli.union_digest import render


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

    telegram.poll(B("t", 1, httpx.Client()), lambda: None, stop)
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
    telegram.poll(B("t", 1, httpx.Client()), boom, stop)
    assert calls == [-1, 8]
    assert sent == ["/union failed: in maintenance"]
