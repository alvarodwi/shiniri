import json
from datetime import UTC, datetime

import publish_news


def seed(store, id_, title, published):
    ts = int(datetime.fromisoformat(published).replace(tzinfo=UTC).timestamp())
    store.save_raw(
        f"news/{id_}",
        {
            "content_id": id_,
            "title": title,
            "pub_timestamp": str(ts),
            "content": f"<p>body {id_}</p>",
        },
    )


def seed_all(store):
    seed(store, "a", "Update on March 15", "2023-03-13")
    seed(
        store, "b", "Update on March 15", "2023-03-14"
    )  # a second note, same update date
    seed(store, "c", "Developer's Note November 2022", "2022-11-20")
    seed(store, "d", "Developer's Note November 2022", "2022-11-25")
    seed(store, "e", "Maintenance notice", "2023-03-01")


def test_index_lists_both_notes_of_a_pair_newest_first_and_skips_others(
    store, tmp_path
):
    out = tmp_path / "out"
    seed_all(store)
    assert publish_news.publish(store, out) == (4, 4)
    index = json.loads((out / "index.json").read_text(encoding="utf-8"))
    assert [(r["id"], r["kind"], r["date"]) for r in index] == [
        ("b", "patch", "2023-03-15"),
        ("a", "patch", "2023-03-15"),
        ("d", "dev", "2022-11-01"),
        ("c", "dev", "2022-11-01"),
    ]
    assert index[0]["title"] == "Update on March 15" and index[0][
        "published"
    ].startswith("2023-03-14")
    assert sorted(p.name for p in out.iterdir()) == [
        "a.md",
        "b.md",
        "c.md",
        "d.md",
        "index.json",
    ]
    assert "body b" in (out / "b.md").read_text(encoding="utf-8")


def test_rerun_keeps_existing_notes_and_force_rewrites(store, tmp_path):
    out = tmp_path / "out"
    seed_all(store)
    publish_news.publish(store, out)
    (out / "a.md").write_text("edited", encoding="utf-8")
    assert publish_news.publish(store, out)[0] == 0
    assert (out / "a.md").read_text(encoding="utf-8") == "edited"
    assert publish_news.publish(store, out, force=True)[0] == 4
    assert "body a" in (out / "a.md").read_text(encoding="utf-8")


def test_a_note_gone_from_the_store_stays_published(store, tmp_path):
    out = tmp_path / "out"
    seed_all(store)
    publish_news.publish(store, out)
    (store.raw_dir / "news" / "e.json").unlink()
    (store.raw_dir / "news" / "a.json").unlink()
    publish_news.publish(store, out)
    assert (out / "a.md").exists()
