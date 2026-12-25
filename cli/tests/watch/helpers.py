"""Shared by the watch tests."""

import asyncio
import copy
import json
from datetime import UTC, datetime

import httpx
from conftest import PROFILE_FIXTURE

from shiniri_cli.watch.profile import check_once

NOON = datetime(2026, 11, 20, 5, 0, tzinfo=UTC)  # 12:00 WIB, game day 2026-11-20


def client_for(responses: dict[str, dict], seen: list | None = None):
    def handler(req):
        if seen is not None:
            seen.append(json.loads(req.content))
        return httpx.Response(200, json=responses[req.url.path.rsplit("/", 1)[1]])

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def daily(points):
    body = copy.deepcopy(PROFILE_FIXTURE["daily"])
    body["data"]["daily_progress"][0]["daily_mission_received_points"] = points
    return body


def make_write(writes):
    return lambda row, day: writes.append((row, day)) or "'Profile'!A5:AU5"


def run_check(store, now, points, write, clears=None):
    c = client_for(
        {
            "GetUserDailyContentsProgress": daily(points),
            "GetUserProfileBasicInfo": PROFILE_FIXTURE["basic"],
            "GetUserProfileOutpostInfo": PROFILE_FIXTURE["outpost"],
        }
    )
    return asyncio.run(check_once(store, now, c, "42", write, clears=clears))


def fake_clears(calls, text="Campaign +3 · Tower +0"):
    async def run():
        calls.append(1)
        return text

    return run
