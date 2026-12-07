# Burrow Buddy

Windows tray app (Electron 33, plain JS, no build step for `src/`) that puts the owner's OSRS character on the desktop and watches The Burrow's servers, Discord and clan. Formerly Bidoof Buddy. The install identity keeps the old name on purpose (`build.appId` / AppUserModelId `burrow.bidoof.buddy`, so Windows upgrades in place); the package is `burrow-buddy`, settings live in `%APPDATA%\burrow-buddy` (copied once from `%APPDATA%\bidoof-buddy` at startup), errors go to `burrow-error.log`, and releases attach `Burrow-Buddy-Setup-*.exe` plus a `Bidoof-Buddy-Setup-*.exe` copy for pre-0.13 updaters. Bidoof the mascot keeps his name.

## Run and check
- Run from source: `npm install`, then `npm start` (on Windows, `start.bat` does both and logs to `burrow-run.log`).
- There are no tests, linter or CI checks. Check a change by running the app: the `burrow-smoke-test` skill does this in the cloud container.
- Errors land in Settings → About → Recent problems (`src/core/errlog.js`); record them with `errlog.record(label, err)`.
- Releases: installers are committed as parts under `installer/parts-<version>/`; `.github/workflows/release.yml` joins them and publishes. The `burrow-release-build` skill covers the steps.

## Where things go
- `src/main.js`: windows, tray, IPC handlers and watcher start-up.
- `src/core/`: shared modules (config and secrets, store, notify, errlog, character, spaces, clan link, phone server).
- `src/watchers/`: one module per thing being watched, each exporting `start(cb)`; start it in `src/main.js` and send results with `toPanel('<topic>', s)`.
- `src/panel/`: the control panel. Its preload exposes `window.api` (`invoke`, `onData`, `onTab`).
- `src/renderer/`: the see-through desktop character window (`window.buddy`, `buddy:*` channels).
- `src/home/` (Hub mode logic) and `src/hub/` (the Hub window, `hub:invoke`); `src/watchers/hub.js` is the unrelated Notion clan hub.
- `src/phone/`: the phone web app served by `src/core/phone.js`.
- `tools/`: sources for the bundled files and data builders.
- New panel action: add a `case` to the `panel:invoke` switch in `src/main.js` and call it with `api.invoke('<name>', arg)` from `src/panel/`. Don't add a new `ipcMain.handle` channel for it.

## Rules
- Store keys with `config.setSecrets()` and read them with `config.secret()` (encrypted in `secrets.bin`), not in `settings.json`, code, logs or diagnostics.
- Anything sent to Discord goes through `confirmSheet()` in `src/panel/panel.js` first, with `where` naming the channel and webhook and the body showing the exact before/after lines.
- Change a Discord post by editing it (webhook `PATCH`, as in `src/watchers/hub.js`), not by deleting it. The app never deletes Discord messages.
- Connection tests in `src/core/conntest.js` only read: use GET or the service's read-only "who am I" call, not anything that posts, edits or restarts.
- Clanmate edition has no server keys: wrap server-only features in `if (!isFriend())` in `src/main.js`.
- Edit bundles at their source and rebuild with esbuild, not the bundle itself:
  - `src/panel/vendor/char3d.js` ← `src/panel/vendor/char3d.src.js`
  - `src/renderer/mascot3d.js` ← `tools/mascot3d/mascot3d.src.js`
  - `src/renderer/space3d.js` ← `tools/space3d/space3d.src.js`
  - `src/core/osrs-bake.js` ← `tools/osrs/bake.src.mjs`
- Leave `installer/parts-*` and build output (`dist/`, `windist/`) alone; make new installers with the release skill.
- A version bump changes `package.json`, `VERSION` in `installer/installer.nsi`, and adds a `## New in <x.y.z>: <title>` README section. Use the full version in that heading: `release.yml` takes the release notes from it.
