"""One self-contained HTML file of a union season: sortable hits, missed filter, no network."""

from html import escape

from .union import UnionData
from .union_queries import hits, missed

PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width">
<title>{title}</title><style>body{{font:14px sans-serif;margin:1rem;background:#111;color:#eee}}
table{{border-collapse:collapse}}th,td{{padding:.25rem .6rem;border-bottom:1px solid #333;text-align:left}}
th{{cursor:pointer}}input{{margin:.5rem 0;padding:.3rem}}</style>
<h1>{title}</h1><p>{summary}</p>
<h2>Missed</h2>{missed}<h2>Hits</h2><input id=q placeholder="filter (name, normal, hard…)">{hits}
<script>
const t=document.getElementById('hits'),q=document.getElementById('q');
q.oninput=()=>{{for(const r of t.tBodies[0].rows)r.hidden=!r.textContent.toLowerCase().includes(q.value.toLowerCase())}};
t.tHead.onclick=e=>{{const i=e.target.cellIndex,b=t.tBodies[0],d=e.target.d=!e.target.d?1:-1;
const v=r=>r.cells[i].textContent,n=x=>parseFloat(x.replace(/[^0-9.]/g,''));
[...b.rows].sort((a,c)=>(isNaN(n(v(a)))||isNaN(n(v(c)))?v(a).localeCompare(v(c)):n(v(a))-n(v(c)))*d).forEach(r=>b.append(r))}};
</script>"""


def _table(res, id_: str) -> str:
    head = "".join(f"<th>{escape(str(c))}</th>" for c in res.columns)
    body = "".join(
        "<tr>" + "".join(f"<td>{escape(str(c))}</td>" for c in r) + "</tr>"
        for r in res.rows
    )
    return (
        f"<table id={id_}><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>"
    )


def render(u: UnionData, n: int) -> str:
    h, m = hits(u, n, []), missed(u, n)
    return PAGE.format(
        title=f"Union Raid s{n}",
        summary=escape(f"{h.summary} · {m.summary}"),
        missed=_table(m, "missed"),
        hits=_table(h, "hits"),
    )
