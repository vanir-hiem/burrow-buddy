# Burrow Buddy data model

Burrow Buddy keeps its data in JSON files, two append-only logs and Notion, not in a SQL database. This page draws that data as a logical relational model: 36 tables with primary keys, foreign keys, junction tables and crow's-foot cardinality. 32 are stored in six places (`state.json`, `settings.json`, `secrets.bin`, two `.jsonl` logs and Notion), 4 are fixed lookup lists in code, and 2 more are planned.

The model was read from the app's code at 0.25.0 (8 December 2026), and the field names are the real ones. In 0.26.0 the Hub moved to [burrow-hub](https://github.com/vanir-hiem/burrow-hub), so sections 3 and 4 now describe that app's data. The rest is unchanged.

The diagrams also come as an interactive page with light and dark themes: download [data-model/data-model.html](data-model/data-model.html) and open it in a browser.

Box colours show where each table lives: teal is `state.json`, blue is `settings.json` or `secrets.bin`, brown is a `.jsonl` log, dark grey is Notion, light grey is a fixed list in code, and a dashed box is planned but not built.

## 1. Clan intake and the Notion clan hub

![Clan intake ERD](data-model/intake.png)

## 2. Adoption numbers and Claude (MCP) access

![Adoption and MCP ERD](data-model/adoption.png)

## 3. Hub permissions and activity log (now in burrow-hub)

![Hub permissions ERD](data-model/governance.png)

## 4. Hub proof on real hardware (now in burrow-hub)

![Hub proof ERD](data-model/proof.png)

## 5. Accounts, settings and the event log

![Accounts and settings ERD](data-model/core.png)

## Data dictionary

| Tables | Stored in | Key | Kept | Status |
| --- | --- | --- | --- | --- |
| INTAKE_RECORD / RECORD_FIELD | state.json | id; (record_id, k) | 400 saved, 60 waiting | Released 0.22.0, not yet on live clan data |
| WHO_ALIAS, ITEM_ALIAS | state.json | author_key; nickname | until removed | Released 0.22.0 |
| INTAKE_DAY | state.json | date | 35 days | Released 0.22.0 |
| DROP_ROW | Notion database under the clan hub | page_id | in Notion | Released 0.22.0; Notion writes not yet tested on Windows |
| TODO_ROW, CLAN_HUB | Notion | page_id | in Notion | In use (read every 30–60 s) |
| CLANMATE, ADOPTION_DAY, DAY_MATE, DAY_TASK | state.json | mate_key; date; (date, mate_key); (date, task_key) | 12 weeks + 7 days | Released 0.24.0, no real numbers yet |
| TASK, MCP_TOOL, ACTION, RUN | code (fixed lookup lists) | task_key; name; action_id; run_id | ships with the app | Released 0.23.0–0.25.0 |
| TASK_MINUTES, RUN_MINUTES, MCP_SWITCH | settings.json | task_key; run_id; switch | until changed | Released 0.23.0–0.25.0 |
| MCP_CALL | state.json | none (newest first) | last 20 | Released 0.23.0 |
| PERSON, PERMISSION | settings.json | person_id; (person_id, action_id) | until changed | Released 0.25.0; in burrow-hub since 0.26.0 |
| PHONE_DEVICE | state.json | device_id | 10 phones | In use since 0.15; person link added 0.25.0 |
| HUB_ACTIVITY | hub-activity.jsonl | none (append-only) | 90 days | Released 0.25.0; in burrow-hub since 0.26.0 |
| PROOF_RUN, PROOF_DAY, DEVICE_DAY, CHECKED_DEVICE, RUN_DAY | state.json | date; (date, device_id); device_id; (date, run_id) | 120 days | Released 0.25.0; in burrow-hub since 0.26.0 |
| SETTINGS, ACCOUNT, SERVICE | settings.json (nightly copies, 14 kept) | id | until changed | In use |
| ACCOUNT_STASH | state.json | account_id | until account removed | In use since 0.13.0 |
| SECRET | secrets.bin | name | until changed | In use |
| MOMENT | state.json | id | 300 | In use |
| EVENT | events.jsonl | none (append-only) | 60 days | In use |
| HOSTED_CLAN, CLAN_MEMBER | not built | to design | – | Planned, on hold |

## Left out of this page on purpose

- Secret values (API keys, tokens, PINs). Only the names of secrets appear.
- Clanmate names, household members and home devices. Their tables and fields are shown, but never their rows.
- Small caches the app rebuilds by itself (the Notion hub cache, the Temple and Wise Old Man caches, character state).
