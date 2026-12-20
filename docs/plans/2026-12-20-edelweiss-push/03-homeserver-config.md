# Turn the push on at the homeserver

Status: ready-for-human

Blocked by: 01, 02, and Edelweiss ticket 11 deployed.

## Steps (owner)

- [ ] Pull `develop` on the homeserver's `cli/` checkout and restart `watch` (`./stop.sh && ./start.sh`).
- [ ] Write `cli/config/edelweiss.json` with `chmod 600`:
      `{"url": "https://edelweiss.varoa.my.id", "token": "<EDELWEISS_INGEST_TOKEN from the Portainer stack>"}`.
- [ ] Wait for the next :59 check. `watch.log` shows `edelweiss: pushed 17 (...)`, and the Edelweiss
      Seasons page lists every season, and `/admin` lists the whole roster.
- [ ] The check after that logs `edelweiss: up to date`.
