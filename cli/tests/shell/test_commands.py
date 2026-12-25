import pytest

from shiniri_cli.shell.commands import UNION_COMMANDS, parse_command
from shiniri_cli.union.queries import QueryError


def test_parse_command():
    c = parse_command("!mi s44", UNION_COMMANDS)
    assert (c.name, c.args, c.force) == ("missed", ["s44"], True)
    assert parse_command("sync").name == "sync" and parse_command("u").name == "union"
    with pytest.raises(QueryError, match="unknown command"):
        parse_command("cl")


def test_cookie_never_taken_inline():
    assert parse_command("cookie game_token=t; game_openid=o").args == []


def test_union_parse():
    assert parse_command("s45 x", UNION_COMMANDS).name == "season"
    assert parse_command("s45", UNION_COMMANDS).args == ["s45"]
    assert parse_command("mi s44", UNION_COMMANDS).args == ["s44"]
    assert parse_command("growth alpha + bravo two", UNION_COMMANDS).args == [
        "alpha",
        "bravo two",
    ]
    assert parse_command("member bravo two", UNION_COMMANDS).args == ["bravo two"]
