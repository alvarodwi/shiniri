import pytest


def test_run_dispatches_watch(monkeypatch):
    import sys

    from shiniri_cli import cli

    called = []
    monkeypatch.setattr(sys, "argv", ["shiniri-cli", "watch"])
    monkeypatch.setattr(
        "shiniri_cli.watch.loop.watch", lambda store, **kw: called.append(store)
    )
    monkeypatch.setattr("shiniri_cli.cli.main", lambda root: called.append("shell"))
    handlers = {}
    monkeypatch.setattr("signal.signal", lambda sig, h: handlers.__setitem__(sig, h))
    cli.run()
    assert len(called) == 1 and called[0] != "shell"
    import signal

    with pytest.raises(
        KeyboardInterrupt
    ):  # SIGTERM takes the same clean exit as Ctrl+C
        handlers[signal.SIGTERM](signal.SIGTERM, None)
