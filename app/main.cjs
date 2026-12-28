// Lab Loop แบบโปรแกรม: เปิดเกมในหน้าต่างของตัวเองพร้อมแผง Lab Loop และอัปเดตจาก GitHub Release
const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const GAME_URL = 'https://lumivaraonline.com/';
const DOWNLOAD_PAGE = 'https://github.com/mekickmicky/lab-loop/releases/latest';
const SLOTS = 6; // ปาร์ตี้สูงสุด 6 คน แต่ละช่องล็อกอินแยกกัน
const source = fs.readFileSync(path.join(__dirname, 'lab-loop.js'), 'utf8');
const windows = new Map();
let updating = false;

const hostOf = (url) => { try { const parsed = new URL(url); return parsed.protocol === 'https:' ? parsed.hostname : ''; } catch { return ''; } };
const within = (host, domain) => host === domain || host.endsWith(`.${domain}`);
const isGameUrl = (url) => within(hostOf(url), 'lumivaraonline.com');
const isLoginUrl = (url) => within(hostOf(url), 'google.com') || hostOf(url) === 'appleid.apple.com';
const openOutside = (url) => { if (hostOf(url)) void shell.openExternal(url); };

function openSlot(slot) {
  const open = windows.get(slot);
  if (open) { if (open.isMinimized()) open.restore(); open.focus(); return; }
  const webPreferences = {
    partition: `persist:slot-${slot}`,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    backgroundThrottling: false, // ย่อหรือบังหน้าต่างแล้วบอทต้องทำงานต่อ
  };
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 640, minHeight: 480, backgroundColor: '#101820',
    title: `Lab Loop · บัญชี ${slot}`,
    webPreferences: { ...webPreferences, preload: path.join(__dirname, 'preload.cjs') },
  });
  windows.set(slot, win);
  win.on('closed', () => windows.delete(slot));
  win.on('page-title-updated', (event) => event.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isGameUrl(url) || isLoginUrl(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 900, height: 720, parent: win, autoHideMenuBar: true, webPreferences } };
    openOutside(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => { if (!isGameUrl(url) && !isLoginUrl(url)) { event.preventDefault(); openOutside(url); } });
  win.webContents.on('did-fail-load', async (_event, code, description, _url, isMainFrame) => {
    if (!isMainFrame || code === -3 || win.isDestroyed()) return;
    const { response } = await dialog.showMessageBox(win, { type: 'warning', message: 'เปิดหน้าเกมไม่ได้', detail: description, buttons: ['ลองใหม่', 'ปิด'], defaultId: 0, cancelId: 1 });
    if (response === 0 && !win.isDestroyed()) void win.loadURL(GAME_URL).catch(() => {});
  });
  win.loadURL(GAME_URL).catch(() => {});
}

const parentWindow = () => BrowserWindow.getFocusedWindow() || windows.values().next().value;
const ask = (options) => { const parent = parentWindow(); return parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options); };

async function update({ quiet = false } = {}) {
  if (updating) return;
  updating = true;
  try {
    if (!app.isPackaged || process.platform !== 'win32') {
      if (!quiet) await ask({ type: 'info', message: `ใช้อยู่ v${app.getVersion()}`, detail: 'อัปเดตในโปรแกรมได้เฉพาะตัวที่ติดตั้งบน Windows', buttons: ['ตกลง'] });
      return;
    }
    const { autoUpdater } = require('electron-updater');
    const logFile = path.join(app.getPath('userData'), 'updater.log');
    const write = (level) => (message) => fs.appendFile(logFile, `${new Date().toISOString()} ${level} ${message}\n`, () => {});
    autoUpdater.logger = { info: write('info'), warn: write('warn'), error: write('error'), debug: () => {} };
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    const check = await autoUpdater.checkForUpdates();
    if (!check?.isUpdateAvailable) {
      if (!quiet) await ask({ type: 'info', message: `ใช้เวอร์ชันล่าสุดแล้ว (${app.getVersion()})`, buttons: ['ตกลง'] });
      return;
    }
    const { version, releaseNotes } = check.updateInfo;
    const notes = typeof releaseNotes === 'string' ? releaseNotes.replace(/<[^>]+>/g, '').trim().slice(0, 1500) : '';
    const { response } = await ask({
      type: 'question', message: `มีเวอร์ชันใหม่ ${version} (ใช้อยู่ ${app.getVersion()})`,
      detail: `${notes}\n\nโปรแกรมจะปิด ติดตั้ง แล้วเปิดใหม่เอง การล็อกอินและค่าที่ตั้งไว้ไม่หาย`.trim(),
      buttons: ['อัปเดตเลย', 'ภายหลัง'], defaultId: 0, cancelId: 1,
    });
    if (response !== 0) return;
    const show = (value) => { for (const win of windows.values()) win.setProgressBar(value); };
    const onProgress = ({ percent }) => show(Math.max(0, Math.min(1, (percent || 0) / 100)));
    autoUpdater.on('download-progress', onProgress);
    show(0);
    try { await autoUpdater.downloadUpdate(); } finally { autoUpdater.removeListener('download-progress', onProgress); show(-1); }
    for (const slot of windows.keys()) session.fromPartition(`persist:slot-${slot}`).flushStorageData();
    setImmediate(() => autoUpdater.quitAndInstall(true, true));
  } catch (error) {
    if (quiet) return;
    const { response } = await ask({ type: 'error', message: 'อัปเดตไม่สำเร็จ', detail: String(error?.message || error).slice(0, 600), buttons: ['เปิดหน้าดาวน์โหลด', 'ปิด'], defaultId: 0, cancelId: 1 });
    if (response === 0) await shell.openExternal(DOWNLOAD_PAGE);
  } finally { updating = false; }
}

// ไม่ใส่ปุ่มลัด เพราะเกมใช้ Ctrl และปุ่มอื่นเอง
const menu = () => Menu.buildFromTemplate([
  { label: 'บัญชี', submenu: Array.from({ length: SLOTS }, (_, i) => ({ label: `เปิดบัญชี ${i + 1}`, click: () => openSlot(i + 1) })) },
  { label: 'หน้าเกม', submenu: [
    { label: 'โหลดหน้าเกมใหม่', click: (_item, win) => win?.webContents.reload() },
    { label: 'เต็มจอ / ออกจากเต็มจอ', click: (_item, win) => win?.setFullScreen(!win.isFullScreen()) },
  ] },
  { label: 'อัปเดต', submenu: [{ label: `เช็คอัปเดต (ใช้อยู่ v${app.getVersion()})`, click: () => update() }] },
]);

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.setAppUserModelId('com.mekickmicky.labloop');
  app.on('second-instance', () => openSlot(1));
  ipcMain.on('labloop:source', (event) => { event.returnValue = { source, version: app.getVersion() }; });
  ipcMain.on('labloop:update', () => void update());
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(menu());
    openSlot(1);
    setTimeout(() => void update({ quiet: true }), 10_000);
  });
}
