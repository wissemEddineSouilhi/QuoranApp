const { app, BrowserWindow, ipcMain, net, protocol, screen, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

/**
 * Adresse interne fixe. Les téléchargements, enregistrements et réglages y sont rattachés :
 * la changer les rendrait introuvables.
 */
const ORIGIN = 'app://tajwid';
/** Pour développer : adresse du serveur `npm start`, à la place des fichiers compilés. */
const DEV_URL = app.isPackaged ? undefined : process.env.TAJWID_DEV_URL;
const FILES = app.isPackaged ? path.join(__dirname, 'app') : path.join(__dirname, '../dist/telephone-app/browser');
const PERMISSIONS = ['fullscreen', 'screen-wake-lock'];
const BAR_HEIGHT = 60;
/** Mêmes couleurs que `--shell` et `--ink` dans `src/styles.css`. */
const BAR = {
  light: { color: '#d5dfd4', symbolColor: '#14261e' },
  dark: { color: '#060c09', symbolColor: '#eaf1ea' },
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

let window;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start);
}

function start() {
  protocol.handle('app', serve);
  allowOnlyWhatIsNeeded();
  ipcMain.on('dark', (event, dark) => {
    if (!isOurs(event.senderFrame?.url)) return;
    window?.setTitleBarOverlay({ ...(dark ? BAR.dark : BAR.light), height: BAR_HEIGHT });
  });
  openWindow();
}

/** Sert les fichiers de l'app. Une adresse sans fichier (« /reader ») ouvre la page principale. */
function serve(request) {
  const { host, pathname } = new URL(request.url);
  const file = path.join(FILES, decodeURIComponent(pathname));
  const inside = file.startsWith(FILES + path.sep);
  if (host !== 'tajwid' || !inside) return new Response(null, { status: 404 });
  const target = path.extname(file) ? file : path.join(FILES, 'index.html');
  return net.fetch(pathToFileURL(target).toString()).catch(() => new Response(null, { status: 404 }));
}

function isOurs(url) {
  return !!url && (url.startsWith(`${ORIGIN}/`) || (!!DEV_URL && url.startsWith(DEV_URL)));
}

/** Micro, plein écran et écran allumé : rien d'autre. */
function allowOnlyWhatIsNeeded() {
  const allowed = (permission, types) =>
    PERMISSIONS.includes(permission) || (permission === 'media' && types.every((type) => type === 'audio'));
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) =>
    callback(isOurs(details.requestingUrl) && allowed(permission, details.mediaTypes ?? [])),
  );
  session.defaultSession.setPermissionCheckHandler((contents, permission, origin, details) =>
    isOurs(`${origin.replace(/\/$/, '')}/`) && allowed(permission, [details.mediaType ?? 'audio']),
  );
}

function openWindow() {
  const saved = readBounds();
  window = new BrowserWindow({
    width: 1320,
    height: 840,
    ...saved?.bounds,
    minWidth: 900,
    minHeight: 600,
    title: 'تجويد',
    icon: app.isPackaged ? undefined : path.join(__dirname, '../assets/icon-only.png'),
    backgroundColor: BAR.dark.color,
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { ...BAR.dark, height: BAR_HEIGHT },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // La minuterie et l'enchaînement des sourates continuent quand la fenêtre est réduite.
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
      spellcheck: false,
    },
  });
  if (app.isPackaged) window.removeMenu();
  if (saved?.maximized) window.maximize();
  window.once('ready-to-show', () => window.show());
  window.on('close', () => {
    // Écrit tout de suite les derniers réglages et téléchargements sur le disque.
    session.defaultSession.flushStorageData();
    saveBounds();
  });
  // La fenêtre ne quitte jamais l'app ; un lien externe s'ouvre dans le navigateur.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (!isOurs(url)) event.preventDefault();
  });
  void window.loadURL(DEV_URL ?? `${ORIGIN}/`);
}

function boundsFile() {
  return path.join(app.getPath('userData'), 'window.json');
}

/** Dernière taille et place, sauf si l'écran où était la fenêtre n'est plus branché. */
function readBounds() {
  try {
    const saved = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    const { x, y, width, height } = saved.bounds;
    const visible = screen.getAllDisplays().some(({ workArea: area }) =>
      x < area.x + area.width - 100 && x + width > area.x + 100 && y >= area.y - 10 && y < area.y + area.height - 100,
    );
    return visible && height ? saved : null;
  } catch {
    return null;
  }
}

function saveBounds() {
  try {
    fs.writeFileSync(boundsFile(), JSON.stringify({ bounds: window.getNormalBounds(), maximized: window.isMaximized() }));
  } catch (error) {
    console.warn('Place de la fenêtre non enregistrée', error);
  }
}
