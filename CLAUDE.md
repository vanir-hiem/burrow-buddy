# Burrow Buddy

Windows tray app (Electron 45, plain JS, no build step for `src/`): an Old School RuneScape clan companion with
confidence-based intake, a local MCP server, adoption metrics and a 3D desktop character. Public repo: never add
personal details (names, addresses, IDs, hostnames, clan or account names). IDs and addresses come from Settings.

## Run and check
- Run from source: `npm install`, then `npm start`. `BURROW_USER_DATA=<folder>` runs it against a throwaway settings folder.
- `npm test` checks the rules and the words (`src/core/*words.js`), that the skins and the panel's files fit together, and that nothing private is in `src/`.
- `node tools/ui-check/check.js [look] [width]` looks at every page of the real app for boxes, pills and cut-off words; `node tools/today-check/check.js [look]` uses Today, Your account, Buddy and Clan with a real mouse and keys. Both start their own copy with `tools/ui-check/start.js`: a throwaway folder, no network, invented data, windows off the screen. Never check against an installed app.
- npm no longer downloads Electron on install: `npm start` does it the first time, or run `node node_modules/electron/install.js`. To run the checks on another version: `ELECTRON_OVERRIDE_DIST_PATH=<its dist folder>`.
- Before Electron 46: burrow-core's `electronCipher` uses `safeStorage` calls that are removed there, and saved keys depend on it.
- In the panel, put words that are drawn again and again on the page with `setText()` (`src/panel/panel.js`).
- Errors land in Settings → General → Problems and help (`src/core/errlog.js`); record them with `errlog.record(label, err)`.
- Releases: `.github/workflows/release.yml` builds the installer and takes notes from the matching `## New in <x.y.z>:` section of CHANGELOG.md.

## Where things go
- `src/main.js`: windows, tray, IPC handlers and watcher start-up. Hub and media-server modules are loaded with `optional()`; they live in burrow-hub and burrow-server.
- `src/core/`: shared modules. config, store, errlog, notify and util are thin wrappers over [burrow-core](https://github.com/vanir-hiem/burrow-core) (change behaviour there, with a test, and bump the tag in package.json); the rest are Burrow Buddy's own: intake, MCP, adoption, character, spaces, clan link, phone server.
- Colours, skins and movement come from [burrow-ui](https://github.com/vanir-hiem/burrow-ui): CSS uses its `--bu-*` values (a test fails on any other name), and `light-dark(light, dark)` for a colour that means something. Old School is `src/skin-osrs.css`.
- `src/watchers/`: one module per thing being watched, each exporting `start(cb)`; start it in `src/main.js` and send results with `toPanel('<topic>', s)`.
- The dock (Settings › Appearance › Sidebar or dock; off at first): `src/panel/dock.js` and `dock.css`, the same files in Burrow Owner and Burrow Buddy. It keeps no list: it shows and changes `sidebar.js`'s through `BBSidebar`. A new tab needs a Feather icon and tone in `LOOK` there (a test fails without). An icon's name over a page drawn on top is `src/core/docktip.js`. Check it with `node tools/today-check/dock.js [look]`.
- Today is a grid: where its panels may sit is in `src/core/todaygrid.js` (page and app load the same file), moving them in `src/panel/today-grid.js`.
- `src/panel/`: the control panel. Its preload exposes `window.api` (`invoke`, `onData`, `onTab`).
- `src/renderer/`: the see-through desktop character window (`window.buddy`, `buddy:*` channels).
- `src/phone/`: the phone web app served by `src/core/phone.js`.
- `tools/`: sources for the bundled files and data builders.
- New panel action: add a `case` to the `panel:invoke` switch in `src/main.js` and call it with `api.invoke('<name>', arg)` from `src/panel/`. Don't add a new `ipcMain.handle` channel for it.

## Rules
- Store keys with `config.setSecrets()` and read them with `config.secret()` (encrypted in `secrets.bin`), not in `settings.json`, code, logs or diagnostics.
- Anything sent to Discord goes through `confirmSheet()` in `src/panel/panel.js` first, with `where` naming the channel and webhook and the body showing the exact lines.
- Change a Discord post by editing it (webhook `PATCH`), not by deleting it. The app never deletes Discord messages.
- Connection tests in `src/core/conntest.js` only read: GET or the service's read-only "who am I" call.
- Clanmate edition has no keys: wrap owner-only features in `if (!isFriend())` in `src/main.js`.
- Edit bundles at their source and rebuild with esbuild, not the bundle itself:
  - `src/panel/vendor/char3d.js` ← `src/panel/vendor/char3d.src.js`
  - `src/renderer/mascot3d.js` ← `tools/mascot3d/mascot3d.src.js`
  - `src/renderer/space3d.js` ← `tools/space3d/space3d.src.js`
  - `src/core/osrs-bake.js` ← `tools/osrs/bake.src.mjs`
- Install identity is "Burrow Buddy Clan" (appId and AppUserModelId `burrow.buddy.clan`, settings in %APPDATA%/burrow-buddy-clan, MCP name `burrow-buddy-clan`, installer `Burrow-Buddy-Clan-Setup-<v>.exe`), so it never replaces or reads another Burrow Buddy install. Keep them in step across package.json, src/main.js, installer/installer.nsi, tools/release and src/core/update.js.
- A version bump changes `package.json`, `VERSION` in `installer/installer.nsi`, and adds a `## New in <x.y.z>: <title>` section to CHANGELOG.md.
