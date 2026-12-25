import asyncio
import json

import httpx
import pytest

from shiniri_cli.content import assets
from shiniri_cli.content.assets import QUALITY, Job


@pytest.fixture(autouse=True)
def data_present(monkeypatch, tmp_path_factory):
    """main_async must not depend on the real cli/data/: point it at a store whose roledata is complete."""
    from shiniri_cli.store import Store

    root = tmp_path_factory.mktemp("cli")
    store = Store(root)
    store.save_raw("nikke_list_en", [{"resource_id": 1}])
    store.save_raw("roledata/1", {"character_costume_list": []})
    monkeypatch.setattr(assets, "STORE_ROOT", root)


def fake_encode(data, args):
    fake_encode.args = args
    return b"WEBP" + data


def client_for(handler):
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def reply(ctype, body=b"X", status=200):
    return lambda req: httpx.Response(
        status, content=body, headers={"content-type": ctype}
    )


def leftovers(root):
    return list(root.rglob("*.tmp"))


def test_html_200_is_not_saved(tmp_path):
    dest = tmp_path / "item" / "x.webp"
    result = asyncio.run(
        assets.download(
            client_for(reply("text/html")),
            Job("https://x/a.png", dest, None),
            fake_encode,
        )
    )
    assert result.startswith("failed")
    assert not dest.exists() and not leftovers(tmp_path)


def test_existing_file_is_skipped_without_request(tmp_path):
    dest = tmp_path / "a.webp"
    dest.write_bytes(b"OLD")
    calls = []

    def handler(req):
        calls.append(req)
        return httpx.Response(
            200, content=b"NEW", headers={"content-type": "image/webp"}
        )

    result = asyncio.run(
        assets.download(
            client_for(handler), Job("https://x/a.webp", dest, None), fake_encode
        )
    )
    assert result == "skipped" and calls == [] and dest.read_bytes() == b"OLD"


def test_webp_saved_as_is(tmp_path):
    dest = tmp_path / "a.webp"
    result = asyncio.run(
        assets.download(
            client_for(reply("image/webp", b"RAW")),
            Job("https://x/a.webp", dest, None),
            fake_encode,
        )
    )
    assert result == "new" and dest.read_bytes() == b"RAW"


def test_png_is_encoded(tmp_path):
    dest = tmp_path / "a.webp"
    result = asyncio.run(
        assets.download(
            client_for(reply("image/png; charset=binary", b"P")),
            Job("https://x/a.png", dest, None),
            fake_encode,
        )
    )
    assert (
        result == "new"
        and dest.read_bytes() == b"WEBPP"
        and fake_encode.args == QUALITY
    )


def test_encode_failure_leaves_nothing(tmp_path):
    def bad(data, args):
        raise RuntimeError("bad")

    dest = tmp_path / "a.webp"
    result = asyncio.run(
        assets.download(
            client_for(reply("image/png")), Job("https://x/a.png", dest, None), bad
        )
    )
    assert result == "failed: RuntimeError: bad"
    assert not dest.exists() and not leftovers(tmp_path)


def test_one_failure_does_not_stop_others(tmp_path):
    def handler(req):
        if req.url.path == "/b.webp":
            return httpx.Response(404)
        return httpx.Response(200, content=b"W", headers={"content-type": "image/webp"})

    jobs = [Job(f"https://x/{n}.webp", tmp_path / f"{n}.webp", None) for n in "abc"]
    out = asyncio.run(assets.run(client_for(handler), jobs, fake_encode))
    assert len(out["new"]) == 2 and len(out["failed"]) == 1
    assert out["failed"][0][0] == tmp_path / "b.webp"


def test_duplicate_dest_runs_once(tmp_path):
    calls = []

    def handler(req):
        calls.append(req)
        return httpx.Response(200, content=b"W", headers={"content-type": "image/webp"})

    dest = tmp_path / "a.webp"
    jobs = [Job("https://x/1.webp", dest, None), Job("https://x/2.webp", dest, None)]
    asyncio.run(assets.run(client_for(handler), jobs, fake_encode))
    assert len(calls) == 1


def test_nikke_jobs_paths(tmp_path):
    from shiniri_cli.blablalink.fetch import cdn_url

    assert assets.nikke_jobs([{"resource_id": 90}], tmp_path) == (
        [
            Job(
                cdn_url("character/si/si_c090_00_s.webp"),
                tmp_path / "nikke/si/c090.webp",
                None,
            ),
        ],
        [],
    )


def test_nikke_jobs_skips_bad_entries(tmp_path):
    jobs, bad = assets.nikke_jobs(
        [{"resource_id": 1}, {}, {"resource_id": "x"}, "s", {"resource_id": True}],
        tmp_path,
    )
    assert [j.dest.name for j in jobs] == ["c001.webp"]
    assert bad == [
        "nikke list entry 1: bad resource_id",
        "nikke list entry 2: bad resource_id",
        "nikke list entry 3: bad resource_id",
        "nikke list entry 4: bad resource_id",
    ]


@pytest.mark.parametrize(
    "handler",
    [
        lambda req: httpx.Response(404),
        reply("text/html", b"<html>"),
        reply("application/json", b'{"a": 1}'),
    ],
)
def test_nikke_list_failure_writes_nothing(tmp_path, monkeypatch, capsys, handler):
    monkeypatch.setattr(assets.shutil, "which", lambda name: "/usr/bin/cwebp")
    code = asyncio.run(assets.main_async(client_for(handler), tmp_path, kinds=["si"]))
    out = capsys.readouterr().out
    assert code == 1 and list(tmp_path.iterdir()) == []
    assert out.count(f"nikke list failed: {assets.NIKKE_LIST}") == 1


def test_failure_reason_is_one_named_line(tmp_path):
    def timeout(req):
        raise httpx.ReadTimeout("")

    result = asyncio.run(
        assets.download(
            client_for(timeout), Job("https://x/a.webp", tmp_path / "a.webp", None)
        )
    )
    assert result == "failed: ReadTimeout: "
    result = asyncio.run(
        assets.download(
            client_for(lambda req: httpx.Response(404)),
            Job("https://x/a.webp", tmp_path / "a.webp", None),
        )
    )
    assert result.startswith("failed: HTTPStatusError: ") and "\n" not in result


def test_invalid_url_fails_only_that_file(tmp_path):
    jobs = [
        Job("https://x/a.webp", tmp_path / "a.webp", None),
        Job("http://a:notaport/x", tmp_path / "b.webp", None),
    ]
    out = asyncio.run(assets.run(client_for(reply("image/webp")), jobs, fake_encode))
    assert len(out["new"]) == 1 and out["failed"][0][0] == tmp_path / "b.webp"


def test_missing_cwebp_stops_before_download(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(assets.shutil, "which", lambda name: None)
    calls = []
    code = asyncio.run(
        assets.main_async(client_for(lambda req: calls.append(req)), tmp_path)
    )
    assert code == 1 and calls == [] and "cwebp not found" in capsys.readouterr().out


def _seed_costume(store, rids=(19,)):
    store.save_raw("nikke_list_en", [{"resource_id": r} for r in rids])
    store.save_raw(
        "roledata/19",
        {
            "character_costume_list": [
                {
                    "id": 130007,
                    "resource_id": 19,
                    "costume_index": 1,
                    "is_hidden": False,
                },
                {
                    "id": 130008,
                    "resource_id": 19,
                    "costume_index": 2,
                    "is_hidden": True,
                },
            ]
        },
    )


def test_skin_jobs_cover_every_kind_and_skin(store, tmp_path):
    from shiniri_cli.blablalink.fetch import cdn_url

    store.save_raw("nikke_list_en", [{"resource_id": 19}])
    store.save_raw(
        "roledata/19",
        {
            "character_costume_list": [
                {"id": 1, "resource_id": 19, "costume_index": i, "is_hidden": i == 3}
                for i in (1, 2, 3)
            ]
        },
    )

    def jobs(fmt, dest, skins):
        return [
            Job(cdn_url(fmt.format(s)), tmp_path / dest.format(s), None) for s in skins
        ]

    assert assets.skin_jobs(store, tmp_path, "si") == jobs(
        "character/si/si_c019_{}_s.webp", "nikke/si/si_c019_{}_s.webp", ["01", "02"]
    )
    assert assets.skin_jobs(store, tmp_path, "mi") == jobs(
        "character/mi/mi_c019_{}_s.webp",
        "nikke/mi/mi_c019_{}_s.webp",
        ["00", "01", "02"],
    )
    assert assets.skin_jobs(store, tmp_path, "full") == jobs(
        "character/full/c019_{}.webp", "nikke/full/c019_{}.webp", ["00", "01", "02"]
    )


def test_main_stops_before_any_request_when_roledata_missing(
    store, tmp_path, monkeypatch, capsys
):
    monkeypatch.setattr(assets.shutil, "which", lambda name: "/usr/bin/cwebp")
    store.save_raw("nikke_list_en", [{"resource_id": 19}, {"resource_id": 20}])
    calls = []
    code = asyncio.run(
        assets.main_async(
            client_for(lambda req: calls.append(req)), tmp_path, store=store
        )
    )
    out = capsys.readouterr().out
    assert code == 1 and calls == []
    assert "roledata missing for 2 Nikkes (first: 19, 20); run sync first" in out


def test_main_downloads_costume_images(store, tmp_path, monkeypatch):
    from shiniri_cli.blablalink.fetch import cdn_url

    monkeypatch.setattr(assets.shutil, "which", lambda name: "/usr/bin/cwebp")
    _seed_costume(store)
    mi = cdn_url("character/mi/mi_c019_01_s.webp")
    seen = []

    def handler(req):
        seen.append(str(req.url))
        if str(req.url) == cdn_url(assets.NIKKE_LIST):
            return httpx.Response(200, json=[{"resource_id": 19}])
        return httpx.Response(
            200, content=b"IMG", headers={"content-type": "image/webp"}
        )

    asyncio.run(assets.main_async(client_for(handler), tmp_path, store=store))
    assert (tmp_path / "nikke/mi/mi_c019_01_s.webp").read_bytes() == b"IMG"
    seen.clear()
    asyncio.run(assets.main_async(client_for(handler), tmp_path, store=store))
    assert mi not in seen


def test_main_stops_when_there_is_no_nikke_list(store, tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(assets.shutil, "which", lambda name: "/usr/bin/cwebp")
    (store.raw_dir / "nikke_list_en.json").unlink()
    calls = []
    code = asyncio.run(
        assets.main_async(
            client_for(lambda req: calls.append(req)), tmp_path, store=store
        )
    )
    assert code == 1 and calls == [] and "run sync first" in capsys.readouterr().out


INDEX = [
    {
        "id": 1,
        "name": "Kraken",
        "rid": {"Iron": "bbg004", "Fire": "bbg004"},
        "grade": "Boss",
    },
    {
        "id": 2,
        "name": "Ultra",
        "rid": {"Electric": "bbg006", "Water": "bbg006_w"},
        "grade": "Boss",
    },
    {"id": 3, "name": "Rapture", "rid": {"Fire": "nbg001"}, "grade": "Normal"},
    {"id": 4, "name": "Blacksmith", "rid": {"Water": "cbg002"}, "grade": "Centurion"},
    {"id": 5, "name": "Grunt", "rid": {"Wind": "ebg003"}, "grade": "Elite"},
]


PNG = reply("image/png", b"P")


def boss_site(index, calls=None, img=PNG):
    def handler(req):
        if calls is not None:
            calls.append(str(req.url))
        if str(req.url) == assets.BESTIARY:
            return index(req) if callable(index) else httpx.Response(200, json=index)
        return img(req)

    return client_for(handler)


def run_boss(tmp_path, client, kinds=("boss",)):
    return asyncio.run(
        assets.main_async(client, tmp_path / "img", kinds=kinds, encode=fake_encode)
    )


@pytest.fixture
def has_cwebp(monkeypatch):
    monkeypatch.setattr(assets.shutil, "which", lambda name: "/usr/bin/cwebp")


def test_boss_run_writes_lookup_and_one_file_per_distinct_image(tmp_path, has_cwebp):
    calls = []
    assert run_boss(tmp_path, boss_site(INDEX, calls)) == 0
    assert json.loads((tmp_path / "bosses.json").read_text()) == {
        "Kraken": {"Iron": "bbg004", "Fire": "bbg004"},
        "Ultra": {"Electric": "bbg006", "Water": "bbg006_w"},
        "Blacksmith": {"Water": "cbg002"},
    }
    files = sorted(p.name for p in (tmp_path / "img" / "boss").iterdir())
    assert files == ["bbg004.webp", "bbg006.webp", "bbg006_w.webp", "cbg002.webp"]
    assert (tmp_path / "img/boss/bbg004.webp").read_bytes() == b"WEBPP"
    assert assets.BOSS_IMG.format("bbg004") in calls
    assert not any("nbg001" in c for c in calls)
    assert cdn_list() not in calls  # boss-only needs no Nikke list


def cdn_list():
    from shiniri_cli.blablalink.fetch import cdn_url

    return cdn_url(assets.NIKKE_LIST)


def test_boss_only_needs_no_roledata(tmp_path, has_cwebp, monkeypatch):
    from shiniri_cli.store import Store

    monkeypatch.setattr(assets, "STORE_ROOT", tmp_path / "empty")
    assert run_boss(tmp_path, boss_site(INDEX)) == 0
    assert Store(tmp_path / "empty").load_raw("nikke_list_en", None) is None


def test_boss_only_still_needs_cwebp(tmp_path, monkeypatch):
    monkeypatch.setattr(assets.shutil, "which", lambda name: None)
    calls = []
    assert run_boss(tmp_path, boss_site(INDEX, calls)) == 1 and calls == []


@pytest.mark.parametrize(
    "index",
    [
        lambda req: httpx.Response(500),
        lambda req: httpx.Response(200, json={"a": 1}),
        lambda req: httpx.Response(
            200, content=b"<html>", headers={"content-type": "text/html"}
        ),
    ],
)
def test_broken_index_keeps_lookup_and_fails(tmp_path, has_cwebp, capsys, index):
    (tmp_path / "bosses.json").write_text("OLD")
    assert run_boss(tmp_path, boss_site(index)) == 1
    assert (tmp_path / "bosses.json").read_text() == "OLD"
    assert (
        capsys.readouterr().out.count(f"bestiary index failed: {assets.BESTIARY}") == 1
    )


def test_broken_index_does_not_stop_nikke_art(store, tmp_path, has_cwebp):
    store.save_raw("nikke_list_en", [{"resource_id": 19}])
    store.save_raw("roledata/19", {"character_costume_list": []})

    def handler(req):
        if str(req.url) == assets.BESTIARY:
            return httpx.Response(500)
        if str(req.url) == cdn_list():
            return httpx.Response(200, json=[{"resource_id": 19}])
        return httpx.Response(200, content=b"W", headers={"content-type": "image/webp"})

    code = asyncio.run(
        assets.main_async(
            client_for(handler), tmp_path / "img", store=store, encode=fake_encode
        )
    )
    assert code == 1 and (tmp_path / "img/nikke/si/c019.webp").exists()
    assert not (tmp_path / "bosses.json").exists()


def test_nikke_kinds_make_no_bestiary_request(store, tmp_path, has_cwebp):
    store.save_raw("nikke_list_en", [{"resource_id": 19}])
    store.save_raw("roledata/19", {"character_costume_list": []})
    for kinds in (["si"], ["mi"]):
        calls = []

        def handler(req, calls=calls):
            calls.append(str(req.url))
            if str(req.url) == cdn_list():
                return httpx.Response(200, json=[])
            return httpx.Response(
                200, content=b"W", headers={"content-type": "image/webp"}
            )

        asyncio.run(
            assets.main_async(client_for(handler), tmp_path, store=store, kinds=kinds)
        )
        assert assets.BESTIARY not in calls


def test_bad_boss_entries_are_skipped_and_reported(tmp_path, has_cwebp, capsys):
    index = [
        INDEX[0],
        {"name": "", "rid": {"Fire": "a"}, "grade": "Boss"},
        {"name": "X", "rid": "a", "grade": "Boss"},
        {"name": "Y", "rid": {"Fire": 3}, "grade": "Boss"},
        {"name": "Z", "rid": {"Fire": "../up"}, "grade": "Boss"},
        "s",
    ]
    assert run_boss(tmp_path, boss_site(index)) == 1
    assert list(json.loads((tmp_path / "bosses.json").read_text())) == ["Kraken"]
    out = capsys.readouterr().out
    assert [
        n for n in range(1, 6) if f"bestiary entry {n}: bad name or rid" in out
    ] == [1, 2, 3, 4, 5]
    assert not (tmp_path / "up.webp").exists()


def test_wrapper_only_flag():
    import importlib.util
    from pathlib import Path

    spec = importlib.util.spec_from_file_location(
        "assets_tool", Path(assets.__file__).parents[3] / "tools" / "assets.py"
    )
    tool = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(tool)
    assert tool.parse([]) == list(assets.KINDS)
    assert tool.parse(["--only", "boss", "--only", "si"]) == ["boss", "si"]
    assert tool.parse(["--only", "full"]) == ["full"]
    with pytest.raises(SystemExit):
        tool.parse(["--only", "big"])
