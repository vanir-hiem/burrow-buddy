# Burrow Buddy

A Windows desktop companion that runs an Old School RuneScape clan's admin work for it. It turns the clan's
messy inputs (Discord messages, screenshots, pasted logs) into structured records with confidence-based human
review, lets Claude answer questions from the clan's data through a local MCP server, and measures whether
clanmates actually use it. Your own character, built from the game files on your PC, lives on the desktop.

![Today page](docs/screenshots/today.png)

| | |
| --- | --- |
| **Built** | Nov 29 to Dec 8, 2026: 29 releases and 33 merged pull requests in the first 7 days of releases |
| **Stack** | Electron 33, plain JavaScript (no build step for the app), three.js, tesseract.js, GitHub Actions |
| **Integrations** | Discord, Notion, Wise Old Man, TempleOSRS, RuneLite, OSRS hiscores, MCP |
| **My role** | Product owner and release manager: requirements, every design decision, review and merge of every PR, every release. Built by directing Claude Code (see [How this was built](#how-this-was-built)). |

## The problem
The clan ran on a pile of separate tools: Discord, Notion, Wise Old Man, TempleOSRS, the hiscores and RuneLite.
Achievements (rare drops, kill counts) arrived as Discord messages, screenshots and pasted logs, and someone read
and typed each one in by hand.

## What it does

### Intake with confidence-based human review
The Clan › Intake tab turns messages, screenshots and pasted logs into records (member, item, boss, kill count,
value).
- Every field gets its own confidence score and the record takes its **lowest** field.
- Records at **85% or more** save themselves; anything lower goes to a review queue: *Looks right*, *Fix* or *Not a record*.
- A fix is remembered as an alias, so the same mistake is never asked about twice.
- One message carrying two drops splits into two review cards.
- Screenshots are read with OCR on the PC (tesseract.js), so images never leave it.
- Every auto-save can be undone, and nothing goes straight to Discord.

Code: [src/core/intake.js](src/core/intake.js), [src/panel/intake.js](src/panel/intake.js).

### Ask Claude about the clan (MCP server)
A local [Model Context Protocol](https://modelcontextprotocol.io) server lets Claude Desktop or Claude Code answer
questions from the app's own data.
- **9 read-only tools** in three groups (clan, your account, health), each group with its own switch.
- **2 write tools, off by default.** One accepts a record only after you click *Allow* within 50 seconds; the other only drafts a clan post for you to send.
- Listens only on 127.0.0.1 with a token that changes every start; never exposes keys, webhooks or home details. A *Recent questions* log shows the last 20 calls.
- Tested with the official MCP TypeScript SDK client: handshake, all tools listed, write tools refused while off.

Code: [src/core/mcp.js](src/core/mcp.js), [src/mcp/server.js](src/mcp/server.js).

### Adoption numbers without new tracking
A Recap card counts a clanmate as active on a day their app checks in through the clan link it already uses. It
shows active clanmates, average days active out of 7, and tasks done and time saved per task across 8 tasks,
with 8-week charts. You set the minutes each task saves. Copy summary and CSV export leave out names.

Code: [src/core/adoption.js](src/core/adoption.js).

### Clan tools
Ranks and promotions checked against Wise Old Man join dates, Boss and Skill of the Week set-up, a Notion hub
kept in step with Discord, and posts that always go through a confirm sheet showing the exact text and channel.

![Clan page](docs/screenshots/clan.png)

### Your character on the desktop
Your character, rendered in 3D from the game's own files on your PC (read through RuneLite's cache), levels up
from real play time, with emotes, pets, skilling outfits and little 3D *Spaces* you unlock from your real account.

## Two editions, and why
Early on, clanmates pushed back: they didn't want an app holding server keys on their PCs. So the app has two
editions from one codebase:
- **Owner edition**: the clan admin's tools (intake, MCP, posting, adoption numbers).
- **Clanmate edition**: no keys at all. Pep talks, ironman timers, clan events and the clan link.

Server-only features are switched off in code for clanmates, not just hidden.

## Security and privacy rules
These hold everywhere in the code, and the shared ones are enforced by
[burrow-core](https://github.com/vanir-hiem/burrow-core/blob/main/docs/design-rules.md):
- Keys are encrypted with Windows DPAPI (`safeStorage`) and never written to settings, logs or diagnostics. The error log scrubs saved keys and token shapes.
- Anything sent to Discord shows a confirm sheet with the exact text and destination first. Posts are edited, never deleted.
- Connection tests only read: GET or the service's "who am I" call.
- Self-update checks the installer's SHA-256 against the release before running it.
- Exports (adoption, Recap) leave out names.

## Architecture

```mermaid
flowchart LR
  subgraph PC["Your PC (Electron)"]
    W[Watchers<br/>WOM, Temple, RuneLite,<br/>Discord, Notion] --> N[Notifier]
    I[Intake<br/>OCR + confidence] --> Q[Review queue]
    Q --> R[(Records)]
    N --> P[Control panel]
    N --> B[Desktop character]
    M[MCP server<br/>127.0.0.1 + token] --> R
  end
  C[Claude Desktop /<br/>Claude Code] -->|read tools| M
  R --> NO[Notion clan hub]
  P -->|confirm sheet| D[Discord]
```

- `src/main.js`: windows, tray, IPC and watcher start-up.
- `src/core/`: config and secrets, store, notify and errlog (wrappers over burrow-core), plus Burrow Buddy's own modules (intake, MCP, adoption, character, spaces).
- `src/watchers/`: one module per thing being watched, each exporting `start(cb)`.
- `src/panel/`: the control panel. `src/renderer/`: the see-through desktop character. `src/phone/`: the phone web app.
- `tools/`: sources for the bundled 3D files (esbuild) and the data builders.

The app's data is drawn as a relational model in [docs/data-model.md](docs/data-model.md): 36 tables with their keys, junction tables, cardinality, and a data dictionary.

## Family of apps
Burrow Buddy started as one app and is now split so each part can stand on its own:

| Repo | What it is |
| --- | --- |
| **burrow-buddy** (this repo) | The clan companion |
| [burrow-hub](https://github.com/vanir-hiem/burrow-hub) | Smart home screen with per-person permissions and an audit log |
| [burrow-server](https://github.com/vanir-hiem/burrow-server) | Self-running archive for publicly available video |
| [burrow-core](https://github.com/vanir-hiem/burrow-core) | The shared foundation: settings, encrypted secrets, error log, notifier |

When the Hub and server-watching modules aren't installed, their menu items stay hidden and their calls answer
"not part of this edition".

## Run it from source
Windows 10 or 11 and Node 20+.

```
npm install
npm start
```

Or double-click `start.bat`. To try it without touching your real settings, point it at a throwaway folder:

```
set BURROW_USER_DATA=%TEMP%\burrow-demo
npm start
```

## How this was built
I built Burrow Buddy by directing [Claude Code](https://claude.com/claude-code), an AI coding agent, through
a gated process I set and enforced:
1. I state the goal as a measurable outcome.
2. Claude makes a clickable mock-up from real game art with 6 to 9 numbered design decisions and a recommended pick for each.
3. I approve or change each pick, then say "build".
4. The change lands as a draft pull request that lists what was tested and what wasn't.
5. I review and merge; the GitHub Actions release builds, checksums and publishes the installer.

When a security audit recommended jumping from Electron 33 to 45, I held the upgrade rather than ship changes
that hadn't been proven on the real app. Claude is credited as co-author on the commits it wrote.

## Release notes
See [CHANGELOG.md](CHANGELOG.md).

## License
Code: MIT (see [LICENSE](LICENSE)). Old School RuneScape names and art belong to Jagex; third-party files keep
their own licences (three.js, osrscachereader, collection-log-luck), listed next to each file.
