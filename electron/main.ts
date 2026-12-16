import { app, BrowserWindow, clipboard, ipcMain, Menu, nativeTheme, net, powerSaveBlocker, protocol, safeStorage, screen, session, shell, systemPreferences } from 'electron';
import { autoUpdater } from 'electron-updater';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import type {
  DisplayInfo,
  LiveState,
  ParticipantSignalMessage,
  RemoteConnectionInfo,
  ScrcpyStartCameraOptions,
  UpdateStatus,
  WhitelistedDevice
} from '../shared/types';
import { LocalRemoteServer, MIME_TYPES } from './server';
import { ScrcpyManager } from './scrcpy';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'uecfi-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  },
  {
    scheme: 'uecfi-cloud',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

let operatorWindow: BrowserWindow | null = null;
let mainScreenWindow: BrowserWindow | null = null;
let overflowScreenWindow: BrowserWindow | null = null;
let aboutWindow: BrowserWindow | null = null;
let selectedMainDisplayId: number | null = null;
let selectedOverflowDisplayId: number | null = null;
let displaySleepBlockerId: number | null = null;
let currentLiveState: LiveState | null = null;
let remoteServer: LocalRemoteServer | null = null;
let scrcpyManager: ScrcpyManager | null = null;
let signalingRelayUrl = 'wss://remote.uecfi.net/ws';
let signalingPingTimer: NodeJS.Timeout | null = null;
let updateStatus: UpdateStatus = {
  status: 'idle',
  currentVersion: app.getVersion()
};

function setUpdateStatus(next: Partial<UpdateStatus>) {
  updateStatus = {
    ...updateStatus,
    ...next,
    currentVersion: app.getVersion()
  };
  if (operatorWindow && !operatorWindow.isDestroyed()) {
    operatorWindow.webContents.send('updater:statusChanged', updateStatus);
  }
}

function setupAutoUpdater() {
  // Never auto-download or auto-restart mid-service; let the operator trigger download & install.
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    setUpdateStatus({ status: 'checking', message: undefined });
  });
  autoUpdater.on('update-available', (info) => {
    setUpdateStatus({
      status: 'available',
      version: info.version,
      percent: undefined,
      message: `Version ${info.version} is available.`
    });
  });
  autoUpdater.on('update-not-available', () => {
    setUpdateStatus({
      status: 'not-available',
      version: undefined,
      percent: undefined,
      message: 'You are on the latest version.'
    });
  });
  autoUpdater.on('download-progress', (progress) => {
    setUpdateStatus({
      status: 'downloading',
      percent: Math.round(progress.percent),
      message: `Downloading update (${Math.round(progress.percent)}%)…`
    });
  });
  autoUpdater.on('update-downloaded', (info) => {
    setUpdateStatus({
      status: 'downloaded',
      version: info.version,
      percent: 100,
      message: `Version ${info.version} is ready to install.`
    });
  });
  autoUpdater.on('error', (err) => {
    setUpdateStatus({
      status: 'error',
      message: err?.message || 'Failed to check for updates.'
    });
  });
}

async function checkForAppUpdates(): Promise<UpdateStatus> {
  if (!app.isPackaged) {
    setUpdateStatus({
      status: 'not-available',
      message: 'Auto-update checks run in packaged builds.'
    });
    return updateStatus;
  }
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    setUpdateStatus({
      status: 'error',
      message: err instanceof Error ? err.message : 'Failed to check for updates.'
    });
  }
  return updateStatus;
}
let remoteInfo: RemoteConnectionInfo = {
  localUrl: 'http://127.0.0.1:4850/?view=remote',
  wsUrl: 'ws://127.0.0.1:4850',
  port: 4850,
  localPin: null,
  connectedClients: 0,
  onlineSessionCode: null,
  onlinePin: null,
  onlineConnected: false
};

const isDev = !app.isPackaged;
const isWin = process.platform === 'win32';
const distDir = path.join(__dirname, '..', '..', 'dist');
// macOS uses a HIG-padded 1024x1024 icon (824x824 body + 100px margin) so it matches
// standard Dock icon sizing, while Windows keeps the full-bleed app-icon.png.
const devIconPath =
  process.platform === 'darwin' && fs.existsSync(path.join(__dirname, '..', '..', 'build', 'icon-mac.png'))
    ? path.join(__dirname, '..', '..', 'build', 'icon-mac.png')
    : path.join(__dirname, '..', '..', 'app-icon.png');

// Set a stable Windows AppUserModelId so taskbar grouping and pinning stay consistent
// across installed, portable, and dev builds.
if (isWin) {
  app.setAppUserModelId('org.uecfi.presenter');
}

// Prevent launching a second desktop instance (common on Windows when double-clicking a shortcut),
// which would otherwise fall back to a different LAN port and contend on Chromium userData storage.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (operatorWindow && !operatorWindow.isDestroyed()) {
      if (operatorWindow.isMinimized()) {
        operatorWindow.restore();
      }
      operatorWindow.focus();
    }
  });
}

// Allow programmatic audio playback when an audio-synced song is triggered remotely
// from the Android app over WebSocket without requiring a local click inside the Electron window.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function relayUrlToHttpBase(rawUrl: string): string {
  const raw = rawUrl.trim() || 'wss://remote.uecfi.net/ws';
  try {
    const normalized = raw.replace(/^wss:\/\//i, 'https://').replace(/^ws:\/\//i, 'http://');
    const parsed = new URL(/^https?:\/\//i.test(normalized) ? normalized : `https://${normalized}`);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return 'https://remote.uecfi.net';
  }
}

/**
 * Pings the signaling server /health endpoint from the Electron main process every 5 minutes
 * so background throttling or minimized windows cannot suspend keep-alive pings.
 */
async function pingSignalingHealthFromMain() {
  const base = relayUrlToHttpBase(signalingRelayUrl);
  try {
    await fetch(`${base}/health`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    // Ignore transient offline/timeout errors
  }
}

function startSignalingHealthPing() {
  if (signalingPingTimer) {
    clearInterval(signalingPingTimer);
  }
  void pingSignalingHealthFromMain();
  signalingPingTimer = setInterval(() => {
    void pingSignalingHealthFromMain();
  }, 5 * 60 * 1000);
}

/**
 * Prevents the OS from blanking/sleeping the projector display while either
 * Main Screen or Overflow Screen is open, and releases the blocker once both close.
 */
function syncDisplaySleepBlocker() {
  const hasOutputOpen = Boolean(
    (mainScreenWindow && !mainScreenWindow.isDestroyed()) ||
      (overflowScreenWindow && !overflowScreenWindow.isDestroyed())
  );
  if (hasOutputOpen) {
    if (displaySleepBlockerId === null || !powerSaveBlocker.isStarted(displaySleepBlockerId)) {
      displaySleepBlockerId = powerSaveBlocker.start('prevent-display-sleep');
    }
  } else if (displaySleepBlockerId !== null) {
    if (powerSaveBlocker.isStarted(displaySleepBlockerId)) {
      powerSaveBlocker.stop(displaySleepBlockerId);
    }
    displaySleepBlockerId = null;
  }
}

function loadRendererView(
  win: BrowserWindow,
  view: 'operator' | 'mainScreen' | 'overflow' | 'about',
  extraQuery?: Record<string, string>
) {
  const query = { view, ...extraQuery };
  if (isDev) {
    const qs = new URLSearchParams(query).toString();
    win.loadURL(`http://localhost:5173/?${qs}`);
    return;
  }
  win.loadFile(path.join(distDir, 'index.html'), { query });
}

function getOperatorBgColor(): string {
  return nativeTheme.shouldUseDarkColors ? '#0b0f17' : '#eef2f7';
}

function getAboutBgColor(): string {
  return nativeTheme.shouldUseDarkColors ? '#131924' : '#ffffff';
}

/**
 * Keeps Electron window backing colors aligned with the active light/dark theme
 * so resizes and newly opened About windows never flash the wrong color.
 */
function syncWindowThemeColors() {
  if (operatorWindow && !operatorWindow.isDestroyed()) {
    operatorWindow.setBackgroundColor(getOperatorBgColor());
  }
  if (aboutWindow && !aboutWindow.isDestroyed()) {
    aboutWindow.setBackgroundColor(getAboutBgColor());
  }
}

function openAboutWindow() {
  if (aboutWindow && !aboutWindow.isDestroyed()) {
    aboutWindow.focus();
    return;
  }
  aboutWindow = new BrowserWindow({
    width: 340,
    height: 270,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    backgroundColor: getAboutBgColor(),
    title: 'About UECFI Presenter',
    ...(operatorWindow && !operatorWindow.isDestroyed() ? { parent: operatorWindow } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  hardenWindow(aboutWindow);
  loadRendererView(aboutWindow, 'about', { version: app.getVersion() });
  aboutWindow.on('closed', () => {
    aboutWindow = null;
  });
}

function hardenWindow(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    // Allow explicit external https:// links (e.g. API key portals) to open in the system browser
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (isDev) {
      if (!targetUrl.startsWith('http://localhost:5173/')) {
        event.preventDefault();
      }
      return;
    }
    const allowedUrl = pathToFileURL(path.join(distDir, 'index.html'));
    try {
      const parsedTarget = new URL(targetUrl);
      // Compare drive-letter/path case-insensitively on Windows (e.g. C:/ vs c:/).
      const allowedPath = isWin ? allowedUrl.pathname.toLowerCase() : allowedUrl.pathname;
      const targetPath = isWin ? parsedTarget.pathname.toLowerCase() : parsedTarget.pathname;
      if (parsedTarget.protocol !== 'file:' || targetPath !== allowedPath) {
        event.preventDefault();
      }
    } catch {
      event.preventDefault();
    }
  });
}

function createOperatorWindow() {
  operatorWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: getOperatorBgColor(),
    title: 'UECFI Presenter',
    // Hide the Windows menu bar by default so Alt-drag in the Slide Builder doesn't
    // steal keyboard focus to the menu bar; ignored on macOS.
    autoHideMenuBar: true,
    ...(isDev && fs.existsSync(devIconPath) ? { icon: devIconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  operatorWindow.maximize();
  hardenWindow(operatorWindow);
  loadRendererView(operatorWindow, 'operator');

  operatorWindow.on('closed', () => {
    operatorWindow = null;
    if (mainScreenWindow && !mainScreenWindow.isDestroyed()) {
      mainScreenWindow.close();
    }
    if (overflowScreenWindow && !overflowScreenWindow.isDestroyed()) {
      overflowScreenWindow.close();
    }
  });
}

function getTargetDisplay(): Electron.Display {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();

  if (selectedMainDisplayId !== null) {
    const match = displays.find((d) => d.id === selectedMainDisplayId);
    if (match) return match;
  }

  // Prefer the first secondary display if available
  const secondary = displays.find((d) => d.id !== primary.id);
  return secondary ?? primary;
}

function openMainScreenWindow(displayId?: number): boolean {
  if (typeof displayId === 'number') {
    selectedMainDisplayId = displayId;
  }

  const targetDisplay = getTargetDisplay();
  const { x, y, width, height } = targetDisplay.bounds;

  if (mainScreenWindow && !mainScreenWindow.isDestroyed()) {
    // On Windows, setBounds() is ignored while a window is already fullscreen,
    // so exit fullscreen first before moving to the new target display.
    if (isWin && mainScreenWindow.isFullScreen()) {
      mainScreenWindow.setFullScreen(false);
    }
    mainScreenWindow.setBounds({ x, y, width, height });
    mainScreenWindow.setFullScreen(true);
    mainScreenWindow.focus();
    syncDisplaySleepBlocker();
    return true;
  }

  mainScreenWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    // On Windows with mixed-DPI monitors, passing fullscreen: true in the constructor
    // can snap the window to the primary display. Defer fullscreen until ready-to-show on win32,
    // while keeping macOS behavior unchanged.
    fullscreen: !isWin,
    show: !isWin,
    alwaysOnTop: true,
    backgroundColor: '#000000',
    title: 'UECFI Presenter - Main Screen',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (isWin) {
    mainScreenWindow.once('ready-to-show', () => {
      if (!mainScreenWindow || mainScreenWindow.isDestroyed()) return;
      mainScreenWindow.setBounds({ x, y, width, height });
      mainScreenWindow.setFullScreen(true);
      mainScreenWindow.show();
    });
  }

  hardenWindow(mainScreenWindow);
  loadRendererView(mainScreenWindow, 'mainScreen');
  syncDisplaySleepBlocker();

  mainScreenWindow.on('closed', () => {
    mainScreenWindow = null;
    syncDisplaySleepBlocker();
  });

  return true;
}

function openOverflowScreenWindow(displayId?: number): boolean {
  if (typeof displayId === 'number') {
    selectedOverflowDisplayId = displayId;
  }

  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const targetDisplay =
    (selectedOverflowDisplayId !== null
      ? displays.find((d) => d.id === selectedOverflowDisplayId)
      : undefined) ??
    displays.find((d) => d.id !== primary.id && d.id !== selectedMainDisplayId) ??
    displays.find((d) => d.id !== primary.id) ??
    primary;
  const { x, y, width, height } = targetDisplay.bounds;

  if (overflowScreenWindow && !overflowScreenWindow.isDestroyed()) {
    if (isWin && overflowScreenWindow.isFullScreen()) {
      overflowScreenWindow.setFullScreen(false);
    }
    overflowScreenWindow.setBounds({ x, y, width, height });
    overflowScreenWindow.setFullScreen(true);
    overflowScreenWindow.focus();
    syncDisplaySleepBlocker();
    return true;
  }

  overflowScreenWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    fullscreen: !isWin,
    show: !isWin,
    alwaysOnTop: true,
    backgroundColor: '#000000',
    title: 'UECFI Presenter - Overflow Screen',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (isWin) {
    overflowScreenWindow.once('ready-to-show', () => {
      if (!overflowScreenWindow || overflowScreenWindow.isDestroyed()) return;
      overflowScreenWindow.setBounds({ x, y, width, height });
      overflowScreenWindow.setFullScreen(true);
      overflowScreenWindow.show();
    });
  }

  hardenWindow(overflowScreenWindow);
  loadRendererView(overflowScreenWindow, 'overflow');
  syncDisplaySleepBlocker();

  overflowScreenWindow.on('closed', () => {
    overflowScreenWindow = null;
    syncDisplaySleepBlocker();
  });

  return true;
}

function registerIpcHandlers() {
  ipcMain.handle('displays:list', (): DisplayInfo[] => {
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    const target = getTargetDisplay();
    const mainIsOpen = Boolean(mainScreenWindow && !mainScreenWindow.isDestroyed());

    return displays.map((d, idx) => ({
      id: d.id,
      label: d.label || `Display ${idx + 1}`,
      bounds: d.bounds,
      isPrimary: d.id === primary.id,
      isMainScreen: mainIsOpen ? d.id === target.id : d.id === selectedMainDisplayId
    }));
  });

  ipcMain.handle('mainScreen:open', (_event, displayId?: number) => {
    return openMainScreenWindow(displayId);
  });

  ipcMain.handle('mainScreen:close', () => {
    selectedMainDisplayId = null;
    if (mainScreenWindow && !mainScreenWindow.isDestroyed()) {
      mainScreenWindow.close();
      mainScreenWindow = null;
    }
    return true;
  });

  ipcMain.handle('mainScreen:isOpen', () => {
    return Boolean(mainScreenWindow && !mainScreenWindow.isDestroyed());
  });

  ipcMain.handle('overflowScreen:open', (_event, displayId?: number) => {
    return openOverflowScreenWindow(displayId);
  });

  ipcMain.handle('overflowScreen:close', () => {
    if (overflowScreenWindow && !overflowScreenWindow.isDestroyed()) {
      overflowScreenWindow.close();
      overflowScreenWindow = null;
    }
    return true;
  });

  ipcMain.handle('overflowScreen:isOpen', () => {
    return Boolean(overflowScreenWindow && !overflowScreenWindow.isDestroyed());
  });

  ipcMain.handle('liveState:get', () => currentLiveState);

  ipcMain.on('liveState:update', (_event, state: LiveState) => {
    currentLiveState = state;
    if (mainScreenWindow && !mainScreenWindow.isDestroyed()) {
      mainScreenWindow.webContents.send('liveState:sync', state);
    }
    if (overflowScreenWindow && !overflowScreenWindow.isDestroyed()) {
      overflowScreenWindow.webContents.send('liveState:sync', state);
    }
    remoteServer?.broadcastState(state);
  });

  ipcMain.on(
    'programSync:update',
    (
      _event,
      bundle: {
        programId: string;
        programName: string;
        items: import('../shared/types').ProgramItem[];
        logoSlide: import('../shared/types').ProgramItem | null;
      }
    ) => {
      remoteServer?.updateProgramSyncBundle(bundle);
    }
  );

  ipcMain.handle('chat:getHistory', () => {
    return remoteServer?.getChatHistory() ?? [];
  });

  ipcMain.on('chat:send', (_event, text: string) => {
    remoteServer?.sendDesktopChatMessage(text);
  });

  ipcMain.on(
    'bibleSync:update',
    (
      _event,
      bundle: {
        primaryBible: import('../shared/types').BibleVersion | null;
        secondaryBible: import('../shared/types').BibleVersion | null;
        verseStyle?: Partial<import('../shared/types').ProgramItem>;
      }
    ) => {
      remoteServer?.updateBibleSyncBundle(bundle);
    }
  );

  ipcMain.on(
    'liveState:audioTime',
    (_event, payload: { timeSec?: number; activeBlockIndex: number }) => {
      if (currentLiveState) {
        currentLiveState = {
          ...currentLiveState,
          audioCurrentTimeSec: payload.timeSec,
          activeBlockIndex: payload.activeBlockIndex
        };
      }
      if (mainScreenWindow && !mainScreenWindow.isDestroyed()) {
        mainScreenWindow.webContents.send('liveState:audioTimeSync', payload);
      }
      if (overflowScreenWindow && !overflowScreenWindow.isDestroyed()) {
        overflowScreenWindow.webContents.send('liveState:audioTimeSync', payload);
      }
      remoteServer?.broadcastTimeSync(payload.timeSec, payload.activeBlockIndex);
    }
  );

  ipcMain.handle('remote:info', () => ({
    ...remoteInfo,
    connectedClients: remoteServer?.getClientCount() ?? 0
  }));

  ipcMain.handle('remote:regeneratePin', () => {
    if (remoteServer) {
      const updated = remoteServer.regeneratePin();
      remoteInfo = {
        ...remoteInfo,
        ...updated
      };
    }
    return {
      ...remoteInfo,
      connectedClients: remoteServer?.getClientCount() ?? 0
    };
  });

  ipcMain.handle('remote:whitelist', (): WhitelistedDevice[] => {
    return remoteServer?.getWhitelistedDevices() ?? [];
  });

  ipcMain.handle('remote:revokeDevice', (_event, deviceId: string): WhitelistedDevice[] => {
    return remoteServer?.revokeDevice(deviceId) ?? [];
  });

  ipcMain.on('participants:signal', (event, msg: ParticipantSignalMessage) => {
    const fromMainScreen = mainScreenWindow && event.sender === mainScreenWindow.webContents;
    const fromOverflowScreen = overflowScreenWindow && event.sender === overflowScreenWindow.webContents;
    if (fromMainScreen || fromOverflowScreen) {
      // Signals from MainScreen or OverflowScreen go to Operator and LAN server
      if (operatorWindow && !operatorWindow.isDestroyed()) {
        operatorWindow.webContents.send('participants:signal', msg);
      }
      remoteServer?.sendParticipantSignalFromDesktop(msg);
      return;
    }

    // Signals from OperatorConsole
    if (
      (msg.type === 'RTC_OFFER' || msg.type === 'RTC_ANSWER' || msg.type === 'RTC_ICE') &&
      msg.toId === 'screen:main'
    ) {
      if (mainScreenWindow && !mainScreenWindow.isDestroyed()) {
        mainScreenWindow.webContents.send('participants:signal', msg);
      }
      return;
    }

    if (
      (msg.type === 'RTC_OFFER' || msg.type === 'RTC_ANSWER' || msg.type === 'RTC_ICE') &&
      msg.toId === 'screen:overflow'
    ) {
      if (overflowScreenWindow && !overflowScreenWindow.isDestroyed()) {
        overflowScreenWindow.webContents.send('participants:signal', msg);
      }
      return;
    }

    if (msg.type === 'PARTICIPANT_STATE') {
      if (mainScreenWindow && !mainScreenWindow.isDestroyed()) {
        mainScreenWindow.webContents.send('participants:signal', msg);
      }
      if (overflowScreenWindow && !overflowScreenWindow.isDestroyed()) {
        overflowScreenWindow.webContents.send('participants:signal', msg);
      }
    }

    remoteServer?.sendParticipantSignalFromDesktop(msg);
  });

  ipcMain.handle('media:save', (_event, payload: { name: string; data: Uint8Array }) => {
    if (!remoteServer) {
      throw new Error('Local media server is not running.');
    }
    return remoteServer.saveMediaFile(payload.name, payload.data);
  });

  ipcMain.handle('media:listImages', () => {
    if (!remoteServer) {
      return [];
    }
    return remoteServer.listMediaImages();
  });

  ipcMain.handle('media:listVideos', () => {
    if (!remoteServer) {
      return [];
    }
    return remoteServer.listMediaVideos();
  });

  ipcMain.handle('media:delete', (_event, fileName: string) => {
    if (!remoteServer) {
      return false;
    }
    return remoteServer.deleteMediaFile(fileName);
  });

  const secretsPath = path.join(app.getPath('userData'), 'secrets.json');
  const readSecrets = (): Record<string, string> => {
    try {
      if (!fs.existsSync(secretsPath)) return {};
      return JSON.parse(fs.readFileSync(secretsPath, 'utf8')) as Record<string, string>;
    } catch {
      return {};
    }
  };

  ipcMain.handle('secrets:get', (_event, key: string): string | null => {
    if (!key || typeof key !== 'string') return null;
    const store = readSecrets();
    const encoded = store[key];
    if (!encoded) return null;
    try {
      if (safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(Buffer.from(encoded, 'base64'));
      }
      return encoded;
    } catch {
      return null;
    }
  });

  ipcMain.handle('secrets:set', (_event, payload: { key: string; value: string | null }): boolean => {
    if (!payload?.key || typeof payload.key !== 'string') return false;
    const store = readSecrets();
    if (!payload.value) {
      delete store[payload.key];
    } else if (safeStorage.isEncryptionAvailable()) {
      store[payload.key] = safeStorage.encryptString(payload.value).toString('base64');
    } else {
      store[payload.key] = payload.value;
    }
    fs.writeFileSync(secretsPath, JSON.stringify(store), { mode: 0o600 });
    return true;
  });

  // Capture a real 16:9 screenshot of the SlideBuilder stage for community template thumbnails
  ipcMain.handle(
    'stage:captureThumbnail',
    async (
      event,
      rect: { x: number; y: number; width: number; height: number }
    ): Promise<string | null> => {
      try {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (!win || !rect) return null;
        const x = Math.max(0, Math.round(rect.x));
        const y = Math.max(0, Math.round(rect.y));
        const width = Math.round(rect.width);
        const height = Math.round(rect.height);
        if (width < 10 || height < 10) return null;
        const image = await win.webContents.capturePage({ x, y, width, height });
        const resized = image.resize({ width: 320, height: 180, quality: 'good' });
        return `data:image/jpeg;base64,${resized.toJPEG(82).toString('base64')}`;
      } catch {
        return null;
      }
    }
  );

  ipcMain.handle('clipboard:writeText', (_event, text: string): boolean => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });

  ipcMain.on('signaling:setRelayUrl', (_event, url: string) => {
    const next = typeof url === 'string' ? url.trim() : '';
    if (next && next !== signalingRelayUrl) {
      signalingRelayUrl = next;
      void pingSignalingHealthFromMain();
    }
  });

  // Main-process cloud fetch proxy so packaged file:// renderers bypass Origin/CORS quirks
  ipcMain.handle(
    'cloud:fetch',
    async (
      _event,
      payload: {
        url: string;
        method?: string;
        headers?: Record<string, string>;
        body?: Uint8Array | string;
        timeoutMs?: number;
      }
    ): Promise<{ ok: boolean; status: number; statusText: string; data: Uint8Array }> => {
      const targetUrl = typeof payload?.url === 'string' ? payload.url.trim() : '';
      let parsed: URL;
      try {
        parsed = new URL(targetUrl);
      } catch {
        throw new Error('Invalid cloud request URL');
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Unsupported cloud request protocol');
      }
      const timeoutMs =
        typeof payload?.timeoutMs === 'number' && payload.timeoutMs > 0
          ? Math.min(payload.timeoutMs, 60_000)
          : 25_000;
      const bodyInit =
        payload?.body instanceof Uint8Array
          ? Buffer.from(payload.body)
          : typeof payload?.body === 'string'
            ? payload.body
            : undefined;
      const res = await net.fetch(parsed.toString(), {
        method: payload?.method || 'GET',
        headers: payload?.headers,
        body: bodyInit,
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs)
      });
      const buf = new Uint8Array(await res.arrayBuffer());
      return {
        ok: res.ok,
        status: res.status,
        statusText: res.statusText,
        data: buf
      };
    }
  );

  // Scrcpy / ADB Android camera integration
  ipcMain.handle('scrcpy:status', () => {
    if (!scrcpyManager) scrcpyManager = new ScrcpyManager();
    return scrcpyManager.getStatus();
  });

  ipcMain.handle('scrcpy:listDevicesWithCameras', () => {
    if (!scrcpyManager) scrcpyManager = new ScrcpyManager();
    return scrcpyManager.listDevicesWithCameras();
  });

  ipcMain.handle('scrcpy:startCamera', (_event, options: ScrcpyStartCameraOptions) => {
    if (!scrcpyManager) scrcpyManager = new ScrcpyManager();
    return scrcpyManager.startCamera(options);
  });

  ipcMain.handle('scrcpy:stopCamera', (_event, streamId: string) => {
    return scrcpyManager?.stopCamera(streamId);
  });

  ipcMain.handle('scrcpy:pairWireless', (_event, payload: { address: string; pairingCode: string }) => {
    if (!scrcpyManager) scrcpyManager = new ScrcpyManager();
    return scrcpyManager.pairWireless(payload.address, payload.pairingCode);
  });

  ipcMain.handle('scrcpy:connectWireless', (_event, address: string) => {
    if (!scrcpyManager) scrcpyManager = new ScrcpyManager();
    return scrcpyManager.connectWireless(address);
  });

  ipcMain.handle('scrcpy:startQrPairing', () => {
    if (!scrcpyManager) scrcpyManager = new ScrcpyManager();
    return scrcpyManager.startQrPairing();
  });

  ipcMain.handle('scrcpy:getQrPairingStatus', (_event, sessionId: string) => {
    return scrcpyManager
      ? scrcpyManager.getQrPairingStatus(sessionId)
      : { status: 'error', message: 'Scrcpy manager not initialized.' };
  });

  ipcMain.handle('scrcpy:cancelQrPairing', (_event, sessionId: string) => {
    scrcpyManager?.cancelQrPairing(sessionId);
  });

  // In-app auto-updater IPC handlers
  ipcMain.handle('updater:status', (): UpdateStatus => updateStatus);

  ipcMain.handle('updater:check', (): Promise<UpdateStatus> => {
    return checkForAppUpdates();
  });

  ipcMain.handle('updater:download', async (): Promise<UpdateStatus> => {
    if (!app.isPackaged) return updateStatus;
    try {
      setUpdateStatus({ status: 'downloading', percent: 0, message: 'Starting download…' });
      await autoUpdater.downloadUpdate();
    } catch (err) {
      setUpdateStatus({
        status: 'error',
        message: err instanceof Error ? err.message : 'Update download failed.'
      });
    }
    return updateStatus;
  });

  ipcMain.handle('updater:install', () => {
    if (!app.isPackaged) return;
    setImmediate(() => {
      autoUpdater.quitAndInstall(false, true);
    });
  });
}

if (gotSingleInstanceLock) {
app.whenReady().then(async () => {
  if (process.platform === 'darwin') {
    if (isDev && fs.existsSync(devIconPath)) {
      app.dock?.setIcon(devIconPath);
    }
    // Set the About panel title, copyright, and link explicitly without calling app.setName(),
    // which would change app.getPath('userData') and orphan existing user data.
    app.setAboutPanelOptions({
      applicationName: 'UECFI Presenter',
      applicationVersion: app.getVersion(),
      copyright: 'Copyright © 2026 by Kurog',
      credits: 'https://apps.uecfi.net',
      website: 'https://apps.uecfi.net'
    });
  }

  // Ensure native Cut/Copy/Paste/Select All shortcuts work in all inputs on macOS & Windows.
  // In packaged builds, omit Reload / Force Reload / DevTools from View so accidental
  // Ctrl+R / Cmd+R cannot reload the Operator Console mid-service.
  const macAppMenuTemplate: Electron.MenuItemConstructorOptions = {
    label: 'UECFI Presenter',
    submenu: [
      { label: 'About UECFI Presenter', click: () => openAboutWindow() },
      { label: 'Check for Updates…', click: () => void checkForAppUpdates() },
      { type: 'separator' },
      { role: 'services' },
      { type: 'separator' },
      { role: 'hide', label: 'Hide UECFI Presenter' },
      { role: 'hideOthers' },
      { role: 'unhide' },
      { type: 'separator' },
      { role: 'quit', label: 'Quit UECFI Presenter' }
    ]
  };
  const viewMenuTemplate: Electron.MenuItemConstructorOptions = isDev
    ? { role: 'viewMenu' }
    : {
        label: 'View',
        submenu: [
          { role: 'resetZoom' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { type: 'separator' },
          { role: 'togglefullscreen' }
        ]
      };
  const winHelpMenuTemplate: Electron.MenuItemConstructorOptions = {
    label: 'Help',
    submenu: [
      { label: 'About UECFI Presenter', click: () => openAboutWindow() },
      { label: 'Check for Updates…', click: () => void checkForAppUpdates() }
    ]
  };
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(process.platform === 'darwin' ? [macAppMenuTemplate] : []),
      { role: 'editMenu' as const },
      viewMenuTemplate,
      { role: 'windowMenu' as const },
      ...(process.platform !== 'darwin' ? [winHelpMenuTemplate] : [])
    ])
  );

  const mediaDir = path.join(app.getPath('userData'), 'media');
  fs.mkdirSync(mediaDir, { recursive: true });

  protocol.handle('uecfi-media', async (request) => {
    try {
      const reqUrl = new URL(request.url);
      let decodedPath = reqUrl.pathname;
      try {
        decodedPath = decodeURIComponent(reqUrl.pathname);
      } catch {
        return new Response('Bad Request', { status: 400 });
      }
      const safeFile = path.basename(decodedPath);
      const targetPath = path.join(mediaDir, safeFile);
      if (!safeFile || !fs.existsSync(targetPath)) {
        return new Response('Not Found', { status: 404 });
      }
      const stat = fs.statSync(targetPath);
      if (stat.isDirectory()) {
        return new Response('Not Found', { status: 404 });
      }

      const ext = path.extname(targetPath).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
      const rangeHeader = request.headers.get('range');

      if (rangeHeader) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
        if (match) {
          const start = Number(match[1]);
          const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
          if (start >= stat.size || start > end) {
            return new Response(null, {
              status: 416,
              headers: {
                'Content-Range': `bytes */${stat.size}`,
                'Accept-Ranges': 'bytes',
                'Access-Control-Allow-Origin': '*'
              }
            });
          }
          const chunkSize = end - start + 1;
          const webStream = Readable.toWeb(
            fs.createReadStream(targetPath, { start, end })
          ) as ReadableStream;
          return new Response(webStream, {
            status: 206,
            headers: {
              'Content-Type': contentType,
              'Content-Length': String(chunkSize),
              'Content-Range': `bytes ${start}-${end}/${stat.size}`,
              'Accept-Ranges': 'bytes',
              'Access-Control-Allow-Origin': '*'
            }
          });
        }
      }

      const res = await net.fetch(pathToFileURL(targetPath).toString());
      const headers = new Headers(res.headers);
      headers.set('Content-Type', contentType);
      headers.set('Accept-Ranges', 'bytes');
      headers.set('Access-Control-Allow-Origin', '*');
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers
      });
    } catch {
      return new Response('Bad Request', { status: 400 });
    }
  });

  // Proxy cloud thumbnails/audio through main-process net.fetch so packaged file:// renderers load them reliably
  protocol.handle('uecfi-cloud', async (request) => {
    try {
      const reqUrl = new URL(request.url);
      const target = reqUrl.searchParams.get('url') || '';
      const parsed = new URL(target);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return new Response('Bad Request', { status: 400 });
      }
      const headers: Record<string, string> = {};
      const range = request.headers.get('range');
      if (range) headers['range'] = range;
      return await net.fetch(parsed.toString(), {
        method: request.method || 'GET',
        headers,
        signal: AbortSignal.timeout(25_000)
      });
    } catch {
      return new Response('Bad Gateway', { status: 502 });
    }
  });

  registerIpcHandlers();

  const cspDirectives = [
    "default-src 'self'",
    isDev ? "script-src 'self' 'unsafe-inline' http://localhost:5173" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' uecfi-media: uecfi-cloud: data: blob: http://127.0.0.1:* https:",
    "media-src 'self' uecfi-media: uecfi-cloud: blob: mediastream: http://127.0.0.1:* https:",
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    [
      "connect-src 'self'",
      'wss: ws:',
      'https:',
      'data:',
      'blob:',
      'uecfi-media:',
      'uecfi-cloud:',
      'http://127.0.0.1:*',
      'https://generativelanguage.googleapis.com',
      'https://api.groq.com',
      ...(isDev ? ['http://localhost:5173', 'ws://localhost:5173'] : [])
    ].join(' '),
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'"
  ].join('; ');

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (
      permission === 'media' ||
      permission === 'mediaKeySystem' ||
      permission === 'clipboard-sanitized-write'
    ) {
      callback(true);
      return;
    }
    callback(false);
  });

  if (process.platform === 'darwin') {
    systemPreferences.askForMediaAccess('camera').catch(() => {});
    systemPreferences.askForMediaAccess('microphone').catch(() => {});
  }

  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube.com/*', 'https://www.youtube-nocookie.com/*'] },
    (details, callback) => {
      const requestHeaders = { ...details.requestHeaders };
      const currentRef = requestHeaders.Referer ?? requestHeaders.referer ?? '';
      if (!currentRef || currentRef.startsWith('file://')) {
        requestHeaders.Referer = 'https://remote.uecfi.net/';
      }
      callback({ requestHeaders });
    }
  );

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const isRendererDoc =
      details.url.startsWith('file://') || details.url.startsWith('http://localhost:5173');
    if (!isRendererDoc) {
      callback({ responseHeaders: details.responseHeaders });
      return;
    }
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [cspDirectives]
      }
    });
  });

  remoteServer = new LocalRemoteServer({
    port: 4850,
    distDir,
    mediaDir,
    whitelistPath: path.join(app.getPath('userData'), 'whitelisted-devices.json'),
    isDev,
    onClientCountChange: (count) => {
      remoteInfo.connectedClients = count;
      if (operatorWindow && !operatorWindow.isDestroyed()) {
        operatorWindow.webContents.send('remote:clientCount', count);
      }
    },
    onRemoteCommand: (cmd) => {
      if (operatorWindow && !operatorWindow.isDestroyed()) {
        operatorWindow.webContents.send('remote:command', cmd);
      }
    },
    onWhitelistChange: (devices) => {
      if (operatorWindow && !operatorWindow.isDestroyed()) {
        operatorWindow.webContents.send('remote:whitelistChanged', devices);
      }
    },
    onChatMessage: (msg) => {
      if (operatorWindow && !operatorWindow.isDestroyed()) {
        operatorWindow.webContents.send('remote:chatMessage', msg);
      }
    },
    onParticipantSignal: (msg) => {
      if (
        (msg.type === 'RTC_OFFER' || msg.type === 'RTC_ANSWER' || msg.type === 'RTC_ICE') &&
        msg.toId === 'screen:main'
      ) {
        if (mainScreenWindow && !mainScreenWindow.isDestroyed()) {
          mainScreenWindow.webContents.send('participants:signal', msg);
        }
        return;
      }
      if (
        (msg.type === 'RTC_OFFER' || msg.type === 'RTC_ANSWER' || msg.type === 'RTC_ICE') &&
        msg.toId === 'screen:overflow'
      ) {
        if (overflowScreenWindow && !overflowScreenWindow.isDestroyed()) {
          overflowScreenWindow.webContents.send('participants:signal', msg);
        }
        return;
      }
      if (operatorWindow && !operatorWindow.isDestroyed()) {
        operatorWindow.webContents.send('participants:signal', msg);
      }
    },
    onScrcpySocket: (streamId, ws) => {
      return scrcpyManager ? scrcpyManager.attachWebSocketClient(streamId, ws) : false;
    }
  });

  try {
    const started = await remoteServer.start();
    remoteInfo = {
      ...remoteInfo,
      ...started,
      serverError: null
    };
  } catch (err) {
    console.error('Failed to start LocalRemoteServer:', err);
    remoteInfo = {
      ...remoteInfo,
      serverError: err instanceof Error ? err.message : String(err)
    };
  }

  // Load persisted signalingRelayUrl if available, then start main-process keep-alive ping
  try {
    const secretsFile = path.join(app.getPath('userData'), 'secrets.json');
    if (fs.existsSync(secretsFile)) {
      const store = JSON.parse(fs.readFileSync(secretsFile, 'utf8')) as Record<string, string>;
      const encoded = store['participant_network_settings'];
      if (encoded) {
        const raw = safeStorage.isEncryptionAvailable()
          ? safeStorage.decryptString(Buffer.from(encoded, 'base64'))
          : encoded;
        const parsed = JSON.parse(raw) as { signalingRelayUrl?: unknown };
        if (typeof parsed?.signalingRelayUrl === 'string' && parsed.signalingRelayUrl.trim()) {
          signalingRelayUrl = parsed.signalingRelayUrl.trim();
        }
      }
    }
  } catch {
    // Fall back to default signalingRelayUrl
  }
  startSignalingHealthPing();

  if (app.isPackaged) {
    setupAutoUpdater();
    const updateCheckTimer = setTimeout(() => {
      void checkForAppUpdates();
    }, 6000);
    if (updateCheckTimer.unref) updateCheckTimer.unref();
  }

  ipcMain.on('theme:set', (_event, mode: unknown) => {
    if (mode === 'system' || mode === 'light' || mode === 'dark') {
      nativeTheme.themeSource = mode;
      syncWindowThemeColors();
    }
  });
  nativeTheme.on('updated', syncWindowThemeColors);

  createOperatorWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      // Load persisted signalingRelayUrl if available, then start main-process keep-alive ping
  try {
    const secretsFile = path.join(app.getPath('userData'), 'secrets.json');
    if (fs.existsSync(secretsFile)) {
      const store = JSON.parse(fs.readFileSync(secretsFile, 'utf8')) as Record<string, string>;
      const encoded = store['participant_network_settings'];
      if (encoded) {
        const raw = safeStorage.isEncryptionAvailable()
          ? safeStorage.decryptString(Buffer.from(encoded, 'base64'))
          : encoded;
        const parsed = JSON.parse(raw) as { signalingRelayUrl?: unknown };
        if (typeof parsed?.signalingRelayUrl === 'string' && parsed.signalingRelayUrl.trim()) {
          signalingRelayUrl = parsed.signalingRelayUrl.trim();
        }
      }
    }
  } catch {
    // Fall back to default signalingRelayUrl
  }
  startSignalingHealthPing();

  if (app.isPackaged) {
    setupAutoUpdater();
    const updateCheckTimer = setTimeout(() => {
      void checkForAppUpdates();
    }, 6000);
    if (updateCheckTimer.unref) updateCheckTimer.unref();
  }

  createOperatorWindow();
    }
  });
});
}

app.on('before-quit', () => {
  if (signalingPingTimer) {
    clearInterval(signalingPingTimer);
    signalingPingTimer = null;
  }
  if (displaySleepBlockerId !== null && powerSaveBlocker.isStarted(displaySleepBlockerId)) {
    powerSaveBlocker.stop(displaySleepBlockerId);
    displaySleepBlockerId = null;
  }
  void scrcpyManager?.stopAll();
  remoteServer?.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
