const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  dialog,
  nativeImage,
} = require('electron');
const { autoUpdater } = require('electron-updater');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

// ── Constants ─────────────────────────────────────────────────────────────────
const FLASK_CWD = '/home/pacificDev/.openclaw/workspace/repositories/unified-dashboard';
const FLASK_URL = 'http://localhost:8000';
const WINDOW_STATE_FILE = path.join(app.getPath('userData'), 'window-state.json');
const POLL_INTERVAL_MS = 500;
const POLL_TIMEOUT_MS = 30000;

// ── Globals ───────────────────────────────────────────────────────────────────
let mainWindow = null;
let tray = null;
let flaskProcess = null;

// ── Single-instance lock ──────────────────────────────────────────────────────
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// ── Window state persistence ──────────────────────────────────────────────────
function loadWindowState() {
  try {
    if (fs.existsSync(WINDOW_STATE_FILE)) {
      return JSON.parse(fs.readFileSync(WINDOW_STATE_FILE, 'utf8'));
    }
  } catch (_) {}
  return { width: 1280, height: 800, x: undefined, y: undefined };
}

function saveWindowState() {
  if (!mainWindow) return;
  const bounds = mainWindow.getBounds();
  try {
    fs.writeFileSync(WINDOW_STATE_FILE, JSON.stringify(bounds));
  } catch (_) {}
}

// ── Flask management ──────────────────────────────────────────────────────────
function startFlask() {
  console.log('[olly-desktop] Spawning Flask server…');
  flaskProcess = spawn('python3', ['app.py'], {
    cwd: FLASK_CWD,
    detached: false,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  flaskProcess.stdout.on('data', (d) => process.stdout.write(`[flask] ${d}`));
  flaskProcess.stderr.on('data', (d) => process.stderr.write(`[flask] ${d}`));
  flaskProcess.on('exit', (code) => console.log(`[olly-desktop] Flask exited (${code})`));
}

function pollFlask() {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    function attempt() {
      http
        .get(FLASK_URL, (res) => {
          res.resume();
          resolve();
        })
        .on('error', () => {
          if (Date.now() - start >= POLL_TIMEOUT_MS) {
            reject(new Error('Flask did not start within 30s'));
          } else {
            setTimeout(attempt, POLL_INTERVAL_MS);
          }
        });
    }

    attempt();
  });
}

// ── Loading screen ────────────────────────────────────────────────────────────
const LOADING_HTML = `data:text/html,<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: #0d1117;
    color: #e6edf3;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100vh;
    gap: 24px;
  }
  h1 { font-size: 1.6rem; font-weight: 500; letter-spacing: 0.02em; }
  .spinner {
    width: 48px; height: 48px;
    border: 4px solid #1e3a3a;
    border-top-color: #00b4b4;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
</head>
<body>
  <div class="spinner"></div>
  <h1>🤖 Starting Olly…</h1>
</body>
</html>`;

// ── Create window ─────────────────────────────────────────────────────────────
function createWindow() {
  const state = loadWindowState();

  mainWindow = new BrowserWindow({
    width: state.width || 1280,
    height: state.height || 800,
    x: state.x,
    y: state.y,
    backgroundColor: '#0d1117',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // Show loading screen immediately
  mainWindow.loadURL(LOADING_HTML);

  // Wait for Flask, then load dashboard
  pollFlask()
    .then(() => {
      console.log('[olly-desktop] Flask ready — loading dashboard');
      mainWindow.loadURL(FLASK_URL);
    })
    .catch((err) => {
      console.error('[olly-desktop] Flask poll failed:', err.message);
      mainWindow.loadURL(
        `data:text/html,<html><body style="background:#0d1117;color:#ff6b6b;font-family:sans-serif;padding:40px"><h2>⚠️ Flask failed to start</h2><p>${err.message}</p></body></html>`
      );
    });

  mainWindow.on('close', (e) => {
    saveWindowState();
    if (!app.isQuiting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  return mainWindow;
}

// ── System tray ───────────────────────────────────────────────────────────────
function createTray() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Olly Dashboard');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show / Hide',
      click: () => {
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.isQuiting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// ── Auto-updater ──────────────────────────────────────────────────────────────
function setupAutoUpdater() {
  autoUpdater.on('update-available', () => {
    console.log('[olly-desktop] Update available — downloading…');
  });

  autoUpdater.on('update-downloaded', () => {
    dialog
      .showMessageBox(mainWindow, {
        type: 'info',
        title: 'Update Ready',
        message: 'Update ready — restart to install?',
        buttons: ['Yes', 'No'],
        defaultId: 0,
        cancelId: 1,
      })
      .then(({ response }) => {
        if (response === 0) {
          autoUpdater.quitAndInstall();
        }
      });
  });

  autoUpdater.on('error', (err) => {
    console.error('[olly-desktop] Auto-updater error:', err.message);
  });

  // Delay check slightly so window finishes loading
  setTimeout(() => {
    try {
      autoUpdater.checkForUpdatesAndNotify();
    } catch (err) {
      console.warn('[olly-desktop] Update check skipped (dev mode?):', err.message);
    }
  }, 5000);
}

// ── App lifecycle ─────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  startFlask();
  createWindow();
  createTray();
  setupAutoUpdater();
});

app.on('window-all-closed', () => {
  // Tray app — don't quit when window closes
});

app.on('activate', () => {
  if (mainWindow) {
    mainWindow.show();
  }
});

app.on('before-quit', () => {
  app.isQuiting = true;
  if (flaskProcess) {
    console.log('[olly-desktop] Killing Flask server…');
    flaskProcess.kill();
  }
});
