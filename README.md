# Olly Desktop

Native desktop app (Electron) wrapping the Olly unified dashboard (`localhost:8000`).

## Status
Early scaffold — 2 commits. Basic structure only, not production-ready.

## Stack
- **Electron** — native wrapper
- **Flask** (`unified-dashboard`) — auto-started on launch, serves the dashboard UI
- **electron-updater** — auto-update support
- **System tray** — background tray icon

## What's built
- `src/main.js` — Electron main process: BrowserWindow, Flask auto-start, system tray, auto-updater
- `src/preload.js` — preload script
- GitHub Actions CI — `.exe` + `.AppImage` on tag push

## What's not built yet
- No Network Services tab wired
- No deep integration with OpenClaw API
- No settings UI

## Repo
`fabiopacifici-bot/olly-desktop` (public)

## Local path
`/home/pacificDev/.openclaw/workspace/repositories/olly-desktop`

## Related
- `unified-dashboard` — the Flask backend + HTML UI this app wraps
- `olly-mobile` — Android companion app
