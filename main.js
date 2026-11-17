/* Mikan — Electron main process.
 * Owns the transparent always-on-top window, click-through hit testing,
 * the global input hook, window dragging and the tray.
 */
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, shell } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const licence = require('./license');

const ARGS = process.argv.slice(2);

// The cat has to be able to purr on its own, without a click in the window,
// so lift Chromium's autoplay gate for this app only.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const SHOT = ARGS.includes('--shot');
const DEMO = ARGS.includes('--demo');
const STATE = (ARGS.find((a) => a.startsWith('--state=')) || '').split('=')[1] || '';
const STYLE = (ARGS.find((a) => a.startsWith('--style=')) || '').split('=')[1] || '';
const EYES = (ARGS.find((a) => a.startsWith('--eyes=')) || '').split('=')[1] || '';
const CURSOR = (ARGS.find((a) => a.startsWith('--cursor=')) || '').split('=')[1] || '';
const BREED = (ARGS.find((a) => a.startsWith('--breed=')) || '').split('=')[1] || '';
const SWAP = (ARGS.find((a) => a.startsWith('--swap=')) || '').split('=')[1] || '';

/* Boot log.
 *
 * A packaged build has no console, so a failure before the window appears is invisible.
 * Everything early goes to boot.log under userData, and the two process-level traps make
 * sure an exception cannot disappear silently. */
function bootLog(msg) {
  try {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'boot.log'),
      new Date().toISOString() + '  ' + msg + '\n', 'utf8');
  } catch (_) { /* logging must never be the thing that breaks startup */ }
}

process.on('uncaughtException', (err) => {
  bootLog('uncaughtException: ' + ((err && err.stack) || err));
});
process.on('unhandledRejection', (err) => {
  bootLog('unhandledRejection: ' + ((err && err.stack) || err));
});

const WIN_W = 360;
const WIN_H = 360;

let win = null;
let restorePos = null;
let switchingCat = false;   // where to put a rebuilt window, so switching cats does not move it
let tray = null;
let hook = null;
let hookReady = false;

let hit = null;              // cat bounding box in window-local CSS px
let ignoring = true;
let dragging = false;
let dragOffset = { x: 0, y: 0 };
let dragStart = { x: 0, y: 0 };
let lastDrag = { x: 0, y: 0 };
let lastCursor = null;
let lastCursorAt = 0;
let paused = false;

// ------------------------------------------------------------------ window

function createWindow() {
  bootLog('createWindow');
  const d = screen.getPrimaryDisplay();
  const wa = d.workArea;

  const homeX = Math.round(wa.x + wa.width - WIN_W - 40);
  const homeY = Math.round(wa.y + wa.height - WIN_H - 40);
  win = new BrowserWindow({
    width: WIN_W,
    height: WIN_H,
    x: restorePos ? restorePos.x : homeX,
    y: restorePos ? restorePos.y : homeY,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  // Renderer console output is otherwise invisible from the terminal; with
  // MIKAN_DEBUG set it is echoed so an art-layer exception is not a blank cat
  // with no explanation.
  if (process.env.MIKAN_DEBUG) {
    win.webContents.on('console-message', (_e, level, message, line, sourceId) => {
      console.error(`[renderer] ${message}  (${sourceId}:${line})`);
    });
  }

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });

  const q = [];
  if (DEMO) q.push('demo=1');
  if (STATE) q.push('state=' + encodeURIComponent(STATE));
  q.push('style=' + encodeURIComponent(STYLE || CATS[currentCat].style));
  if (EYES) q.push('eyes=' + encodeURIComponent(EYES));
  if (CURSOR) q.push('cursor=' + encodeURIComponent(CURSOR));
  q.push('breed=' + encodeURIComponent(currentBreed || storedBreed()));
  if (SHOT) q.push('shot=1', 'freeze=1');
  // --shot-clean keeps the background transparent so the silhouette can be
  // trimmed and compared against a reference image
  if (SHOT && !ARGS.includes('--shot-clean')) q.push('bg=1');
  if (process.env.MIKAN_DEBUG) q.push('debug=1');
  const url = 'file://' + path.join(__dirname, 'src', 'index.html').replace(/\\/g, '/') + (q.length ? '?' + q.join('&') : '');
  win.loadURL(url);

  {
    const self = win;
    self.on('closed', () => {
      if (win === self) win = null;
    });
  }

  if (process.env.MIKAN_DEBUG) {
    win.webContents.on('console-message', (_e, level, message) => {
      console.log('[renderer] ' + message);
    });
  }

  if (!SHOT) {
    setInterval(pollCursor, 16);
  }
}

// -------------------------------------------------------------- hit testing

function insideHit(localX, localY) {
  if (!hit) return false;
  // slightly generous box so the cat is easy to grab
  return localX >= hit.x && localX <= hit.x + hit.w && localY >= hit.y && localY <= hit.y + hit.h;
}

function setIgnore(next) {
  if (next === ignoring) return;
  ignoring = next;
  if (!win) return;
  if (process.env.MIKAN_DEBUG) console.log('[hit] ignore=' + next);
  win.setIgnoreMouseEvents(next, next ? { forward: true } : undefined);
}

// ---------------------------------------------------------------- cursor

function pollCursor() {
  if (!win || win.isDestroyed() || paused) return;
  const p = screen.getCursorScreenPoint();
  const now = Date.now();
  const dt = Math.max(0.008, (now - lastCursorAt) / 1000);
  lastCursorAt = now;

  if (dragging) {
    win.setPosition(Math.round(p.x - dragOffset.x), Math.round(p.y - dragOffset.y));
    const ddx = p.x - lastDrag.x;
    const ddy = p.y - lastDrag.y;
    lastDrag = { x: p.x, y: p.y };
    win.webContents.send('mikan:drag-move', {
      dx: p.x - dragStart.x,
      dy: p.y - dragStart.y,
      ddx,
      ddy,
    });
  }

  const [wx, wy] = win.getPosition();
  const lx = p.x - wx;
  const ly = p.y - wy;

  if (!dragging) setIgnore(!insideHit(lx, ly));

  win.webContents.send('mikan:cursor', { x: p.x, y: p.y, dt, wx, wy });
  lastCursor = p;
}

ipcMain.on('mikan:hit', (_e, rect) => { hit = rect; });

ipcMain.on('mikan:state', (_e, name) => {
  if (!process.env.MIKAN_QUIET) console.log('[state] ' + name);
});

// Art-layer warnings (e.g. Mikan's frozen geometry drifting). Renderer console
// output is invisible from the terminal, so it is echoed here — and it is
// deliberately NOT silenced by MIKAN_QUIET, because it means someone broke the
// approved tabby by accident.
ipcMain.on('mikan:art', (_e, msg) => {
  console.error(String(msg));
});

ipcMain.on('mikan:drag-start', (_e, pt) => {
  if (!win) return;
  const [wx, wy] = win.getPosition();
  dragging = true;
  dragStart = { x: pt.x, y: pt.y };
  lastDrag = { x: pt.x, y: pt.y };
  dragOffset = { x: pt.x - wx, y: pt.y - wy };
  if (process.env.MIKAN_DEBUG) console.log('[drag] start at ' + wx + ',' + wy);
  setIgnore(false);
});

ipcMain.on('mikan:drag-end', () => {
  dragging = false;
  if (process.env.MIKAN_DEBUG && win) {
    const pos = win.getPosition();
    console.log('[drag] end at ' + pos.join(','));
  }
  win.webContents.send('mikan:drag-end');
});

// ------------------------------------------------------------ input hook

function startHook() {
  // In a packaged build __dirname is inside app.asar, and a program cannot be spawned from
  // inside an archive - native/ is listed in asarUnpack, so the exe sits next to the asar
  // at app.asar.unpacked/native and the path has to be rewritten.
  let exe = path.join(__dirname, 'native', 'InputHook.exe');
  bootLog('startHook exe=' + exe);
  if (exe.includes('app.asar')) exe = exe.replace('app.asar', 'app.asar.unpacked');
  if (!fs.existsSync(exe)) {
    console.warn('[hook] InputHook.exe missing — keyboard reactivity disabled');
    return;
  }
  try {
    hook = spawn(exe, [], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  } catch (err) {
    console.warn('[hook] spawn failed', err.message);
    return;
  }

  let buf = '';
  hook.stdout.on('data', (chunk) => {
    buf += chunk.toString();
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      handleHookLine(line);
    }
  });

  hook.on('exit', (code) => {
    hookReady = false;
    hook = null;
    if (code !== 0 && !app.isQuitting) {
      setTimeout(startHook, 3000);
    }
  });
}

function handleHookLine(line) {
  if (line === 'READY') { hookReady = true; return; }
  if (line.startsWith('ERR')) { console.warn('[hook]', line); return; }
  if (!win || win.isDestroyed()) return;

  const parts = line.split(' ');
  if (parts[0] === 'K' && parts[2] === '1') {
    win.webContents.send('mikan:key', { vk: Number(parts[1]) });
  } else if (parts[0] === 'W') {
    win.webContents.send('mikan:wheel', { delta: Number(parts[1]) });
  }
}

// ---------------------------------------------------------------- tray

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'tray.png');
  let img = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
  if (!img.isEmpty()) img = img.resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip(catLabel(currentCat));

  let soundOn = true;
  const rebuild = () => {
    const menu = Menu.buildFromTemplate([
      { label: catLabel(currentCat), enabled: false },
      { type: 'separator' },
      {
        label: '声音',
        type: 'checkbox',
        checked: soundOn,
        click: () => {
          soundOn = !soundOn;
          if (win) win.webContents.send('mikan:sound', { on: soundOn });
          rebuild();
        },
      },
      {
        label: '暂停互动（让它睡觉）',
        type: 'checkbox',
        checked: paused,
        click: () => {
          paused = !paused;
          if (win) win.webContents.send('mikan:pause', { on: paused });
          rebuild();
        },
      },
      {
        label: '换一只猫',
        submenu: Object.keys(CATS).map((name) => ({
          label: CATS[name].label,
          type: 'radio',
          checked: currentCat === name,
          click: () => {
            switchCat(name);
            rebuild();
            if (tray) tray.setToolTip(catLabel(name));
          },
        })),
      },
      { label: '回到右下角', click: () => resetPosition() },
      {
        label: licence.isDisabled() ? '许可证：开发模式' : `许可证：${licence.status().email || '已激活'}`,
        click: async () => {
          const s = licence.status();
          const { dialog } = require('electron');
          const detail = licence.isDisabled()
            ? '尚未配置 Lemon Squeezy 的 productId，授权门是关闭的。\n填好 license.js 顶部的 storeId / productId 后生效。'
            : `邮箱：${s.email || '未知'}\n离线宽限剩余 ${s.daysLeft} 天`;
          const r = await dialog.showMessageBox({
            type: 'info',
            title: 'Mikan 许可证',
            message: s.licensed ? '已激活' : '未激活',
            detail,
            buttons: ['好', '取消激活本机'],
            defaultId: 0,
            cancelId: 0,
          });
          if (r.response === 1) {
            await licence.deactivate();
            app.isQuitting = true;
            app.quit();
          }
        },
      },
      { type: 'separator' },
      { label: '退出', click: () => { app.isQuitting = true; app.quit(); } },
    ]);
    tray.setContextMenu(menu);
  };
  rebuild();
}

function resetPosition() {
  if (!win) return;
  const d = screen.getPrimaryDisplay();
  const wa = d.workArea;
  win.setPosition(Math.round(wa.x + wa.width - WIN_W - 40), Math.round(wa.y + wa.height - WIN_H - 40));
}

// ---------------------------------------------------------------- breed
// The chosen coat is remembered between launches. --breed= still wins, which
// is what the screenshot tooling relies on.
const BREED_NAMES = { tabby: 'Mikan 蜜柑' };

// Which CAT is on the desktop. A cat is an art module, so switching one rebuilds the
// window with a different ?style=; the breed is the palette inside the cute module and
// stays separate.
const CATS = {
  mikan: { label: 'Mikan 蜜柑', style: 'cute' },
  shiratama: { label: 'Shiratama 白玉', style: 'ragdoll' },
};

function catLabel(name) {
  return (CATS[name] || CATS.mikan).label;
}

function catFile() {
  return path.join(app.getPath('userData'), 'cat.json');
}

function breedFile() {
  return path.join(app.getPath('userData'), 'breed.json');
}

function storedBreed() {
  if (BREED) return BREED;
  try {
    // strip a UTF-8 BOM: editors and PowerShell's -Encoding utf8 add one, and
    // JSON.parse throws on it, which would silently reset the user's choice
    const raw = JSON.parse(fs.readFileSync(breedFile(), 'utf8').replace(/^\uFEFF/, ''));
    return BREED_NAMES[raw.breed] ? raw.breed : 'tabby';
  } catch (_) {
    return 'tabby';
  }
}

let currentBreed = 'tabby';
let currentCat = 'mikan';

function storedCat() {
  // --style= on the command line wins, so the screenshot tooling keeps working
  if (STYLE) {
    const hit = Object.keys(CATS).find((k) => CATS[k].style === STYLE);
    return hit || 'mikan';
  }
  try {
    const raw = JSON.parse(fs.readFileSync(catFile(), 'utf8').replace(/^\uFEFF/, ''));
    return CATS[raw.cat] ? raw.cat : 'mikan';
  } catch (_) {
    return 'mikan';
  }
}

/* Switch cats by rebuilding the window: a cat IS an art module, and the module is
 * chosen from ?style= when the page loads, so it cannot be swapped in place the way a
 * breed (a palette) can. The window's position is carried over. */
function switchCat(name) {
  if (!CATS[name] || name === currentCat) return;
  setCat(name);
  const old = win;
  restorePos = null;
  if (old && !old.isDestroyed()) {
    const b = old.getBounds();
    restorePos = { x: b.x, y: b.y };
  }
  // Build the replacement BEFORE closing the old window: window-all-closed quits the app,
  // and destroying first left a tick with zero windows.
  switchingCat = true;
  try {
    createWindow();
  } finally {
    if (old && !old.isDestroyed()) old.close();
    setTimeout(() => { switchingCat = false; }, 0);
  }
}

function setCat(name) {
  if (!CATS[name]) return;
  currentCat = name;
  try {
    fs.mkdirSync(path.dirname(catFile()), { recursive: true });
    fs.writeFileSync(catFile(), JSON.stringify({ cat: name }), 'utf8');
  } catch (err) {
    console.warn('[cat] cannot save:', err.message);
  }
}

function setBreed(name, persist = true) {
  if (!BREED_NAMES[name]) return;
  currentBreed = name;
  if (win && !win.isDestroyed()) win.webContents.send('mikan:breed', name);
  if (persist) {
    try {
      fs.mkdirSync(path.dirname(breedFile()), { recursive: true });
      fs.writeFileSync(breedFile(), JSON.stringify({ breed: name }), 'utf8');
    } catch (err) {
      console.warn('[breed] cannot save:', err.message);
    }
  }
}

ipcMain.on('mikan:breed-changed', (_e, name) => {
  if (BREED_NAMES[name]) {
    currentBreed = name;
    // already applied in the renderer; just remember it
    try {
      fs.mkdirSync(path.dirname(breedFile()), { recursive: true });
      fs.writeFileSync(breedFile(), JSON.stringify({ breed: name }), 'utf8');
    } catch (_) {}
  }
});


// ---------------------------------------------------------------- licence
// The pet only starts once the licence gate passes. While license.js has no
// productId (dev mode) ensure() resolves true immediately.
let activationWin = null;

function startPet() {
  currentCat = storedCat();
  currentBreed = storedBreed();
  createWindow();
  if (!SHOT) {
    startHook();
    createTray();
  }
  if (SHOT) setTimeout(capture, SWAP ? 2900 : 1600);
  // dev helper: exercise the live cat switch over the real tray path
  if (process.env.MIKAN_SWITCH_TEST && !SHOT) {
    setTimeout(() => switchCat(process.env.MIKAN_SWITCH_TEST), 2500);
  }
  // dev helper: exercise the live breed swap over the real IPC path
  if (SWAP) setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.send('mikan:breed', SWAP); }, 1500);
}

function showActivation() {  if (activationWin) { activationWin.focus(); return; }
  activationWin = new BrowserWindow({
    width: 400,
    height: 300,
    resizable: false,
    frame: false,
    backgroundColor: '#141822',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload-activate.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  const page = path.join(__dirname, 'src', 'activate.html');
  activationWin.loadFile(page).then(
    () => console.log('[licence] activation page loaded'),
    (err) => console.error('[licence] activation page failed:', err.message)
  );
  activationWin.webContents.on('did-fail-load', (_e, code, desc) => {
    console.error('[licence] did-fail-load', code, desc);
  });
  activationWin.once('ready-to-show', () => {
    console.log('[licence] showing activation window');
    activationWin.setAlwaysOnTop(true);
    activationWin.center();
    activationWin.focus();
    activationWin.show();
  });
  activationWin.on('closed', () => {
    activationWin = null;
    // Closing the activation window without a licence ends the app.
    if (!app.isQuitting && !win) { app.isQuitting = true; app.quit(); }
  });
}

ipcMain.handle('lic:activate', async (_e, key) => licence.activate(key));

let petStarted = false;

ipcMain.on('lic:done', () => {
  if (petStarted) return;
  petStarted = true;
  // Start the pet BEFORE tearing down the activation window: if the last
  // window closes, Electron fires window-all-closed and quits the app.
  startPet();
  if (activationWin) {
    const w = activationWin;
    activationWin = null;
    w.destroy();
  }
});

ipcMain.on('lic:quit', () => {
  app.isQuitting = true;
  app.quit();
});

ipcMain.on('lic:buy', () => {
  if (licence.CONFIG.buyUrl) shell.openExternal(licence.CONFIG.buyUrl);
});

// ---------------------------------------------------------------- lifecycle

app.whenReady().then(async () => {
  bootLog('whenReady, argv=' + JSON.stringify(process.argv) + ' packaged=' + app.isPackaged);
  // dev helper: render the activation window to a PNG instead of relying on a
  // screen grab (the desktop is often covered by other windows)
  if (ARGS.includes('--shot-activate')) {
    showActivation();
    const ERR = ARGS.includes('--shot-activate-err');
    if (ERR) {
      setTimeout(() => {
        activationWin.webContents.executeJavaScript(
          `document.getElementById('key').value='00000000-0000-0000-0000-000000000000';` +
          `document.getElementById('go').click();`
        );
      }, 700);
    }
    setTimeout(async () => {
      try {
        const img = await activationWin.webContents.capturePage();
        const out = path.join(__dirname, 'shots', ERR ? 'activate-error.png' : 'activate-window.png');
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, img.toPNG());
        console.log('WROTE ' + out);
      } catch (err) {
        console.error('capture failed', err);
      }
      app.isQuitting = true;
      app.quit();
    }, ERR ? 3200 : 1500);
    return;
  }

  let ok = false;
  bootLog('licence gate: checking (disabled=' + licence.isDisabled() + ')');
  try {
    ok = await licence.ensure();
  } catch (err) {
    console.error('[licence] ensure failed:', err && err.message);
  }
  bootLog('licence gate = ' + (ok ? 'pass' : 'needs activation'));
  console.log('[licence] gate =', ok ? 'pass' : 'needs activation');
  if (ok) startPet();
  else showActivation();
});

async function capture() {
  try {
    if (process.env.MIKAN_DEBUG) {
      const dump = await win.webContents.executeJavaScript(`
        (() => {
          const p = window.__mikan.pet.pose;
          const bad = {};
          for (const k in p) if (typeof p[k] !== 'number' || !isFinite(p[k])) bad[k] = String(p[k]);
          const g = (id) => {
            const el = document.querySelector(id);
            return el ? (el.getAttribute('transform') || 'none') : 'missing';
          };
          const stripes = [...document.querySelectorAll('#foreheadG path')];
          const sb = stripes.map((el) => {
            const r = el.getBBox();
            return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
          });
          return JSON.stringify({
            stripeCount: stripes.length,
            stripeBoxes: sb,
            bad,
            pupilX: p.pupilX, pupilY: p.pupilY,
            eyeShiftY: p.eyeShiftY, headDY: p.headDY,
            pupilL: g('#pupilL'),
            eyeL: g('#eyeL'),
            pawL: g('#pawL'), pawBase: JSON.stringify(window.__mikan.pet.pawBase),
          });
        })()
      `);
      console.log('[pose] ' + dump);
    }
    const img = await win.webContents.capturePage();
    const suffix = (STYLE ? '-' + STYLE : '') + (EYES ? '-' + EYES : '');
    const out = path.join(__dirname, 'shots', `shot-${STATE || 'idle'}${suffix}.png`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, img.toPNG());
    console.log('WROTE ' + out);

    // dev helper: a second frame a moment later, so tail motion can be
    // measured as a pixel delta instead of guessed from a still
    if (ARGS.includes('--shot-pair')) {
      await new Promise((r) => setTimeout(r, 150));
      const img2 = await win.webContents.capturePage();
      const out2 = path.join(__dirname, 'shots', `shot-${STATE || 'idle'}${suffix}-b.png`);
      fs.writeFileSync(out2, img2.toPNG());
      console.log('WROTE ' + out2);
    }
  } catch (e) {
    console.error('capture failed', e);
  }
  app.isQuitting = true;
  app.quit();
}

app.on('window-all-closed', () => {
  // a cat switch briefly has one window closing while its replacement is built
  if (switchingCat) return;
  app.isQuitting = true;
  app.quit();
});

app.on('before-quit', () => {
  app.isQuitting = true;
  if (hook) {
    try { hook.stdin.end(); hook.kill(); } catch (_) {}
  }
});
