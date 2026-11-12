/* Mikan — licence gate.
 *
 * Uses Lemon Squeezy's hosted licence API: they collect the money, issue the
 * key and keep the activation records, so this file only does three calls.
 *
 *   activate  -> exchange a key for an instance id (one per machine)
 *   validate  -> confirm the instance is still good (every `graceDays`)
 *   deactivate-> free the seat when the user moves machines
 *
 * The local record lives in userData/license.json. If it is younger than
 * `graceDays` the app starts offline without touching the network.
 */
const { app } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');

const CONFIG = {
  // ── fill these in after creating the product on Lemon Squeezy ──────────────
  // While productId is 0 the gate is disabled and the app runs unlicensed,
  // which is what you want during development.
  storeId: 0,
  productId: 0,
  // ──────────────────────────────────────────────────────────────────────────
  apiBase: 'https://api.lemonsqueezy.com/v1/licenses',
  graceDays: 30,
  buyUrl: 'https://your-store.lemonsqueezy.com/checkout/buy/YOUR-VARIANT-ID',
};

function recordPath() {
  return path.join(app.getPath('userData'), 'license.json');
}

function readRecord() {
  try {
    // strip a UTF-8 BOM: JSON.parse throws on it and we would look unlicensed
    return JSON.parse(fs.readFileSync(recordPath(), 'utf8').replace(/^\uFEFF/, ''));
  } catch (_) {
    return null;
  }
}

function writeRecord(rec) {
  try {
    fs.mkdirSync(path.dirname(recordPath()), { recursive: true });
    fs.writeFileSync(recordPath(), JSON.stringify(rec, null, 2), 'utf8');
  } catch (err) {
    console.warn('[licence] cannot write record:', err.message);
  }
}

function clearRecord() {
  try { fs.unlinkSync(recordPath()); } catch (_) {}
}

async function call(endpoint, params) {
  const body = new URLSearchParams(params).toString();
  const res = await fetch(`${CONFIG.apiBase}/${endpoint}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  if (!res.ok && res.status >= 500) throw new Error('server ' + res.status);
  return res.json();
}

function machineName() {
  return `Mikan-${os.hostname()}`.slice(0, 60);
}

// The API answers in English; show the common cases in the user's language.
function humanError(raw) {
  const e = String(raw || '').toLowerCase();
  if (e.includes('not found')) return '密钥不存在，请检查是否粘贴完整';
  if (e.includes('disabled')) return '这个密钥已被停用，请联系卖家';
  if (e.includes('activation limit')) return '激活次数已用完，请先在旧设备上取消激活';
  if (e.includes('expired')) return '密钥已过期';
  return raw || '激活失败';
}

/** True when the gate is not configured yet (development mode). */
function isDisabled() {
  return !CONFIG.productId;
}

async function activate(rawKey) {
  const key = String(rawKey || '').trim();
  if (!key) return { ok: false, message: '请输入许可证密钥' };

  let res;
  try {
    res = await call('activate', {
      license_key: key,
      instance_name: machineName() + '-' + crypto.randomBytes(2).toString('hex'),
    });
  } catch (err) {
    return { ok: false, message: '连不上授权服务器，请检查网络后重试' };
  }

  if (!res || !res.activated) {
    return { ok: false, message: humanError(res && res.error) };
  }
  // Never trust a key that belongs to a different product in the same store.
  if (res.meta && res.meta.product_id && res.meta.product_id !== CONFIG.productId) {
    return { ok: false, message: '这个密钥不属于 Mikan' };
  }

  const rec = {
    key,
    instanceId: res.instance && res.instance.id,
    email: (res.meta && res.meta.customer_email) || '',
    activatedAt: Date.now(),
    lastValidatedAt: Date.now(),
  };
  writeRecord(rec);
  return { ok: true, email: rec.email };
}

async function validateRecord(rec) {
  try {
    const res = await call('validate', { license_key: rec.key, instance_id: rec.instanceId });
    if (res && res.valid) {
      writeRecord({ ...rec, lastValidatedAt: Date.now() });
      return 'valid';
    }
    return 'invalid';
  } catch (_) {
    return 'offline';
  }
}

async function deactivate() {
  const rec = readRecord();
  if (rec && rec.key && rec.instanceId) {
    try {
      await call('deactivate', { license_key: rec.key, instance_id: rec.instanceId });
    } catch (_) { /* best effort — still clear locally */ }
  }
  clearRecord();
  return { ok: true };
}

/** Called at startup. Returns true when the cat may run. */
async function ensure() {
  if (isDisabled()) {
    console.log('[licence] not configured - running unlicensed (dev mode)');
    return true;
  }
  const rec = readRecord();
  if (!rec || !rec.key || !rec.instanceId) return false;

  const ageDays = (Date.now() - (rec.lastValidatedAt || 0)) / 86400000;
  if (ageDays < CONFIG.graceDays) return true;      // still inside the offline window

  const verdict = await validateRecord(rec);
  if (verdict === 'invalid') { clearRecord(); return false; }
  return true;                                       // valid, or offline → let them in
}

function status() {
  if (isDisabled()) return { licensed: true, dev: true, email: '', daysLeft: 0 };
  const rec = readRecord();
  if (!rec) return { licensed: false, dev: false, email: '', daysLeft: 0 };
  const ageDays = (Date.now() - (rec.lastValidatedAt || 0)) / 86400000;
  return {
    licensed: true,
    dev: false,
    email: rec.email || '',
    daysLeft: Math.max(0, Math.round(CONFIG.graceDays - ageDays)),
    activatedAt: rec.activatedAt,
  };
}

module.exports = { ensure, activate, deactivate, status, isDisabled, CONFIG, readRecord };
