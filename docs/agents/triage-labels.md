# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the `Status:` values written in the `proposal.md` of a change under `openspec/changes/`.

| Label in mattpocock/skills | `Status:` value   | Meaning                                  |
| -------------------------- | ----------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`    | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`      | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent` | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human` | Requires human implementation            |
| `wontfix`                  | `wontfix`         | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), set the `Status:` line near the top of `proposal.md` to the corresponding value from this table.

Edit the `Status:` column to match whatever vocabulary you actually use.
