"""Telegram bot: the Anomaly reminder and the `/union` and `/content` commands. Missing config turns it all off."""

import asyncio
import json
import os
import threading
import time
from collections.abc import Callable
from datetime import datetime

import httpx

from ..blablalink import fetch
from ..sheets.writer import column_a, serial_to_iso
from ..store import Store
from ..union import data as union_data
from ..union.digest import render
from . import edelweiss

API = "https://api.telegram.org/bot{token}/{method}"
REMIND_HOURS = range(
    21, 24
)  # the :59 tick of 21, 22, 23 WIB; 00-07 stays quiet, 03:00 resets
ANOMALY_TAB = "Anomaly"


def load_config(store: Store) -> tuple[str, int] | None:
    """(token, chat id) from env or config/telegram.json, else None."""
    cfg = {}
    path = store.config_dir / "telegram.json"
    if path.exists():
        cfg = json.loads(path.read_text(encoding="utf-8"))
    token = os.environ.get("TELEGRAM_BOT_TOKEN") or cfg.get("bot_token")
    chat = os.environ.get("TELEGRAM_CHAT_ID") or cfg.get("chat_id")
    return (token, int(chat)) if token and chat else None


class TelegramError(Exception):
    """A failed Bot API call. Its text never holds the URL, which carries the bot token."""


class Bot:
    def __init__(self, token: str, chat_id: int, http: httpx.Client | None = None):
        self.token, self.chat_id = token, chat_id
        self.http = http or httpx.Client(timeout=40)

    def _call(self, method: str, **kw) -> dict:
        # httpx errors quote the URL; every caller logs or sends the error text
        try:
            r = self.http.post(API.format(token=self.token, method=method), **kw)
            r.raise_for_status()
        except httpx.HTTPStatusError as e:
            raise TelegramError(f"{method}: HTTP {e.response.status_code}") from None
        except httpx.HTTPError as e:
            raise TelegramError(f"{method}: {type(e).__name__}") from None
        return r.json()

    def send_message(self, text: str) -> None:
        self._call("sendMessage", data={"chat_id": self.chat_id, "text": text})

    def send_document(self, name: str, content: bytes, caption: str = "") -> None:
        self._call(
            "sendDocument",
            data={"chat_id": self.chat_id, "caption": caption},
            files={"document": (name, content, "text/html")},
        )

    def get_updates(self, offset: int, timeout: int = 25) -> list[dict]:
        r = self._call("getUpdates", data={"offset": offset, "timeout": timeout})
        return r.get("result", [])

    def commands(self, updates: list[dict]) -> list[str]:
        """Command texts from the allowed chat only; any other chat is ignored."""
        return [
            m["text"].split()[0].split("@")[0]
            for u in updates
            if (m := u.get("message"))
            and m.get("chat", {}).get("id") == self.chat_id
            and str(m.get("text", "")).startswith("/")
        ]


def should_remind(now: datetime, logged: bool) -> bool:
    return not logged and now.hour in REMIND_HOURS


def anomaly_logged(sheets, day: str) -> bool:
    return any(serial_to_iso(v) == day for v in column_a(sheets, ANOMALY_TAB))


def poll(
    bot: Bot,
    on_union: Callable[[], tuple[tuple[str, bytes] | None, str | None]],
    on_content: Callable[[], str],
    stop: threading.Event,
) -> None:
    """Long-poll loop for `/union` and `/content`. `on_union` gives the digest and an optional line sent after it,
    `on_content` the reply. Never raises; sleeps on errors so a dead bot costs nothing."""

    def union() -> None:
        doc, note = on_union()
        if doc:
            bot.send_document(*doc)
        else:
            bot.send_message("no union raid running right now")
        if note:
            bot.send_message(note)

    def content() -> None:
        bot.send_message(on_content())

    offset = 0
    while not stop.is_set():
        try:
            if not offset:  # skip commands queued while watch was down
                last = bot.get_updates(-1, timeout=0)
                offset = last[-1]["update_id"] + 1 if last else 1
            updates = bot.get_updates(offset)
            if updates:
                offset = updates[-1]["update_id"] + 1
            asked = bot.commands(updates)
            for name, answer in (("/union", union), ("/content", content)):
                if name not in asked:
                    continue
                try:
                    answer()
                # tell the owner, not only the log; one failed command must not drop the other
                except Exception as e:  # noqa: BLE001
                    print(f"telegram {name}: {type(e).__name__}: {e}", flush=True)
                    bot.send_message(f"{name} failed: {e}")
        except Exception as e:  # bot down, bad token  # noqa: BLE001
            print(f"telegram poll: {type(e).__name__}: {e}", flush=True)
            stop.wait(30)


def start_poller(
    store: Store,
    bot: Bot,
    log: Callable[[str], None],
    on_content: Callable[[], str],
) -> threading.Event:
    def push() -> str | None:
        try:
            if not (cfg := edelweiss.load_config(store)):
                return None
            # its own client: the token goes to Edelweiss only, no cookies ride along
            with httpx.Client() as http:
                return edelweiss.push(store, http, *cfg)
        except Exception as e:  # a bad edelweiss.json; push itself never raises  # noqa: BLE001
            return f"edelweiss: {type(e).__name__}"

    def union() -> tuple[tuple[str, bytes] | None, str | None]:
        async def run():
            async with fetch.make_client(fetch.load_cookie(store)) as client:
                await union_data.fetch_union(store, client, time.time(), live_only=True)

        asyncio.run(run())
        note = push()  # even with no live season, so reference-file changes go out
        u = union_data.build_union(store, None, time.time())
        if u.live is None:
            return None, note
        return (f"union-s{u.live}.html", render(u, u.live).encode()), note

    stop = threading.Event()
    threading.Thread(
        target=poll, args=(bot, union, on_content, stop), daemon=True
    ).start()
    log("telegram: listening for /union and /content")
    return stop


def remind(store: Store, sheets, now: datetime, day: str) -> str:
    """One log line, or '' when off or quiet. Never raises, and reads the sheet only inside the reminder hours."""
    try:
        cfg = load_config(store)
        if not cfg:
            return ""  # off: silent
        if now.hour not in REMIND_HOURS:
            return ""
        if not should_remind(now, anomaly_logged(sheets, day)):
            return "telegram: anomaly logged"
        Bot(*cfg).send_message(f"Anomaly for {day} is not logged yet.")
        return "telegram: reminded"
    except Exception as e:  # noqa: BLE001
        return f"telegram: {type(e).__name__}: {e}"


def notify(store: Store, text: str) -> bool:
    """Send `text` to the owner. False when off or the send failed; never raises."""
    try:
        cfg = load_config(store)
        if not cfg:
            return False
        Bot(*cfg).send_message(text)
        return True
    except Exception:  # noqa: BLE001
        return False
