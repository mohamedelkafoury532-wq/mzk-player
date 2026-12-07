/* 🖥️ Mzk Player — the desktop app for session recordings.
   It opens the Mzk website inside a protected window:
   • screen recorders / screenshots / screen sharing can't see the window (Windows content protection)
   • logs in once and stays logged in (its own long session on the server)
   • the website's "Open in Mzk Player" button opens it straight on the recording (mzk://open/recording/<id>)
   • updates itself from GitHub releases
   Everything the student sees (list of recordings, player, watermark) comes from the website, so new recordings
   and website changes show up without a new version of the app. */
const { app, BrowserWindow, Menu, session, shell, ipcMain, dialog } = require("electron");
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");
const CFG = require("./config");

const SITE = CFG.SITE.replace(/\/$/, "");
const HOSTS = [new URL(SITE).host].concat(CFG.EXTRA_HOSTS || []);
const VERSION = app.getVersion();
let win = null, pendingLink = null, device = null;

/* no debugging switches in the installed app (stops people from opening its insides) */
if (app.isPackaged && process.argv.some((a) => /^--(inspect|remote-debugging|js-flags)/.test(a))) app.exit(0);
app.commandLine.appendSwitch("disable-features", "IOSurfaceCapturer");   // mac: keeps protected windows out of captures

/* one copy of the app only — a second click (or an mzk:// link) just brings the open window forward */
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", (e, argv) => { const l = argv.find((a) => /^mzk:\/\//i.test(a)); if (l) openLink(l); if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on("open-url", (e, url) => { e.preventDefault(); openLink(url); });   // mac
if (process.defaultApp) app.setAsDefaultProtocolClient("mzk", process.execPath, [path.resolve(process.argv[1])]);
else app.setAsDefaultProtocolClient("mzk");
pendingLink = process.argv.find((a) => /^mzk:\/\//i.test(a)) || null;

const ours = (u) => { try { const x = new URL(u); return x.protocol === "https:" && HOSTS.includes(x.host); } catch (e) { return false; } };
function linkToUrl(link) {
  try {
    const u = new URL(link), parts = (u.host + u.pathname).split("/").filter(Boolean);   // mzk://open/recording/<id>
    const i = parts.indexOf("recording");
    if (i >= 0 && parts[i + 1]) return SITE + "/recording.html?id=" + encodeURIComponent(decodeURIComponent(parts[i + 1]));
  } catch (e) { }
  return SITE + "/login.html";     // logged in → goes straight to the Recordings tab
}
function openLink(link) { if (!win) { pendingLink = link; return; } win.loadURL(linkToUrl(link)); }

/* the exact computer (shown to the admin): maker, model, Windows version, RAM */
function readDevice() {
  const build = Number((os.release().split(".")[2]) || 0);
  const base = { os: process.platform === "win32" ? (build >= 22000 ? "Windows 11" : "Windows 10") : process.platform === "darwin" ? "macOS" : "Linux", ram: Math.round(os.totalmem() / 1073741824), cpu: (os.cpus()[0] || {}).model || "" };
  device = base;
  if (process.platform !== "win32") return;
  execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer,Model | ConvertTo-Json -Compress"], { timeout: 6000, windowsHide: true }, (err, out) => {
    if (err) return;
    try { const j = JSON.parse(String(out)); device = Object.assign({}, base, { manufacturer: String(j.Manufacturer || "").replace(/\s+/g, " ").trim().slice(0, 40), model: String(j.Model || "").replace(/\s+/g, " ").trim().slice(0, 60) }); } catch (e) { }
  });
}
ipcMain.on("mzk:device", (e) => { e.returnValue = device; });
ipcMain.on("mzk:version", (e) => { e.returnValue = VERSION; });

function protect(w) { try { w.setContentProtection(true); } catch (e) { } }

function createWindow() {
  const ses = session.defaultSession;   // saved on disk → the student logs in once
  /* the website knows it's the app: "MzkPlayer/<version>" in the browser name + the app key on API calls */
  const ua = ses.getUserAgent().replace(/\s?(Electron|mzk-player|Mzk Player)\/[\d.]+/gi, "") + " MzkPlayer/" + VERSION;
  ses.setUserAgent(ua);
  const filter = { urls: HOSTS.map((h) => "https://" + h + "/api/*") };
  ses.webRequest.onBeforeSendHeaders(filter, (d, cb) => { d.requestHeaders["X-Mzk-App"] = CFG.APP_KEY; cb({ requestHeaders: d.requestHeaders }); });
  /* nothing may record the screen from inside, ask for the camera/mic, or show notifications */
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(perm === "fullscreen" || perm === "clipboard-sanitized-write" || perm === "mediaKeySystem"));
  ses.setDisplayMediaRequestHandler((req, cb) => cb({}));
  ses.on("will-download", (e) => e.preventDefault());   // nothing is downloaded from inside the app

  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600, show: false, backgroundColor: "#05080f", title: "Mzk Player",
    icon: path.join(__dirname, "build", "icon.png"), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !app.isPackaged, spellcheck: false, backgroundThrottling: true }
  });
  protect(win);
  ["show", "restore", "focus", "enter-full-screen", "leave-full-screen"].forEach((ev) => win.on(ev, () => protect(win)));   // stays protected after hide / re-show
  Menu.setApplicationMenu(null);
  win.once("ready-to-show", () => { protect(win); win.show(); });

  /* stay on the Mzk website; other links (WhatsApp …) open in the normal browser; anything else is blocked */
  const outside = (url) => { if (/^https:\/\//i.test(url) && !ours(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { if (ours(url)) win.loadURL(url); else outside(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (ours(url)) return; e.preventDefault(); if (/^mzk:\/\//i.test(url)) openLink(url); else outside(url); });
  win.webContents.on("will-redirect", (e, url) => { if (!ours(url)) { e.preventDefault(); outside(url); } });
  /* no developer tools, view-source, print or save-page shortcuts */
  win.webContents.on("before-input-event", (e, i) => {
    const k = String(i.key || "").toLowerCase(), c = i.control || i.meta;
    if (k === "f12" || (c && i.shift && ["i", "j", "c"].includes(k)) || (c && ["u", "s", "p"].includes(k))) e.preventDefault();
    if (k === "f11" && i.type === "keyDown") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.webContents.on("context-menu", (e) => e.preventDefault());
  /* no internet → a friendly page with a retry button */
  win.webContents.on("did-fail-load", (e, code, desc, url, isMain) => { if (isMain && code !== -3) win.loadFile(path.join(__dirname, "offline.html"), { query: { back: url || SITE + "/login.html" } }); });
  win.webContents.on("render-process-gone", () => { win.loadURL(SITE + "/login.html"); });
  win.on("closed", () => { win = null; });

  win.loadURL(pendingLink ? linkToUrl(pendingLink) : SITE + "/login.html");
  pendingLink = null;
}

function autoUpdate() {
  if (!app.isPackaged) return;
  try {
    const { autoUpdater } = require("electron-updater");
    autoUpdater.autoDownload = true; autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on("update-downloaded", () => {
      if (!win) return autoUpdater.quitAndInstall();
      dialog.showMessageBox(win, { type: "info", buttons: ["Restart now", "Later"], defaultId: 0, title: "Mzk Player", message: "A new version of Mzk Player is ready.", detail: "Restart to update (takes a few seconds)." })
        .then((r) => { if (r.response === 0) autoUpdater.quitAndInstall(); });
    });
    autoUpdater.on("error", () => { });
    autoUpdater.checkForUpdates().catch(() => { });
    setInterval(() => autoUpdater.checkForUpdates().catch(() => { }), 6 * 3600e3);
  } catch (e) { }
}

app.whenReady().then(() => { readDevice(); createWindow(); autoUpdate(); });
app.on("window-all-closed", () => app.quit());
app.on("activate", () => { if (!win) createWindow(); });
