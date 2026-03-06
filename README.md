# Olly Desktop

Native desktop wrapper for the [Olly Dashboard](../unified-dashboard) — built with Electron.

## Features

- 🚀 Auto-starts the Flask dashboard server on launch
- 🔄 Auto-updates via GitHub Releases (`electron-updater`)
- 🖥️ System tray — show/hide window, quit
- 💾 Remembers window position/size between sessions
- 🔒 Single-instance lock

## Requirements

- Node.js 20+
- Python 3 with the Olly Dashboard repo at `../unified-dashboard`

## Development

```bash
npm install
npm start
```

## Releases

Push a tag matching `v*.*.*` to trigger the CI build:

```bash
git tag v1.0.1 && git push --tags
```

GitHub Actions will build Windows `.exe` and Linux `.AppImage`, then create a release.
