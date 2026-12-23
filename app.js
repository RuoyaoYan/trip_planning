/* 旅行账本 · trip planner + ledger. Data lives in data/trip.json of this repo. */
(() => {
'use strict';
const GH = { owner: 'RuoyaoYan', repo: 'trip_planning', branch: 'main', path: 'data/trip.json' };
const COLS = ['expenses', 'plans', 'stays', 'tickets', 'saved'];

/* ---------- utils ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} },
  raw(k) { try { return localStorage.getItem(k) || '' } catch { return '' } },
  setRaw(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k) } catch {} }
};
const pad = n => String(n).padStart(2, '0');
const fmtD = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1) };
const today = () => fmtD(new Date());
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return fmtD(d) };
const WK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const md = s => { const d = parseD(s); return (d.getMonth() + 1) + '/' + d.getDate() };
const mdz = s => { const d = parseD(s); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WK[d.getDay()] };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const toCents = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(/[’'](?=\d{3})/g, '').replace(',', '.')); return isFinite(n) ? Math.round(n * 100) : 0 };
const c2s = c => (c / 100).toFixed(2);
const fmt = (c, cur) => { const s = Math.abs(c / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); const n = c < 0 ? '-' : ''; return cur === 'EUR' ? n + '€' + s : cur === 'CHF' ? n + 'CHF ' + s : n + '¥' + s };
const fmtY = y => fmt(Math.round(y * 100), 'CNY');
const b64enc = s => { const b = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(bin) };
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const gmaps = p => !p ? '' : p.name ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.name + (p.address ? ', ' + p.address : p.lat != null ? ` ${p.lat},${p.lng}` : '')) : p.lat != null ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : p.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.address) : '';
const groute = pts => { if (!pts.length) return ''; if (pts.length === 1) return gmaps(pts[0]); const ll = p => p.lat + ',' + p.lng; const mid = pts.slice(1, -1).slice(0, 9);
  return 'https://www.google.com/maps/dir/?api=1&origin=' + ll(pts[0]) + '&destination=' + ll(pts[pts.length - 1]) + (mid.length ? '&waypoints=' + encodeURIComponent(mid.map(ll).join('|')) : '') };
const gnav = p => p && p.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}` : gmaps(p);
function toast(t, ms = 2200) { const el = $('toast'); el.textContent = t; el.classList.remove('hide'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hide'), ms) }
function km(a, b) { const R = 6371, r = x => x * Math.PI / 180; const dLa = r(b.lat - a.lat), dLo = r(b.lng - a.lng); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) }

/* ---------- line icons (24px grid, currentColor) ---------- */
const IP = {
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  map: '<path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2-6-2Z"/><path d="M9 4.5v13M15 6.5v13"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c2.4-.3 4.4 1.2 5 4.3"/>',
  bed: '<path d="M3 18V7M3 13h18v5M21 18v-3.5a3 3 0 0 0-3-3h-7v1.5"/><circle cx="7" cy="10.5" r="1.8"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>',
  clip: '<rect x="5" y="4.5" width="14" height="16" rx="2"/><path d="M9 4.5h6v3H9z"/><path d="M8.5 12h7M8.5 16h4"/>',
  camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4Z"/><circle cx="12" cy="13.3" r="3.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  ticket: '<path d="M3.5 7h17v3a2 2 0 0 0 0 4v3h-17v-3a2 2 0 0 0 0-4Z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  pin: '<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 0 0-13 0c0 5 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
  star: '<path d="m12 4 2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7Z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/>',
  plane: '<path d="M10.5 20.5 12 15l-6.5 1L4 14.5l7-3.5V5a1.5 1.5 0 0 1 3 0v6l7 3.5-1.5 1.5-6.5-1 1.5 5.5Z"/>',
  train: '<rect x="6" y="3.5" width="12" height="13" rx="3"/><path d="M6 10h12M9 20l-1.5 1.5M15 20l1.5 1.5M9 13.5h.01M15 13.5h.01"/>',
  bus: '<rect x="4.5" y="4" width="15" height="13" rx="2.5"/><path d="M4.5 11h15M8 17v2.5M16 17v2.5"/>',
  ship: '<path d="M4 15h16l-2 4.5H6Z"/><path d="M7 15V9h10v6M12 4v5"/>',
  sight: '<path d="M4 20h16M5.5 20V10M18.5 20V10M9 20v-7M15 20v-7M3.5 10 12 4.5 20.5 10Z"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M16.5 21V3c-2 1.5-3 4-3 7h3"/>',
  cafe: '<path d="M4.5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V9Z"/><path d="M16.5 11h1.5a2 2 0 0 1 0 4h-1.5M8 3.5v2.5M11.5 3.5v2.5"/>',
  dot: '<circle cx="12" cy="12" r="3.5"/>',
  cog: '<path d="M3 20.5 21 13"/><rect x="7" y="5" width="10" height="9" rx="2.5" transform="rotate(-22 12 9.5)"/><path d="m8.5 15.5.8 1.8M12.5 13.8l.8 1.8M16.5 12.2l.8 1.8"/>',
  cable: '<path d="M3 5.5 21 3"/><path d="M12 4.3V8"/><rect x="6.5" y="8" width="11" height="10" rx="2.5"/><path d="M6.5 12.5h11"/>'
};
const I = (n, cls = '') => `<svg class="ic-svg ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IP[n] || IP.dot}</svg>`;

/* ---------- default + imported data ---------- */
const SEED = {
  version: 1,
  config: { trip: 'Euro Trip · 欧洲之旅', start: '2027-04-23', end: '2027-05-11', people: [{ id: 'p1', name: '我' }, { id: 'p2', name: '朋友' }, { id: 'p3', name: '爸爸' }, { id: 'p4', name: '妈妈' }], rates: { EUR: 7.75, CHF: 8.30 }, rateMode: 'each', ratesAt: '', updatedAt: 1 },
  expenses: [],
  plans: [{ id: 'ts-fra', date: '2027-04-23', type: 'move', title: '法兰克福机场 Frankfurt Airport', start: '15:15', end: '16:15', anytime: false, who: [], note: '', place: { name: 'Frankfurt Airport', address: '60547 Frankfurt am Main, Germany', lat: 50.0379, lng: 8.5622 }, updatedAt: 1 }],
  stays: [{ id: 'ts-ibis', name: 'ibis Frankfurt Centrum', address: 'Speicherstraße 4, 60327 Frankfurt am Main, Germany', lat: 50.1046, lng: 8.6648, from: '2027-04-23', to: '2027-04-24', who: [], booked: false, conf: '', url: '', note: '', updatedAt: 1 }],
  tickets: [], saved: []
};

/* ---------- state + sync ---------- */
let S = LS.get('trip.state', null) || JSON.parse(JSON.stringify(SEED));
let dirty = LS.get('trip.dirty', false);
let syncState = 'init', syncErr = '', syncing = false, again = false, lastMsg = '', loadedOnce = false;
const token = () => LS.raw('trip.token');

function mergeState(a, b) {
  const out = { version: 1 };
  out.config = (b.config?.updatedAt || 0) > (a.config?.updatedAt || 0) ? b.config : a.config;
  for (const k of COLS) { const m = new Map(); for (const x of [...(a[k] || []), ...(b[k] || [])]) { if (!x || !x.id) continue; const y = m.get(x.id); if (!y || (x.updatedAt || 0) > (y.updatedAt || 0)) m.set(x.id, x) } out[k] = [...m.values()] }
  return out;
}
const live = k => (S[k] || []).filter(x => !x.deleted);
const cfg = () => S.config;
function saveLocal() { LS.set('trip.state', S); LS.set('trip.dirty', dirty) }

const API = `https://api.github.com/repos/${GH.owner}/${GH.repo}/contents/${GH.path}`;
async function ghGet() {
  const h = { Accept: 'application/vnd.github+json' }; if (token()) h.Authorization = 'Bearer ' + token();
  const r = await fetch(API + '?ref=' + GH.branch + '&t=' + Date.now(), { headers: h, cache: 'no-store' });
  if (r.status === 404) return { sha: null, data: null };
  if (r.status === 401) { const e = new Error('令牌无效'); e.status = 401; throw e }
  if (!r.ok) { const e = new Error('GitHub ' + r.status); e.status = r.status; throw e }
  const j = await r.json();
  let text = j.content ? b64dec(j.content) : '';
  if (!text && j.download_url) text = await (await fetch(j.download_url + '?t=' + Date.now(), { cache: 'no-store' })).text();
  return { sha: j.sha, data: text ? JSON.parse(text) : null };
}
async function ghPut(data, sha, msg) {
  const r = await fetch(API, { method: 'PUT', headers: { Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, body: JSON.stringify({ message: msg, content: b64enc(JSON.stringify(data, null, 1) + '\n'), sha: sha || undefined, branch: GH.branch }) });
  if (!r.ok) { const e = new Error(r.status === 401 || r.status === 403 ? '令牌无权写入' : 'GitHub ' + r.status); e.status = r.status; throw e }
  return (await r.json()).content.sha;
}
/* ---------- encrypted key vault (data/vault.json): one passphrase unlocks all keys on any device ---------- */
const VAPI = `https://api.github.com/repos/${GH.owner}/${GH.repo}/contents/data/vault.json`;
const SECRET_KEYS = { github: 'trip.token', gemini: 'trip.geminiKey', claude: 'trip.claudeKey' };
const SECRET_ZH = { github: 'GitHub 令牌', gemini: 'Gemini 密钥', claude: 'Claude 密钥' };
let vaultMeta = null, vaultSha = null;
const u8b64 = u => { let s = ''; u.forEach(c => s += String.fromCharCode(c)); return btoa(s) };
const b64u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(pw, salt, iter) { const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) }
async function vaultSeal(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 600000, k = await deriveKey(pw, salt, iter);
  const payload = {}; for (const [n, lk] of Object.entries(SECRET_KEYS)) if (LS.raw(lk)) payload[n] = LS.raw(lk);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(payload))));
  return { v: 1, kdf: 'PBKDF2-SHA256', iter, salt: u8b64(salt), iv: u8b64(iv), ct: u8b64(ct), keys: Object.keys(payload), updated: new Date().toISOString() };
}
async function vaultOpen(v, pw) { const k = await deriveKey(pw, b64u8(v.salt), v.iter); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64u8(v.iv) }, k, b64u8(v.ct)); return JSON.parse(new TextDecoder().decode(pt)) }
async function vaultFetch() {
  try { const h = { Accept: 'application/vnd.github+json' }; if (token()) h.Authorization = 'Bearer ' + token();
    const r = await fetch(VAPI + '?ref=' + GH.branch + '&t=' + Date.now(), { headers: h, cache: 'no-store' });
    if (r.status === 404) { vaultMeta = null; vaultSha = null; return null } if (!r.ok) return vaultMeta;
    const j = await r.json(); vaultSha = j.sha; vaultMeta = JSON.parse(b64dec(j.content)); return vaultMeta } catch { return vaultMeta }
}
async function vaultUpload(pw) {
  const v = await vaultSeal(pw); await vaultFetch();
  const r = await fetch(VAPI, { method: 'PUT', headers: { Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, body: JSON.stringify({ message: '更新加密密钥库', content: b64enc(JSON.stringify(v, null, 1) + '\n'), sha: vaultSha || undefined, branch: GH.branch }) });
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'GitHub 令牌无权写入' : 'GitHub ' + r.status);
  vaultSha = (await r.json()).content.sha; vaultMeta = v; return v;
}
async function sync() {
  if (syncing) { again = true; return }
  syncing = true; renderSync();
  try {
    const { sha, data } = await ghGet();
    if (data) S = mergeState(S, data);
    loadedOnce = true;
    if (dirty) {
      if (!token()) syncState = 'notoken';
      else {
        try { await ghPut(S, sha, lastMsg || '更新数据'); dirty = false; lastMsg = ''; syncState = 'ok' }
        catch (e) { if (e.status === 409 || e.status === 422) again = true; else throw e }
      }
    } else syncState = 'ok';
    syncErr = ''; saveLocal(); render();
  } catch (e) { syncState = 'off'; syncErr = String(e.message || e) }
  finally { syncing = false; renderSync(); if (again) { again = false; setTimeout(sync, 800) } }
}
let syncT;
function commit(msg) { dirty = true; lastMsg = lastMsg ? lastMsg.split(' · ').concat(msg).slice(-4).join(' · ') : msg; saveLocal(); render(); clearTimeout(syncT); syncT = setTimeout(sync, 1200) }
function upsert(col, obj, msg) { obj.updatedAt = Date.now(); S[col] = (S[col] || []).filter(x => x.id !== obj.id).concat(obj); commit(msg) }
function removeItem(col, id, msg) { S[col] = (S[col] || []).filter(x => x.id !== id).concat({ id, deleted: true, updatedAt: Date.now() }); commit(msg) }
setInterval(() => { if (dirty && navigator.onLine !== false) sync() }, 30000);
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync() });

function renderSync() {
  const s = $('sync'), t = $('syncTxt');
  if (syncing && syncState === 'init') { s.className = 'wait'; t.textContent = '读取中…'; return }
  if (syncState === 'notoken' || (!token() && !syncing)) { s.className = 'wait'; t.textContent = vaultMeta ? '点此解锁' : dirty ? '只存在本机 · 去设置填令牌' : '只读'; return }
  if (syncState === 'off') { s.className = 'off'; t.textContent = dirty ? '离线 · 已存本机，稍后上传' : '离线'; return }
  if (dirty) { s.className = 'wait'; t.textContent = '上传中…'; return }
  if (syncing) { s.className = 'wait'; t.textContent = '同步中…'; return }
  s.className = ''; t.textContent = token() ? '已存到 GitHub' : '只读';
}

/* ---------- trip days ---------- */
function days() { const c = cfg(); const out = []; let d = c.start; while (d <= c.end && out.length < 90) { out.push(d); d = addDays(d, 1) } return out }
const dayNo = d => days().indexOf(d) + 1;
const pname = id => (cfg().people.find(p => p.id === id) || { name: '?' }).name;
const whoTxt = w => !w || !w.length || w.length >= cfg().people.length ? '全员' : w.map(pname).join('、');
const TYPES = {
  sight: { zh: '景点', ic: I('sight'), c: 'var(--t-sight)' }, food: { zh: '餐厅', ic: I('food'), c: 'var(--t-food)' }, cafe: { zh: '咖啡', ic: I('cafe'), c: 'var(--t-cafe)' },
  move: { zh: '交通', ic: I('train'), c: 'var(--t-move)' }, other: { zh: '其他', ic: I('pin'), c: 'var(--t-other)' }
};
const TK = { flight: { zh: '航班', ic: I('plane') }, train: { zh: '火车', ic: I('train') }, cog: { zh: '齿轮火车', ic: I('cog') }, cable: { zh: '缆车', ic: I('cable') }, bus: { zh: '大巴', ic: I('bus') }, ferry: { zh: '轮渡', ic: I('ship') }, other: { zh: '其他', ic: I('ticket') } };
const stayOn = d => live('stays').find(s => s.from <= d && d < s.to);
function dayItems(d) {
  const a = live('plans').filter(p => p.date === d).map(p => ({ k: 'plan', o: p, t: p.anytime ? '' : (p.start || '') }));
  const b = live('tickets').filter(t => t.date === d).map(t => ({ k: 'ticket', o: t, t: t.dep || '' }));
  return a.concat(b).sort((x, y) => (x.t ? 1 : 0) - (y.t ? 1 : 0) || x.t.localeCompare(y.t));
}
const tsOf = (d, hm) => { const x = parseD(d); if (hm) { const [h, m] = hm.split(':').map(Number); x.setHours(h, m || 0) } return x.getTime() };

/* ---------- money ---------- */
function rateOf(e) { const c = cfg(); return c.rateMode === 'current' ? (c.rates[e.cur] || 0) : (e.rate || c.rates[e.cur] || 0) }
function splitW(total, w) {
  const ids = Object.keys(w).filter(k => w[k] > 0); const out = {}; if (!ids.length) return out;
  const sw = ids.reduce((s, k) => s + w[k], 0), sign = total < 0 ? -1 : 1, T = Math.abs(total); let used = 0; const rem = [];
  for (const k of ids) { const ex = T * w[k] / sw, f = Math.floor(ex); out[k] = f; used += f; rem.push([ex - f, k]) }
  rem.sort((a, b) => b[0] - a[0]); for (let i = 0; i < T - used; i++) out[rem[i % rem.length][1]]++;
  if (sign < 0) for (const k in out) out[k] = -out[k]; return out;
}
function shares(e) {
  const all = cfg().people.map(p => p.id);
  if (e.mode === 'items' && e.items && e.items.length) {
    const base = {}; let sum = 0;
    for (const it of e.items) { const who = it.who && it.who.length ? it.who : all; const w = {}; who.forEach(id => w[id] = 1); const s = splitW(it.cents || 0, w); for (const k in s) base[k] = (base[k] || 0) + s[k]; sum += it.cents || 0 }
    if (sum === e.total) return base;
    const w = {}; for (const k in base) w[k] = Math.max(0, base[k]); if (!Object.values(w).some(v => v > 0)) all.forEach(id => w[id] = 1);
    return splitW(e.total, w);
  }
  const among = e.among && e.among.length ? e.among : all; const w = {}; among.forEach(id => w[id] = 1); return splitW(e.total, w);
}
function expenses() { return live('expenses').sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0)) }
function stats() {
  const st = {}; cfg().people.forEach(p => st[p.id] = { EUR: 0, CHF: 0, y: 0, paid: 0, rows: [] });
  for (const e of expenses()) { const r = rateOf(e), sh = shares(e); for (const k in sh) { if (!st[k]) continue; st[k][e.cur] += sh[k]; st[k].y += sh[k] / 100 * r; if (sh[k]) st[k].rows.push([e, sh[k]]) } if (st[e.payer]) st[e.payer].paid += e.total / 100 * r }
  return st;
}
function settlements(st) {
  const bal = cfg().people.map(p => [p.id, Math.round((st[p.id].paid - st[p.id].y) * 100)]);
  const cr = bal.filter(b => b[1] > 0).sort((a, b) => b[1] - a[1]), de = bal.filter(b => b[1] < 0).map(b => [b[0], -b[1]]).sort((a, b) => b[1] - a[1]);
  const out = []; let i = 0, j = 0; while (i < de.length && j < cr.length) { const m = Math.min(de[i][1], cr[j][1]); if (m > 0) out.push([de[i][0], cr[j][0], m]); de[i][1] -= m; cr[j][1] -= m; if (!de[i][1]) i++; if (!cr[j][1]) j++ }
  return out;
}

/* ---------- UI state ---------- */
const ui = { tab: (t => t === 'set' ? 'plan' : t)(LS.get('trip.tab', 'plan')), pm: 'day', day: null, open: new Set(), sheet: null };
function pickDefaultDay() { const ds = days(), t = today(); ui.day = ds.includes(t) ? t : (ui.day && ds.includes(ui.day) ? ui.day : ds[0]) }

/* ---------- render: plan ---------- */
function renderNextUp() {
  const now = Date.now(), c = cfg(), startTs = tsOf(c.start), endTs = tsOf(addDays(c.end, 1));
  const evs = [];
  for (const p of live('plans')) evs.push({ s: p.anytime ? tsOf(p.date) : tsOf(p.date, p.start), e: p.anytime ? tsOf(addDays(p.date, 1)) : (p.end ? tsOf(p.date, p.end) : tsOf(p.date, p.start) + 3600e3), title: p.title, sub: p.place?.address || '', date: p.date, time: p.anytime ? '全天' : p.start, ic: (TYPES[p.type] || TYPES.other).ic, place: p.place, who: p.who });
  for (const t of live('tickets')) evs.push({ s: tsOf(t.date, t.dep), e: (t.arr && t.dep ? Math.max(tsOf(addDays(t.date, t.arrOffset || 0), t.arr), tsOf(t.date, t.dep) + 1800e3) : tsOf(t.date, t.dep) + 3600e3), title: `${t.from || '?'} → ${t.to || '?'}`, sub: [TK[t.kind]?.zh, t.carrier, t.number].filter(Boolean).join(' · '), date: t.date, time: t.dep || '全天', ic: TK[t.kind]?.ic || '🎫', who: t.who });
  const nx = evs.filter(e => e.e > now).sort((a, b) => a.s - b.s)[0];
  let badge = '';
  if (now < startTs) { const n = Math.ceil((startTs - now) / 864e5); badge = `距出发还有 ${n} 天` } else if (now < endTs) badge = `旅行第 ${dayNo(today())} 天`; else badge = '旅行已结束';
  if (!nx) { $('nextUp').innerHTML = `<div class="nu"><div class="k"><span>${esc(c.trip)}</span><em>${esc(badge)}</em></div><div class="nm">${esc(md(c.start))} – ${esc(md(c.end))} · ${days().length - 1} 晚</div><div class="ad">还没有接下来的安排，点下面「＋ 活动」开始规划</div></div>`; return }
  const hm = nx.time.match(/^(\d+):(\d+)$/);
  $('nextUp').innerHTML = `<div class="nu"><div class="k"><span>${now < startTs ? '第一站' : '下一站'}</span><em>${esc(badge)}</em></div>
  <div class="tm num">${nx.ic} ${hm ? esc(nx.time) : '全天'}<small>第${dayNo(nx.date)}天 · ${esc(mdz(nx.date))}</small></div>
  <div class="nm">${esc(nx.title)}</div>${nx.sub ? `<div class="ad">${esc(nx.sub)}</div>` : ''}<div class="ad">${I('user','sm')}${esc(whoTxt(nx.who))}</div>
  ${nx.place && (nx.place.lat != null || nx.place.address) ? `<div class="btns"><a class="btn" href="${esc(gnav(nx.place))}" target="_blank" rel="noopener">谷歌地图导航</a><button class="btn" data-mapday="${esc(nx.date)}">在地图上看</button></div>` : ''}</div>`;
}
function renderStrip() {
  const ds = days();
  $('dayStrip').innerHTML = ds.map((d, i) => `<button class="dchip${dayItems(d).length ? ' dot' : ''}" data-day="${d}" aria-pressed="${d === ui.day}"><b>第${i + 1}天</b><span>${esc(md(d))} ${WK[parseD(d).getDay()]}</span></button>`).join('');
  const el = $('dayStrip').querySelector('[aria-pressed=true]'); if (el) { const st = $('dayStrip'); st.scrollLeft = el.offsetLeft - st.clientWidth / 2 + el.clientWidth / 2 }
}
function itemHTML(x) {
  if (x.k === 'ticket') { const t = x.o, k = TK[t.kind] || TK.other;
    return `<div class="it" style="--tc:var(--t-move)"><button class="h" data-edit-ticket="${esc(t.id)}"><span class="ic">${k.ic}</span><span class="l"><div class="t">${esc(t.from || '?')} → ${esc(t.to || '?')}</div><div class="m num">${esc(t.dep || '')}${t.arr ? ' – ' + esc(t.arr) + (t.arrOffset ? ' (+' + t.arrOffset + ')' : '') : ''} · ${esc([k.zh, t.carrier, t.number].filter(Boolean).join(' '))}${t.seat ? ' · 座位 ' + esc(t.seat) : ''}</div><div class="m">${I('user','sm')}${esc(whoTxt(t.who))} · ${t.booked ? '<span class="pos">已订</span>' : '<span style="color:var(--warn)">未订</span>'}${t.conf ? ' · 确认号 ' + esc(t.conf) : ''}</div></span></button>
    <div class="acts"><button class="btn" data-exp-ticket="${esc(t.id)}">＋记一笔</button>${t.number ? `<a class="btn" href="https://www.google.com/search?q=${encodeURIComponent(t.number + ' ' + t.date)}" target="_blank" rel="noopener">查看状态</a>` : ''}</div></div>` }
  const p = x.o, ty = TYPES[p.type] || TYPES.other, pl = p.place || {};
  return `<div class="it" style="--tc:${ty.c}"><button class="h" data-edit-plan="${esc(p.id)}"><span class="ic">${ty.ic}</span><span class="l"><div class="t">${esc(p.title || pl.name || '未命名')}</div><div class="m num">${p.anytime ? '任意时间' : esc(p.start || '') + (p.end ? ' – ' + esc(p.end) : '')}${pl.address ? ' · ' + esc(pl.address) : ''}</div><div class="m">${I('user','sm')}${esc(whoTxt(p.who))}</div>${p.note ? `<div class="nt">${esc(p.note)}</div>` : ''}</span></button>
  <div class="acts">${pl.lat != null || pl.address ? `<a class="btn" href="${esc(gmaps({ ...pl, name: pl.name || p.title }))}" target="_blank" rel="noopener">谷歌地图</a><a class="btn" href="${esc(gnav(pl))}" target="_blank" rel="noopener">导航</a>` : ''}${pl.lat != null ? `<button class="btn" data-mapfocus="${esc(p.id)}">在地图看</button>` : ''}<button class="btn" data-exp-plan="${esc(p.id)}">＋记一笔</button></div></div>`;
}
function hopHTML(a, b) { const key = `${a.lat.toFixed(4)},${a.lng.toFixed(4)};${b.lat.toFixed(4)},${b.lng.toFixed(4)}`; return `<div class="hop" data-hop="${key}">${esc(hopText(key, a, b))}</div>` }
const hopCache = LS.get('trip.hops', {});
function hopText(key, a, b) {
  const d = km(a, b);
  if (d < 1.3) return `步行约 ${Math.max(1, Math.round(d * 1.3 / 4.8 * 60))} 分钟 · ${(d * 1000).toFixed(0)} 米`;
  const h = hopCache[key]; if (h) return `开车约 ${fmtMin(h[0])} · ${h[1].toFixed(1)} 公里`;
  queueHop(key, a, b); return `约 ${d.toFixed(1)} 公里（直线）`;
}
const fmtMin = s => { const m = Math.round(s / 60); return m < 60 ? m + ' 分钟' : Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分' };
const hopQ = new Map(); let hopBusy = false;
function queueHop(key, a, b) { if (!hopQ.has(key)) hopQ.set(key, [a, b]); if (!hopBusy) runHops() }
async function runHops() {
  hopBusy = true;
  while (hopQ.size) { const [key, [a, b]] = hopQ.entries().next().value; hopQ.delete(key);
    try { const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`); const j = await r.json(); const rt = j.routes && j.routes[0]; if (rt) { hopCache[key] = [rt.duration, rt.distance / 1000]; LS.set('trip.hops', hopCache); document.querySelectorAll(`[data-hop="${key}"]`).forEach(el => el.textContent = hopText(key, a, b)) } } catch {}
    await new Promise(r => setTimeout(r, 400)) }
  hopBusy = false;
}
function locOf(x) { if (x.k === 'plan' && x.o.place && x.o.place.lat != null) return x.o.place; return null }
const HOUR = 56;
const toMin = hm => { if (!hm) return null; const [h, m] = hm.split(':').map(Number); return h * 60 + (m || 0) };
const hm = m => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
function calEvents(d) {
  const ev = [];
  for (const p of live('plans').filter(p => p.date === d && !p.anytime && p.start)) { const s = toMin(p.start); let e = toMin(p.end); if (e == null || e <= s) e = s + 60; ev.push({ k: 'plan', o: p, s, e }) }
  for (const t of live('tickets').filter(t => t.date === d && t.dep)) { const s = toMin(t.dep); let e = t.arrOffset ? 24 * 60 : toMin(t.arr); if (e == null || e <= s) e = s + 60; ev.push({ k: 'ticket', o: t, s, e }) }
  ev.sort((a, b) => a.s - b.s || b.e - a.e);
  // lanes for overlaps
  let cluster = [], clEnd = -1; const lanesEnd = [];
  const flush = () => { const n = Math.max(1, ...cluster.map(x => x.lane + 1)); cluster.forEach(x => x.n = n); cluster = []; lanesEnd.length = 0 };
  for (const x of ev) { if (x.s >= clEnd && cluster.length) flush(); let l = lanesEnd.findIndex(end => end <= x.s); if (l < 0) l = lanesEnd.length; lanesEnd[l] = x.e; x.lane = l; cluster.push(x); clEnd = Math.max(clEnd, x.e) }
  if (cluster.length) flush();
  return ev;
}
function evHTML(x, top, h) {
  const isP = x.k === 'plan', o = x.o, ty = isP ? (TYPES[o.type] || TYPES.other) : { ic: (TK[o.kind] || TK.other).ic, zh: (TK[o.kind] || TK.other).zh };
  const title = isP ? (o.title || o.place?.name || '未命名') : `${o.from || '?'} → ${o.to || '?'}`;
  const time = hm(x.s) + ' – ' + (x.e >= 1440 && !isP ? (o.arr || '') + ' +' + (o.arrOffset || 1) : hm(x.e));
  const sub = isP && o.who && o.who.length && o.who.length < cfg().people.length ? o.who.map(id => `<span class="pn" data-person="${esc(id)}">${esc(pname(id))}</span>`).join('') : esc(isP ? whoTxt(o.who) : [o.carrier, o.number].filter(Boolean).join(' ') || whoTxt(o.who));
  const w = 100 / x.n, compact = h < 46;
  return `<button class="ev ty-${isP ? o.type : 'move'}${compact ? ' compact' : ''}" ${isP ? 'data-edit-plan' : 'data-edit-ticket'}="${esc(o.id)}" style="top:${top}px;height:${h}px;left:calc(${x.lane * w}% + 2px);width:calc(${w}% - 4px)">
    <span class="et"><span class="ei">${ty.ic}</span>${esc(title)}</span>${compact ? '' : `<span class="em num">${esc(time)}</span>`}${h >= 70 ? `<span class="em">${I('user','sm')}${sub}</span>` : ''}</button>`;
}
function renderDay() {
  const d = ui.day, st = stayOn(d), prev = stayOn(addDays(d, -1));
  const any = live('plans').filter(p => p.date === d && (p.anytime || !p.start)), ev = calEvents(d), rp = dayPoints(d);
  let h = `<div class="dayh"><h3>第${dayNo(d)}天</h3><span class="mute">${esc(mdz(d))}</span></div>`;
  if (rp.length >= 2) h += `<a class="btn sm routebtn" href="${esc(groute(rp))}" target="_blank" rel="noopener">在谷歌地图打开今天的路线 · ${rp.length} 站</a>`;
  if (prev && prev !== st) h += `<button class="stay small" data-edit-stay="${esc(prev.id)}"><span class="ic">${I('bed')}</span><span class="l"><div class="k">早上退房出发</div><div class="n">${esc(prev.name)}</div></span></button>`;
  // anytime strip
  h += `<div class="anyday" data-anyadd="${d}"><div class="al"><b>任意时间</b><span>没有固定时间的安排</span></div>${any.map(p => { const ty = TYPES[p.type] || TYPES.other; return `<button class="anyit ty-${p.type}" data-edit-plan="${esc(p.id)}"><span class="ei">${ty.ic}</span>${esc(p.title || p.place?.name || '未命名')}</button>` }).join('')}</div>`;
  // grid
  const first = ev.length ? Math.floor(Math.min(...ev.map(x => x.s)) / 60) : 8;
  const sH = Math.max(0, Math.min(9, first - 1)), eH = 24, H = (eH - sH) * HOUR, y = m => (m - sH * 60) / 60 * HOUR;
  let g = '';
  for (let k = sH; k <= eH; k++) g += `<div class="hr" style="top:${(k - sH) * HOUR}px"><span>${pad(k % 24)}:00</span></div>`;
  let last = null, lastEnd = null;
  ev.forEach(x => { const top = y(x.s), ht = Math.max(28, y(Math.min(x.e, eH * 60)) - top); g += evHTML(x, top, ht);
    const l = x.k === 'plan' && x.o.place && x.o.place.lat != null ? x.o.place : null;
    if (l && last && lastEnd != null && top - lastEnd >= 24) { const key = `${last.lat.toFixed(4)},${last.lng.toFixed(4)};${l.lat.toFixed(4)},${l.lng.toFixed(4)}`; g += `<div class="hop2" style="top:${lastEnd + 3}px" data-hop="${key}">${esc(hopText(key, last, l))}</div>` }
    if (l) { last = l; lastEnd = top + ht } });
  if (d === today()) { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); if (m >= sH * 60) g += `<div class="nowline" style="top:${y(m)}px"></div>` }
  h += `<div class="cal" data-cal="${d}" data-sh="${sH}" style="height:${H}px">${g}</div><div class="calhint">点空白的时间可以添加安排</div>`;
  h += st ? `<button class="stay" data-edit-stay="${esc(st.id)}"><span class="ic">${I('bed')}</span><span class="l"><div class="k">今晚住 · ${esc(md(st.from))} 入住 · ${esc(md(st.to))} 退房</div><div class="n">${esc(st.name)}</div><div class="k">${esc(st.address || '')}</div></span><span class="badge ${st.booked ? 'ok' : 'no'}">${st.booked ? '已订' : '未订'}</span></button>`
    : `<button class="stay add" data-new-stay="${esc(d)}"><span class="ic">${I('bed')}</span><span class="l">还没设置今晚住哪 · 点这里添加</span></button>`;
  $('planBody').innerHTML = h;
}
$('planBody').addEventListener('click', e => {
  if (e.target.closest('button,a')) return;
  const cal = e.target.closest('[data-cal]');
  if (cal) { const r = cal.getBoundingClientRect(), m = +cal.dataset.sh * 60 + Math.floor((e.clientY - r.top) / HOUR * 2) * 30; openPlan(null, { date: cal.dataset.cal, start: hm(m), end: hm(Math.min(m + 60, 1439)), anytime: false }); return }
  const an = e.target.closest('[data-anyadd]'); if (an) openPlan(null, { date: an.dataset.anyadd, anytime: true });
});
function renderTickets() {
  const ts = live('tickets').sort((a, b) => (a.date + (a.dep || '')).localeCompare(b.date + (b.dep || '')));
  if (!ts.length) { $('planBody').innerHTML = `<div class="empty"><b>还没有交通票</b>把机票、火车票加进来，航班号、座位、确认号都放在一起，也会出现在每天的日程里</div>`; return }
  $('planBody').innerHTML = ts.map(t => { const k = TK[t.kind] || TK.other; return `<button class="tk" data-edit-ticket="${esc(t.id)}"><div class="m mute">${k.ic} ${esc(k.zh)} · 第${dayNo(t.date) || '?'}天 · ${esc(mdz(t.date))}</div>
  <div class="rt num"><span>${esc(t.from || '?')}${t.fromTerm ? ' <i>' + esc(t.fromTerm) + '</i>' : ''}<br><i>${esc(t.dep || '--:--')}</i></span><i>→</i><span style="text-align:end">${esc(t.to || '?')}${t.toTerm ? ' <i>' + esc(t.toTerm) + '</i>' : ''}<br><i>${esc(t.arr || '--:--')}${t.arrOffset ? ' (+' + t.arrOffset + ')' : ''}</i></span></div>
  <div class="g"><div><span>班次</span>${esc([t.carrier, t.number].filter(Boolean).join(' ') || '—')}</div><div><span>座位</span>${esc(t.seat || '—')}</div><div><span>确认号</span>${esc(t.conf || '—')}</div></div>
  <div class="m" style="margin-top:6px">${I('user','sm')}${esc(whoTxt(t.who))} · ${t.booked ? '<span class="pos">已订</span>' : '<span style="color:var(--warn)">未订</span>'}</div></button>` }).join('');
}
function renderAll() {
  $('planBody').innerHTML = `<div style="margin-top:12px">` + days().map((d, i) => { const it = dayItems(d), st = stayOn(d);
    const s = it.map(x => x.k === 'plan' ? (x.o.title || x.o.place?.name) : `${x.o.from}→${x.o.to}`).join(' · ');
    return `<button class="drow" data-goday="${d}"><span class="n">${i + 1}</span><span class="l"><b>${esc(mdz(d))}</b><div class="s">${esc(s || '还没有安排')}</div><div class="s">${I('bed','sm')}${esc(st ? st.name : '未定')}</div></span></button>` }).join('') + `</div>
  <h2>导出行程</h2><div class="card">可以把整个行程发给爸妈，或导入手机日历。<div class="btns"><button class="btn" id="copyItin">复制行程文字</button><button class="btn" id="dlIcs">下载日历文件 (.ics)</button></div></div>`;
}
function renderPlan() { if (!ui.day || !days().includes(ui.day)) pickDefaultDay(); renderNextUp(); document.querySelectorAll('#planMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.pm === ui.pm)); $('dayStrip').classList.toggle('hide', ui.pm !== 'day'); if (ui.pm === 'day') { renderStrip(); renderDay() } else if (ui.pm === 'tickets') renderTickets(); else renderAll() }

/* ---------- render: ledger + summary ---------- */
function renderLedger() {
  const ex = expenses(); let y = 0, eur = 0, chf = 0; for (const e of ex) { y += e.total / 100 * rateOf(e); if (e.cur === 'EUR') eur += e.total; else chf += e.total }
  // 大字：总额折成欧元（瑞郎按账目汇率换算）；小字：人民币总额
  const chfY = ex.reduce((t, e) => e.cur === 'CHF' ? t + e.total / 100 * rateOf(e) : t, 0), totE = eur + Math.round(chfY / (cfg().rates.EUR || 1) * 100);
  $('bigCny').textContent = fmt(totE, 'EUR'); $('subs').innerHTML = `<span>${esc(fmtY(y))}</span>${chf ? `<span>含 ${esc(fmt(chf, 'CHF'))}</span>` : ''}<span>${ex.length} 笔</span>`;
  if (!ex.length) { $('list').innerHTML = '<div class="empty"><b>还没有账目</b>点下面「扫小票」或「记一笔」开始记账</div>'; return }
  const ds = {}; ex.forEach(e => (ds[e.date || ''] ??= []).push(e)); let h = '';
  for (const [d, arr] of Object.entries(ds)) { const dy = arr.reduce((s, e) => s + e.total / 100 * rateOf(e), 0);
    h += `<div class="day"><span>${esc(d)}${dayNo(d) ? ' · 第' + dayNo(d) + '天' : ''}</span><span class="num">${esc(fmtY(dy))}</span></div>`;
    arr.forEach((e, i) => { const sh = shares(e), who = Object.keys(sh).filter(k => sh[k]).map(pname); const mode = e.mode === 'items' ? `逐项 ${e.items.length} 项` : (who.length === cfg().people.length ? '全员平分' : who.join('、') + ' 平分');
      h += `<button class="row${i === arr.length - 1 ? ' last' : ''}" data-edit-exp="${esc(e.id)}"><div class="l"><div class="t">${esc(e.title || '未命名')}</div><div class="m">${esc(pname(e.payer))} 付 · ${esc(mode)}</div></div><div class="r num"><b>${esc(fmt(e.total, e.cur))}</b><span>${esc(fmtY(e.total / 100 * rateOf(e)))}</span></div></button>` }) }
  $('list').innerHTML = h;
}
function renderSum() {
  const st = stats(), er = cfg().rates.EUR || 1; let h = '';
  for (const p of cfg().people) { const s = st[p.id], b = s.paid - s.y;
    h += `<div class="card pc" data-person="${esc(p.id)}"><div class="p-head"><h3><i class="av"></i>${esc(p.name)}</h3><div class="p-cny num">${esc(fmtY(s.y))}</div></div><div class="p-grid num"><div><span>欧元部分</span>${esc(fmt(s.EUR, 'EUR'))}</div><div><span>瑞郎部分</span>${esc(fmt(s.CHF, 'CHF'))}</div><div><span>已垫付</span>${esc(fmtY(s.paid))}</div></div>
    <div class="bal num ${b > .005 ? 'pos' : b < -.005 ? 'neg' : ''}">${b > .005 ? '应收回 ' + esc(fmtY(b)) : b < -.005 ? '应付出 ' + esc(fmtY(-b)) : '已两清'}</div>
    ${s.rows.length ? `<details data-p="${esc(p.id)}"${ui.open.has(p.id) ? ' open' : ''}><summary>查看 ${s.rows.length} 笔明细</summary>${s.rows.map(([e, c]) => `<div class="mini num"><span>${esc(e.date)} ${esc(e.title || '未命名')}</span><span>${esc(fmt(c, e.cur))} · ${esc(fmtY(c / 100 * rateOf(e)))}</span></div>`).join('')}</details>` : ''}</div>` }
  const se = settlements(st);
  h += `<h2>怎么结清</h2><div class="card">${se.length ? se.map(([a, b, c]) => `<div class="settle num">${esc(pname(a))} → ${esc(pname(b))}　<b>${esc(fmt(c, 'CNY'))}</b> <span class="mute">≈ ${esc(fmt(Math.round(c / er), 'EUR'))}</span></div>`).join('') : '<div class="mute">目前没有需要结清的钱</div>'}
  <div class="note">按每笔账的汇率折成人民币；欧元为按当前汇率 ${esc(er)} 的约数。</div><div class="btns"><button class="btn" id="copySum">复制汇总文字（发微信）</button></div></div>`;
  $('sum').innerHTML = h;
}

/* ---------- render: settings ---------- */
function vaultHTML() {
  const have = Object.entries(SECRET_KEYS).filter(([, lk]) => LS.raw(lk)).map(([n]) => SECRET_ZH[n]);
  const info = vaultMeta ? `仓库里已有加密密钥（${(vaultMeta.keys || []).map(k => SECRET_ZH[k] || k).join('、')}），${esc(String(vaultMeta.updated || '').slice(0, 10))} 更新。` : '仓库里还没有加密密钥。';
  const unlock = vaultMeta ? `<label class="f"><span>在新手机上：输入通行密码，恢复所有密钥</span><input class="in" id="vPw" type="password" autocomplete="current-password" placeholder="通行密码"></label><div class="btns" style="margin-top:0"><button class="btn sm pri" id="vOpen">恢复密钥</button></div>` : '';
  const seal = token() ? `<label class="f"><span>${vaultMeta ? '更新' : '设置'}通行密码，把这台手机上的密钥（${have.join('、') || '无'}）加密存进仓库</span><input class="in" id="vNew" type="password" autocomplete="new-password" placeholder="至少 10 个字符，别用生日"><input class="in" id="vNew2" type="password" autocomplete="new-password" placeholder="再输一次" style="margin-top:8px"></label><div class="btns" style="margin-top:0"><button class="btn sm" id="vSeal">加密并保存到仓库</button></div>`
    : `<div class="note">要先在下面填好 GitHub 令牌，才能把密钥加密存进仓库。</div>`;
  return `<div class="note" style="margin-top:0">密钥用你的通行密码加密（AES-256）后存在仓库的 data/vault.json 里。仓库是公开的，但没有密码只能看到乱码。换手机时输入一次通行密码，GitHub 令牌和 Gemini 密钥都会自动恢复。忘了密码也没关系，重新生成密钥再设一次就行。</div>
  <div class="note"><b>${info}</b></div>${unlock}${seal}<div class="note" id="vMsg"></div>`;
}
function diag() {
  const el = $('diag'); if (!el) return; const p = document.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)'; document.body.appendChild(p); const cs = getComputedStyle(p);
  const vv = window.visualViewport; el.textContent = `屏幕诊断：窗口 ${innerWidth}×${innerHeight}｜屏幕 ${screen.width}×${screen.height}｜可视 ${vv ? Math.round(vv.height) : '-'}｜页面高 ${document.scrollingElement.scrollHeight}｜安全区 上${cs.paddingTop} 下${cs.paddingBottom}｜${(navigator.standalone || matchMedia('(display-mode: standalone)').matches) ? '主屏幕模式' : '浏览器模式'}｜底栏底边 ${Math.round($('tabs').getBoundingClientRect().bottom)}`; p.remove();
}
function renderSet() {
  const c = cfg(), site = `https://${GH.owner.toLowerCase()}.github.io/${GH.repo}/`;
  $('setv').innerHTML = `<div class="sethead"><button class="btn sm" id="setBack">‹ 返回</button><b>设置</b></div><div class="card"><label class="f"><span>旅行名称</span><input class="in" id="sTrip" value="${esc(c.trip)}"></label>
  <div class="two"><label class="f"><span>出发日期</span><input class="in" type="date" id="sStart" value="${esc(c.start)}"></label><label class="f"><span>最后一天</span><input class="in" type="date" id="sEnd" value="${esc(c.end)}"></label></div>
  <span class="lbl">同行的人</span>${c.people.map(p => `<div style="display:flex;gap:8px;align-items:center;margin:8px 0"><input class="in" data-pid="${esc(p.id)}" value="${esc(p.name)}" aria-label="名字">${c.people.length > 2 ? `<button class="x" data-rmp="${esc(p.id)}" aria-label="移除 ${esc(p.name)}">×</button>` : ''}</div>`).join('')}
  <button class="btn sm" id="addP">＋ 添加一人</button></div>
  <div class="card"><div class="two"><label class="f"><span>1 欧元 = 人民币</span><input class="in num" id="sEur" inputmode="decimal" value="${esc(c.rates.EUR)}"></label><label class="f"><span>1 瑞郎 = 人民币</span><input class="in num" id="sChf" inputmode="decimal" value="${esc(c.rates.CHF)}"></label></div>
  <div class="note" id="rateMsg">${c.ratesAt ? '汇率日期：' + esc(c.ratesAt) + '（欧洲央行）' : '默认为大致汇率，出发前请点「联网更新」'}</div>
  <div class="btns"><button class="btn sm" id="fetchRate">联网更新汇率</button></div>
  <label class="f"><span>人民币怎么折算</span><div class="seg" id="sMode"><button data-m="each" aria-pressed="${c.rateMode !== 'current'}">每笔用记账时的汇率</button><button data-m="current" aria-pressed="${c.rateMode === 'current'}">全部用上面的汇率</button></div></label></div>
  <div class="btns"><button class="btn pri" id="saveSet">保存设置</button></div>
  <h2>换手机也能用</h2><div class="card" id="vaultCard">${vaultHTML()}</div>
  <h2>数据保存在 GitHub</h2><div class="card">所有行程和账目都存在仓库 <a href="https://github.com/${GH.owner}/${GH.repo}/blob/main/${GH.path}" target="_blank" rel="noopener">${GH.repo}/${GH.path}</a> 里，每次保存是一次提交，<a href="https://github.com/${GH.owner}/${GH.repo}/commits/main/${GH.path}" target="_blank" rel="noopener">历史记录</a>都能找回。没网时先存在本机，联网后自动上传。
  <label class="f"><span>GitHub 访问令牌 · ${vaultMeta && (vaultMeta.keys || []).includes('github') ? '已加密同步到仓库，其他设备输入通行密码即可使用' : '目前只在这台设备上，可在上面「换手机也能用」里同步'}</span><input class="in" id="sTok" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${token() ? '已填写 · 留空则不改' : 'github_pat_…'}"></label>
  <div class="note">在 GitHub → Settings → Developer settings → Fine-grained tokens 新建：Repository access 只选 ${GH.repo}，Permissions 里 Contents 选 Read and write。</div>
  <div class="btns"><button class="btn sm" id="saveTok">保存并测试</button>${token() ? '<button class="btn sm dang" id="clrTok">从本机移除</button>' : ''}</div><div class="note" id="tokMsg"></div>
  <div class="note">爸妈只看不改：把 <a href="${site}" target="_blank" rel="noopener">${site}</a> 发给他们即可（不填令牌就是只读）。注意仓库是公开的，任何拿到链接的人都能看到内容。</div></div>
  <h2>拍照识别小票</h2><div class="card">拍照后自动认出每一项并翻译成中文。推荐用 <b>Gemini</b>（Google 的 AI，有免费额度）：
  <ol class="steps"><li>打开 <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>，用 Google 账号登录</li><li>点「Create API key」，复制生成的密钥</li><li>粘贴到下面，点「保存并测试」</li></ol>
  <label class="f"><span>Gemini API 密钥 · ${vaultMeta && (vaultMeta.keys || []).includes('gemini') ? '已加密同步到仓库，其他设备输入通行密码即可使用' : '目前只在这台设备上，可在上面「换手机也能用」里同步'}</span><input class="in" id="sGem" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${LS.raw('trip.geminiKey') ? '已填写 · 留空则不改' : '粘贴密钥'}"></label>
  <div class="btns"><button class="btn sm" id="saveGem">保存并测试</button>${LS.raw('trip.geminiKey') ? '<button class="btn sm dang" id="clrGem">从本机移除</button>' : ''}</div><div class="note" id="gemMsg"></div>
  <div class="note">免费额度下，Google 可能用这些请求改进产品，小票内容会发给 Google。不想用 Gemini 也可以填 Claude API 密钥（按用量付费，Claude Pro 订阅不包含）；两个都填时用 Gemini。</div>
  <details><summary>改用 Claude API 密钥</summary><label class="f"><span>Claude API 密钥</span><input class="in" id="sKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${LS.raw('trip.claudeKey') ? '已填写 · 留空则不改' : 'sk-ant-…'}"></label>
  <div class="btns"><button class="btn sm" id="saveKey">保存</button>${LS.raw('trip.claudeKey') ? '<button class="btn sm dang" id="clrKey">从本机移除</button>' : ''}</div></details></div>
  <h2>备份</h2><div class="card"><div class="btns" style="margin-top:0"><button class="btn sm" id="dlJson">下载备份 (JSON)</button><button class="btn sm" id="dlCsv">下载账目表格 (CSV)</button><button class="btn sm" id="imp">从备份恢复</button></div><div class="note" id="bkMsg"></div></div><div class="note diag" id="diag"></div>`;
  setTimeout(diag, 0);
}
function readSet(c) {
  c.trip = $('sTrip').value.trim() || c.trip;
  const s = $('sStart').value, e = $('sEnd').value; if (s && e && s <= e) { c.start = s; c.end = e }
  document.querySelectorAll('[data-pid]').forEach(i => { const p = c.people.find(x => x.id === i.dataset.pid); if (p) p.name = i.value.trim() || p.name });
  const eur = parseFloat($('sEur').value.replace(',', '.')), chf = parseFloat($('sChf').value.replace(',', '.')); if (eur > 0) c.rates.EUR = eur; if (chf > 0) c.rates.CHF = chf;
  if ($('rateMsg').dataset.at) c.ratesAt = $('rateMsg').dataset.at;
  c.rateMode = $('sMode').querySelector('[aria-pressed=true]')?.dataset.m || 'each';
}
function saveCfg(c, msg) { c.updatedAt = Date.now(); S.config = c; commit(msg) }

/* ---------- top-level render ---------- */
const FABS = () => ({
  plan: `<button class="btn pri" data-fab="plan">${I('plus')}活动</button><button class="btn" data-fab="stay">${I('bed')}住宿</button><button class="btn" data-fab="ticket">${I('ticket')}交通票</button>`,
  ledger: `<button class="btn" data-fab="scan">${I('receipt')}扫小票</button><button class="btn pri" data-fab="exp">${I('plus')}记一笔</button>`
});
function render() {
  $('tripName').textContent = cfg().trip; renderSync();
  for (const t of ['plan', 'map', 'ledger', 'sum', 'set']) $('v-' + t).classList.toggle('hide', t !== ui.tab);
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === ui.tab));
  $('gear').setAttribute('aria-pressed', ui.tab === 'set');
  $('fab').innerHTML = FABS()[ui.tab] || '';
  if (ui.tab === 'plan') renderPlan();
  if (ui.tab === 'ledger') renderLedger();
  if (ui.tab === 'sum') renderSum();
  if (ui.tab === 'set' && !document.activeElement?.closest?.('#setv')) renderSet();
  document.body.classList.toggle('maptab', ui.tab === 'map');
  if (ui.tab === 'map') { initMap(); if (['day', 'all', 'saved'].includes(mapCat)) drawMap(false) }
}
function setTab(t) { ui.tab = t; LS.set('trip.tab', t); if (t === 'set') renderSet(); render(); scrollTo(0, 0); if (t === 'map' && map) { setTimeout(() => { map.resize(); drawMap(true) }, 50) } }

/* ---------- events: tabs + plan ---------- */
let prevTab = 'plan';
$('sync').onclick = () => { if (!token()) { if (ui.tab !== 'set') { prevTab = ui.tab; setTab('set') } setTimeout(() => ($('vPw') || $('sTok'))?.scrollIntoView({ block: 'center' }), 50) } };
$('gear').onclick = () => { if (ui.tab !== 'set') { prevTab = ui.tab; setTab('set') } else setTab(prevTab) };
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab) });
$('planMode').addEventListener('click', e => { const b = e.target.closest('[data-pm]'); if (b) { ui.pm = b.dataset.pm; renderPlan() } });
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
  if (d.day) { ui.day = d.day; renderPlan() }
  else if (d.goday) { ui.day = d.goday; ui.pm = 'day'; renderPlan(); scrollTo(0, 0) }
  else if (d.editPlan) openPlan(live('plans').find(x => x.id === d.editPlan))
  else if (d.editStay) openStay(live('stays').find(x => x.id === d.editStay))
  else if (d.newStay) openStay(null, { from: d.newStay })
  else if (d.editTicket) openTicket(live('tickets').find(x => x.id === d.editTicket))
  else if (d.editExp) { const x = expenses().find(y => y.id === d.editExp); if (x) openExpense(JSON.parse(JSON.stringify(x)), false) }
  else if (d.expPlan) { const p = live('plans').find(x => x.id === d.expPlan); if (p) openExpense(Object.assign(newExpense(), { title: p.title || p.place?.name || '', date: p.date, among: p.who && p.who.length ? p.who.slice() : cfg().people.map(x => x.id), planId: p.id }), true) }
  else if (d.expTicket) { const t = live('tickets').find(x => x.id === d.expTicket); if (t) openExpense(Object.assign(newExpense(), { title: `${TK[t.kind]?.zh || ''} ${t.from}→${t.to}`.trim(), date: t.date, among: t.who && t.who.length ? t.who.slice() : cfg().people.map(x => x.id) }), true) }
  else if (d.mapday) { ui.day = d.mapday; mapCat = 'day'; setTab('map') }
  else if (d.mapfocus) { $('sheet').classList.add('hide');  const p = live('plans').find(x => x.id === d.mapfocus); if (p) { ui.day = p.date; mapCat = 'day'; focusId = p.id; setTab('map') } }
  else if (d.fab === 'plan') openPlan(null, { date: ui.day })
  else if (d.fab === 'stay') openStay(null, { from: ui.day })
  else if (d.fab === 'ticket') openTicket(null, { date: ui.day })
  else if (d.fab === 'exp') openExpense(newExpense(), true)
  else if (d.fab === 'scan') { const x = newExpense(); x._scanOpen = true; openExpense(x, true) }
  else if (b.id === 'copyItin') copyText(itinText(), '行程已复制，可以粘贴到微信')
  else if (b.id === 'dlIcs') download(icsText(), (cfg().trip || 'trip').replace(/[^\w\u4e00-\u9fa5-]+/g, '_') + '.ics', 'text/calendar')
  else if (b.id === 'copySum') copyText(sumText(), '已复制，可以粘贴到微信')
});
$('sum').addEventListener('toggle', e => { const d = e.target; if (d.dataset?.p) d.open ? ui.open.add(d.dataset.p) : ui.open.delete(d.dataset.p) }, true);
async function copyText(t, ok) { try { await navigator.clipboard.writeText(t); toast(ok) } catch { toast('复制失败') } }
function download(data, name, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000) }
function itinText() {
  let t = cfg().trip + '\n' + md(cfg().start) + ' – ' + md(cfg().end) + '\n';
  days().forEach((d, i) => { const it = dayItems(d), st = stayOn(d); t += `\n【第${i + 1}天 ${mdz(d)}】\n`;
    it.forEach(x => { if (x.k === 'plan') { const p = x.o; t += `${p.anytime ? '任意时间' : (p.start || '') + (p.end ? '-' + p.end : '')} ${p.title || p.place?.name || ''}${p.place?.address ? '（' + p.place.address + '）' : ''}${p.note ? ' · ' + p.note : ''}\n` } else { const k = x.o; t += `${k.dep || ''} ${TK[k.kind]?.zh || ''} ${k.from}→${k.to} ${[k.carrier, k.number].filter(Boolean).join(' ')}${k.seat ? ' 座位' + k.seat : ''}\n` } });
    if (!it.length) t += '（自由活动）\n'; if (st) t += `住：${st.name}${st.address ? '（' + st.address + '）' : ''}\n` });
  return t;
}
function icsText() {
  const e = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, m => '\\' + m);
  const dt = (d, hm) => d.replace(/-/g, '') + (hm ? 'T' + hm.replace(':', '') + '00' : '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//trip-ledger//CN', 'CALSCALE:GREGORIAN'];
  const ev = (id, s, en, title, loc, desc, allDay) => { L.push('BEGIN:VEVENT', 'UID:' + id + '@trip', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', allDay ? 'DTSTART;VALUE=DATE:' + s : 'DTSTART:' + s, allDay ? 'DTEND;VALUE=DATE:' + en : 'DTEND:' + en, 'SUMMARY:' + e(title)); if (loc) L.push('LOCATION:' + e(loc)); if (desc) L.push('DESCRIPTION:' + e(desc)); L.push('END:VEVENT') };
  for (const p of live('plans')) { const loc = [p.place?.name, p.place?.address].filter(Boolean).join(', '); if (p.anytime || !p.start) ev(p.id, dt(p.date), dt(addDays(p.date, 1)), p.title, loc, p.note, true); else { const endHm = p.end || (pad((+p.start.split(':')[0] + 1) % 24) + ':' + p.start.split(':')[1]); ev(p.id, dt(p.date, p.start), dt(p.date, endHm), p.title, loc, p.note) } }
  for (const t of live('tickets')) { if (!t.dep) { ev(t.id, dt(t.date), dt(addDays(t.date, 1)), `${t.from}→${t.to}`, '', '', true); continue } ev(t.id, dt(t.date, t.dep), dt(addDays(t.date, t.arrOffset || 0), t.arr || t.dep), `${TK[t.kind]?.zh || ''} ${t.from}→${t.to} ${[t.carrier, t.number].filter(Boolean).join(' ')}`, t.fromTerm || '', [t.seat && '座位 ' + t.seat, t.conf && '确认号 ' + t.conf].filter(Boolean).join('\n')) }
  for (const s of live('stays')) ev(s.id, dt(s.from), dt(s.to), '住 ' + s.name, s.address, s.conf ? '确认号 ' + s.conf : '', true);
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
function sumText() {
  const st = stats(); let t = cfg().trip + ' 账目汇总（' + today() + '）\n';
  for (const p of cfg().people) { const s = st[p.id]; t += `\n${p.name}：共 ${fmtY(s.y)}（${fmt(s.EUR, 'EUR')} + ${fmt(s.CHF, 'CHF')}），已垫付 ${fmtY(s.paid)}` }
  const se = settlements(st); t += '\n\n结清：' + (se.length ? se.map(([a, b, c]) => `\n${pname(a)} 给 ${pname(b)} ${fmt(c, 'CNY')}`).join('') : '无'); return t;
}

/* ---------- sheet framework ---------- */
let sheetSave = null, sheetDel = null, delArm = 0;
function openSheet(title, html, onSave, onDel) {
  $('sTitle').textContent = title; $('sBody').innerHTML = html; sheetSave = onSave; sheetDel = onDel;
  $('sDel').classList.toggle('hide', !onDel); $('sDel').textContent = '删除'; $('sheet').classList.remove('hide'); $('sheet').scrollTop = 0; 
}
function closeSheet() { $('sheet').classList.add('hide');  ui.sheet = null; LS.set('trip.draft', null); render() }
$('sCancel').onclick = closeSheet;
$('sSave').onclick = () => { if (sheetSave && sheetSave() !== false) closeSheet() };
$('sDel').onclick = () => { if (Date.now() - delArm > 3000) { delArm = Date.now(); $('sDel').textContent = '再点一次删除'; setTimeout(() => $('sDel').textContent = '删除', 3000); return } delArm = 0; sheetDel && sheetDel(); closeSheet() };
const val = id => ($(id)?.value || '').trim();
function whoChips(sel, attr = 'data-who') { const P = cfg().people, allOn = !sel.length || P.every(p => sel.includes(p.id)); return `<div class="chips"><button class="chip all" ${attr}="__all" aria-pressed="${allOn}">全员</button>${P.map(p => `<button class="chip" ${attr}="${esc(p.id)}" aria-pressed="${!allOn && sel.includes(p.id)}">${esc(p.name)}</button>`).join('')}</div>` }
function toggleWho(sel, id) { const P = cfg().people.map(p => p.id); if (id === '__all') return []; const cur = sel.length ? sel : []; const n = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]; return n.length >= P.length ? [] : n }
function daySelect(id, v) { return `<select class="in" id="${id}">${days().map((d, i) => `<option value="${d}"${d === v ? ' selected' : ''}>第${i + 1}天 · ${esc(mdz(d))}</option>`).join('')}</select>` }

/* place search (OpenStreetMap Nominatim) */
async function geoSearch(q, near) {
  const u = new URL('https://nominatim.openstreetmap.org/search'); u.searchParams.set('format', 'jsonv2'); u.searchParams.set('q', q); u.searchParams.set('limit', '7'); u.searchParams.set('namedetails', '1'); u.searchParams.set('addressdetails', '0'); u.searchParams.set('accept-language', 'zh-CN,en');
  if (near) { u.searchParams.set('viewbox', [near.w, near.n, near.e, near.s].join(',')) }
  const r = await fetch(u); if (!r.ok) throw 0; const j = await r.json();
  return j.map(x => { const nd = x.namedetails || {}; const orig = nd.name || x.name || x.display_name.split(',')[0]; const zh = nd['name:zh'] || nd['name:zh-Hans'] || ''; return { name: orig, zh: zh && zh !== orig ? zh : '', address: x.display_name.split(',').slice(1).join(',').trim(), lat: +x.lat, lng: +x.lon, cat: x.category + '/' + x.type } });
}
function placeBlock(F) {
  return `<label class="f"><span>地点（搜索或直接输入名称）</span><div style="display:flex;gap:6px"><input class="in" id="fQ" placeholder="例如：Römerberg、新天鹅堡、酒店名" enterkeyhint="search" autocomplete="off"><button class="btn" id="fQgo" type="button">搜索</button></div></label><div id="fRes"></div>
  <div id="fPicked">${pickedHTML(F)}</div>`;
}
const pickedHTML = F => F.place && (F.place.lat != null || F.place.address) ? `<div class="picked"><span>${I('pin')}</span><span class="l"><b>${esc(F.place.name || '')}</b><br><span class="mute">${esc(F.place.address || '')}</span></span><button class="x" type="button" id="fUnpick" aria-label="移除地点">×</button></div>` : '';
let placeNear = null;
function wirePlace(F, onPick) {
  const go = async () => { const q = val('fQ'); if (!q) return; $('fRes').innerHTML = '<div class="note">搜索中…</div>';
    try { const rs = await geoSearch(q, placeNear); F._res = rs; $('fRes').innerHTML = rs.length ? rs.map((r, i) => `<button class="res" type="button" data-pick="${i}"><b>${esc(r.name)}</b>${r.zh ? ' ' + esc(r.zh) : ''}<small>${esc(r.address)}</small></button>`).join('') : '<div class="note">没找到，可以换个写法（用当地语言或英文更准），或者直接在下面填名称</div>' } catch { $('fRes').innerHTML = '<div class="note">搜索失败，请检查网络</div>' } };
  $('fQgo').onclick = go; $('fQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go() } });
  $('fRes').onclick = e => { const b = e.target.closest('[data-pick]'); if (!b) return; const r = F._res[+b.dataset.pick]; F.place = { name: r.name, address: r.address, lat: r.lat, lng: r.lng }; $('fRes').innerHTML = ''; $('fPicked').innerHTML = pickedHTML(F); onPick && onPick(r) };
  $('fPicked').onclick = e => { if (e.target.closest('#fUnpick')) { F.place = null; $('fPicked').innerHTML = '' } };
}

/* ---------- plan form ---------- */
function openPlan(p, pre = {}) {
  const isNew = !p; const F = p ? JSON.parse(JSON.stringify(p)) : Object.assign({ id: uid(), date: ui.day || cfg().start, type: 'sight', title: '', start: '10:00', end: '11:00', anytime: true, who: [], note: '', place: null }, pre);
  const html = `${placeBlock(F)}<label class="f"><span>名称</span><input class="in" id="fTitle" value="${esc(F.title)}" placeholder="例如：参观大教堂、午餐"></label>
  <span class="lbl">类型</span><div class="chips" id="fType">${Object.entries(TYPES).map(([k, t]) => `<button class="chip" type="button" data-ty="${k}" aria-pressed="${F.type === k}">${t.ic} ${t.zh}</button>`).join('')}<button class="chip" type="button" data-ty="stay">${I('bed')} 住宿</button></div>
  <label class="f"><span>哪一天</span>${daySelect('fDay', F.date)}</label>
  <span class="lbl">时间</span><div class="two"><input class="in num" type="time" id="fStart" value="${esc(F.start || '10:00')}"><input class="in num" type="time" id="fEnd" value="${esc(F.end || '')}"></div>
  <div class="chips" style="margin-top:8px" id="fDur"><button class="chip" type="button" data-dur="30">30分钟</button><button class="chip" type="button" data-dur="60">1小时</button><button class="chip" type="button" data-dur="120">2小时</button><button class="chip" type="button" data-dur="180">3小时</button><button class="chip" type="button" id="fAny" aria-pressed="${!!F.anytime}">任意时间</button></div>
  <label class="f"><span>谁去</span><div id="fWho">${whoChips(F.who)}</div></label>
  <label class="f"><span>备注</span><textarea class="in" id="fNote" placeholder="门票、预约号、注意事项…">${esc(F.note)}</textarea></label>`;
  const pl0 = F.place || {};
  const acts = isNew ? '' : `<div class="btns sacts" style="margin-top:0">${pl0.lat != null || pl0.address ? `<a class="btn sm" href="${esc(gmaps({ ...pl0, name: pl0.name || F.title }))}" target="_blank" rel="noopener">谷歌地图</a><a class="btn sm" href="${esc(gnav(pl0))}" target="_blank" rel="noopener">导航</a>` : ''}${pl0.lat != null ? `<button class="btn sm" type="button" data-mapfocus="${esc(F.id)}">在地图看</button>` : ''}<button class="btn sm" type="button" data-exp-plan="${esc(F.id)}">＋记一笔</button></div>`;
  openSheet(isNew ? '添加活动' : '修改活动', acts + html, () => {
    F.title = val('fTitle') || F.place?.name || ''; if (!F.title) { toast('请填写名称或搜索地点'); return false }
    F.date = val('fDay'); F.start = val('fStart'); F.end = val('fEnd'); F.note = $('fNote').value.trim(); if (!F.start) F.anytime = true;
    delete F._res; upsert('plans', F, (isNew ? '添加' : '修改') + '活动：' + F.title); ui.day = F.date;
  }, isNew ? null : () => removeItem('plans', F.id, '删除活动：' + F.title));
  wirePlace(F, r => { if (!val('fTitle')) $('fTitle').value = r.zh ? r.zh + ' ' + r.name : r.name; const c = r.cat || ''; F.type = /restaurant|fast_food|bar|pub|biergarten/.test(c) ? 'food' : /cafe/.test(c) ? 'cafe' : /station|aerodrome|airport|railway|bus/.test(c) ? 'move' : /tourism|historic|museum|attraction|castle|church|place_of_worship/.test(c) ? 'sight' : F.type; markType() });
  const markType = () => $('fType').querySelectorAll('[data-ty]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ty === F.type));
  $('fType').onclick = e => { const b = e.target.closest('[data-ty]'); if (!b) return; if (b.dataset.ty === 'stay') { const pl = F.place; closeSheet(); openStay(null, { from: val('fDay') || F.date, name: val('fTitle') || pl?.name || '', ...(pl ? { address: pl.address, lat: pl.lat, lng: pl.lng } : {}) }); return } F.type = b.dataset.ty; markType() };
  $('fDur').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'fAny') { F.anytime = !F.anytime; b.setAttribute('aria-pressed', F.anytime); return } const s = val('fStart') || '10:00'; const [h, m] = s.split(':').map(Number); const t = h * 60 + m + (+b.dataset.dur); $('fEnd').value = pad(Math.floor(t / 60) % 24) + ':' + pad(t % 60); F.anytime = false; $('fAny').setAttribute('aria-pressed', 'false') };
  ['fStart', 'fEnd'].forEach(id => $(id).addEventListener('input', () => { F.anytime = false; $('fAny').setAttribute('aria-pressed', 'false') }));
  $('fWho').onclick = e => { const b = e.target.closest('[data-who]'); if (!b) return; F.who = toggleWho(F.who, b.dataset.who); $('fWho').innerHTML = whoChips(F.who) };
}

/* ---------- stay form ---------- */
function openStay(s, pre = {}) {
  const isNew = !s; const from = pre.from || ui.day || cfg().start;
  const F = s ? JSON.parse(JSON.stringify(s)) : Object.assign({ id: uid(), name: '', address: '', lat: null, lng: null, from, to: addDays(from, 1), who: [], booked: false, conf: '', url: '', note: '' }, pre, { from, to: pre.to || addDays(from, 1) });
  F.place = F.lat != null || F.address ? { name: F.name, address: F.address, lat: F.lat, lng: F.lng } : null;
  const ds = days().concat(addDays(cfg().end, 1));
  const html = `${placeBlock(F)}<label class="f"><span>酒店名称</span><input class="in" id="fName" value="${esc(F.name)}"></label>
  <div class="two"><label class="f"><span>入住</span>${daySelect('fFrom', F.from)}</label><label class="f"><span>退房</span><select class="in" id="fTo">${ds.map(d => `<option value="${d}"${d === F.to ? ' selected' : ''}>${esc(mdz(d))}</option>`).join('')}</select></label></div>
  <label class="f"><span>预订状态</span><div class="seg" id="fBk"><button type="button" data-bk="0" aria-pressed="${!F.booked}">未订</button><button type="button" data-bk="1" aria-pressed="${!!F.booked}">已订</button></div></label>
  <div class="btns" style="margin-top:0"><a class="btn sm" id="fBooking" target="_blank" rel="noopener" href="#">在 Booking 上找房</a></div>
  <div class="two"><label class="f"><span>确认号</span><input class="in" id="fConf" value="${esc(F.conf)}"></label><label class="f"><span>预订链接</span><input class="in" id="fUrl" inputmode="url" value="${esc(F.url)}" placeholder="https://…"></label></div>
  <label class="f"><span>谁住</span><div id="fWho">${whoChips(F.who)}</div></label>
  <label class="f"><span>备注</span><textarea class="in" id="fNote" placeholder="房型、早餐、价格…">${esc(F.note)}</textarea></label>`;
  openSheet(isNew ? '添加住宿' : '修改住宿', html, () => {
    F.name = val('fName') || F.place?.name || ''; if (!F.name) { toast('请填写酒店名称'); return false }
    F.from = val('fFrom'); F.to = val('fTo'); if (F.to <= F.from) { toast('退房要晚于入住'); return false }
    F.conf = val('fConf'); F.url = /^https?:\/\//.test(val('fUrl')) ? val('fUrl') : ''; F.note = $('fNote').value.trim();
    if (F.place) { F.address = F.place.address || F.address; F.lat = F.place.lat ?? null; F.lng = F.place.lng ?? null } else { F.lat = F.lng = null }
    delete F.place; delete F._res; upsert('stays', F, (isNew ? '添加' : '修改') + '住宿：' + F.name);
  }, isNew ? null : () => removeItem('stays', F.id, '删除住宿：' + F.name));
  const bk = () => { $('fBooking').href = 'https://www.booking.com/searchresults.html?ss=' + encodeURIComponent((val('fName') || '') + ' ' + (F.place?.address || '')) + '&checkin=' + val('fFrom') + '&checkout=' + val('fTo') + '&group_adults=' + cfg().people.length };
  bk(); ['fName', 'fFrom', 'fTo'].forEach(id => $(id).addEventListener('input', bk));
  wirePlace(F, r => { if (!val('fName')) $('fName').value = r.name; bk() });
  $('fBk').onclick = e => { const b = e.target.closest('[data-bk]'); if (!b) return; F.booked = b.dataset.bk === '1'; $('fBk').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)) };
  $('fWho').onclick = e => { const b = e.target.closest('[data-who]'); if (!b) return; F.who = toggleWho(F.who, b.dataset.who); $('fWho').innerHTML = whoChips(F.who) };
}

/* ---------- ticket form ---------- */
function openTicket(t, pre = {}) {
  const isNew = !t; const F = t ? JSON.parse(JSON.stringify(t)) : Object.assign({ id: uid(), kind: 'flight', from: '', to: '', fromTerm: '', toTerm: '', date: ui.day || cfg().start, dep: '', arr: '', arrOffset: 0, carrier: '', number: '', seat: '', conf: '', who: [], booked: false, note: '' }, pre);
  const ph = k => ({ flight: ['航空公司', '航班号（如 LH 721）'], train: ['铁路公司（如 DB、SBB）', '车次（如 ICE 123）'], bus: ['公司（如 FlixBus）', '班次'], ferry: ['公司', '班次'], cog: ['铁路公司', '线路'], cable: ['缆车名称', '编号'], other: ['公司', '编号'] }[k]);
  const html = `<div class="chips" id="fKind">${Object.entries(TK).map(([k, v]) => `<button class="chip" type="button" data-k="${k}" aria-pressed="${F.kind === k}">${v.ic} ${v.zh}</button>`).join('')}</div>
  <div class="two"><label class="f"><span>出发地</span><input class="in" id="fFrom" value="${esc(F.from)}" placeholder="例如：Frankfurt Hbf"></label><label class="f"><span>目的地</span><input class="in" id="fTo" value="${esc(F.to)}"></label></div>
  <div class="two"><label class="f"><span>航站楼/站台（可选）</span><input class="in" id="fFT" value="${esc(F.fromTerm)}"></label><label class="f"><span>到达航站楼（可选）</span><input class="in" id="fTT" value="${esc(F.toTerm)}"></label></div>
  <label class="f"><span>哪一天出发</span>${daySelect('fDay', F.date)}</label>
  <div class="three"><label class="f"><span>出发</span><input class="in num" type="time" id="fDep" value="${esc(F.dep)}"></label><label class="f"><span>到达</span><input class="in num" type="time" id="fArr" value="${esc(F.arr)}"></label><label class="f"><span>到达日</span><select class="in" id="fOff"><option value="0">当天</option><option value="1"${F.arrOffset == 1 ? ' selected' : ''}>次日 +1</option><option value="2"${F.arrOffset == 2 ? ' selected' : ''}>+2</option></select></label></div>
  <div class="two"><label class="f"><span id="lC">${ph(F.kind)[0]}</span><input class="in" id="fCar" value="${esc(F.carrier)}"></label><label class="f"><span id="lN">${ph(F.kind)[1]}</span><input class="in" id="fNum" value="${esc(F.number)}" autocapitalize="characters"></label></div>
  <div class="two"><label class="f"><span>座位（可选）</span><input class="in" id="fSeat" value="${esc(F.seat)}"></label><label class="f"><span>确认号</span><input class="in" id="fConf" value="${esc(F.conf)}" autocapitalize="characters"></label></div>
  <label class="f"><span>谁坐</span><div id="fWho">${whoChips(F.who)}</div></label>
  <label class="f" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="fBooked" ${F.booked ? 'checked' : ''} style="width:22px;height:22px"> 已经订好</label>
  <label class="f"><span>备注</span><textarea class="in" id="fNote">${esc(F.note)}</textarea></label>`;
  const tacts = isNew ? '' : `<div class="btns sacts" style="margin-top:0"><button class="btn sm" type="button" data-exp-ticket="${esc(F.id)}">＋记一笔</button>${F.number ? `<a class="btn sm" href="https://www.google.com/search?q=${encodeURIComponent(F.number + ' ' + F.date)}" target="_blank" rel="noopener">查看班次状态</a>` : ''}</div>`;
  openSheet(isNew ? '添加交通票' : '修改交通票', tacts + html, () => {
    F.from = val('fFrom'); F.to = val('fTo'); if (!F.from && !F.to) { toast('请填写出发地或目的地'); return false }
    Object.assign(F, { fromTerm: val('fFT'), toTerm: val('fTT'), date: val('fDay'), dep: val('fDep'), arr: val('fArr'), arrOffset: +val('fOff') || 0, carrier: val('fCar'), number: val('fNum'), seat: val('fSeat'), conf: val('fConf'), booked: $('fBooked').checked, note: $('fNote').value.trim() });
    upsert('tickets', F, (isNew ? '添加' : '修改') + '交通票：' + F.from + '→' + F.to); ui.day = F.date;
  }, isNew ? null : () => removeItem('tickets', F.id, '删除交通票：' + F.from + '→' + F.to));
  $('fKind').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; F.kind = b.dataset.k; $('fKind').querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('lC').textContent = ph(F.kind)[0]; $('lN').textContent = ph(F.kind)[1] };
  $('fWho').onclick = e => { const b = e.target.closest('[data-who]'); if (!b) return; F.who = toggleWho(F.who, b.dataset.who); $('fWho').innerHTML = whoChips(F.who) };
}

/* ---------- expense editor ---------- */
let D = null; // draft expense
function newExpense() { const c = cfg(); const t = today(); return { id: uid(), title: '', date: days().includes(t) ? t : (ui.day || t), cur: 'EUR', total: 0, totalStr: '', payer: c.people[0].id, mode: 'equal', among: c.people.map(p => p.id), items: [], rate: c.rates.EUR, createdAt: Date.now() } }
function openExpense(d, isNew) {
  if (d.totalStr == null) d.totalStr = d.total ? c2s(d.total) : ''; (d.items || []).forEach(it => { if (it.priceStr == null) it.priceStr = c2s(it.cents || 0) }); d._new = !!isNew; D = d; ui.sheet = 'exp';
  openSheet(isNew ? '记一笔' : '修改账目', '<div id="ed"></div>', saveExpense, isNew ? null : () => removeItem('expenses', D.id, '删除账目：' + D.title));
  drawEd(); LS.set('trip.draft', D);
}
function chipsE(sel, attr) { const P = cfg().people, allOn = P.every(p => sel.includes(p.id)); return `<div class="chips"><button class="chip all" type="button" ${attr}="__all" aria-pressed="${allOn}">全员</button>${P.map(p => `<button class="chip" type="button" ${attr}="${esc(p.id)}" aria-pressed="${sel.includes(p.id)}">${esc(p.name)}</button>`).join('')}</div>` }
function drawEd() {
  const d = D, P = cfg().people, hasKey = hasScanKey();
  $('ed').innerHTML = `
  <div class="btns" style="margin-top:0"><button class="btn" type="button" id="ePaste" style="flex:1">${I('clip')}粘贴小票文字</button><button class="btn" type="button" id="ePhoto" style="flex:1">${I('camera')}拍照识别${hasKey ? '' : '（需密钥）'}</button></div>
  <div id="ePasteBox" class="${d._scanOpen ? '' : 'hide'}"><div class="note">在「相机」或「照片」里打开小票照片 → 长按文字 → 全选 → 拷贝，再粘贴到这里。</div><textarea class="in" id="eRaw" placeholder="把小票文字粘贴到这里">${esc(d._raw || '')}</textarea><div class="btns"><button class="btn pri" type="button" id="eParse">识别</button></div></div>
  <div id="eMsg" class="msg ${d._msg ? '' : 'hide'}">${esc(d._msg || '')}</div>
  ${d._choose ? `<div class="choose"><b>识别出 ${d.items.length} 项${d.totalStr ? '，实付 ' + esc(d.cur === 'EUR' ? '€' : 'CHF ') + esc(d.totalStr) : ''}。怎么分？</b><div class="btns"><button class="btn pri" type="button" data-choose="items">逐项分给每个人</button><button class="btn" type="button" data-choose="equal">全部平分</button></div></div>` : ''}
  <label class="f"><span>名称</span><input class="in" id="eTitle" value="${esc(d.title)}" placeholder="例如：晚餐、火车票、超市"></label>
  <div class="two"><label class="f"><span>日期</span><input class="in" type="date" id="eDate" value="${esc(d.date)}"></label>
  <label class="f"><span>币种</span><div class="seg" id="eCur"><button type="button" data-c="EUR" aria-pressed="${d.cur === 'EUR'}">€ 欧元</button><button type="button" data-c="CHF" aria-pressed="${d.cur === 'CHF'}">瑞郎</button></div></label></div>
  <div class="two"><label class="f"><span>实付总额（${d.cur === 'EUR' ? '€' : 'CHF'}）</span><input class="in num" id="eTotal" inputmode="decimal" value="${esc(d.totalStr)}" placeholder="0.00" style="font-size:20px;font-weight:700"></label>
  <label class="f"><span>谁付的钱</span><select class="in" id="ePayer">${P.map(p => `<option value="${esc(p.id)}"${p.id === d.payer ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
  <div class="note num" id="eCny"></div>
  <label class="f"><span>怎么分</span><div class="seg" id="eMode"><button type="button" data-m="equal" aria-pressed="${d.mode !== 'items'}">几个人平分</button><button type="button" data-m="items" aria-pressed="${d.mode === 'items'}">按每一项分</button></div></label>
  <div id="eSplit"></div>
  <h2 style="margin-left:0">每人分摊</h2><div class="card" id="eShares"></div>
  <label class="f"><span>这笔的汇率：1 ${d.cur === 'EUR' ? '欧元' : '瑞郎'} = ? 人民币${cfg().rateMode === 'current' ? '（设置里选了“全部用当前汇率”，此项不生效）' : ''}</span><input class="in num" id="eRate" inputmode="decimal" value="${esc(d.rate)}"></label>`;
  drawSplit(); drawShares();
}
function drawSplit() {
  const d = D, P = cfg().people;
  if (d.mode !== 'items') { $('eSplit').innerHTML = chipsE(d.among, 'data-am') + (d.items.length ? `<button class="btn sm" type="button" data-m="items" style="margin-top:10px">改回按每一项点选（${d.items.length} 项）</button>` : ''); return }
  if (!P.some(p => p.id === d._pick)) d._pick = P[0].id;
  const pk = d._pick, pn = pname(pk), un = d.items.filter(it => !(it.who && it.who.length)).length;
  $('eSplit').dataset.pk = pk;
  $('eSplit').innerHTML = `<div class="pickbar"><div class="lbl">先选人，再点属于他/她的项目（一项可以点给好几个人，他们平分这一项）</div>
    <div class="chips">${P.map(p => `<button class="chip pk" type="button" data-ppick="${esc(p.id)}" aria-pressed="${p.id === pk}">${esc(p.name)} <small class="num" data-pt="${esc(p.id)}"></small></button>`).join('')}</div>
    <div class="btns" style="margin-top:8px"><button class="btn sm" type="button" data-allmine>剩下没点的都给${esc(pn)}</button><button class="btn sm" type="button" data-allshare>全部平分</button><button class="btn sm" type="button" data-clearwho>清空重选</button></div>
    <div class="note" id="eUn" style="color:var(--warn)">${un ? `还有 ${un} 项没点（虚线框），没点的按全员平分` : ''}</div></div>` +
    d.items.map((it, i) => { const w = it.who || [], on = w.includes(pk);
      return `<div class="item tap${w.length ? '' : ' un'}${on ? ' sel' : ''}" data-row="${i}"><div class="h"><button class="tick" type="button" data-tick="${i}" aria-pressed="${on}" aria-label="${on ? '取消' : '算给'}${esc(pn)}：${esc(it.name)}">✓</button><input class="in" data-iname="${i}" value="${esc(it.name)}" placeholder="项目" aria-label="项目名称"><input class="in pr num" data-iprice="${i}" inputmode="decimal" value="${esc(it.priceStr)}" placeholder="0.00" aria-label="金额"><button class="x" type="button" data-idel="${i}" aria-label="删除这一项">×</button></div>
      <div class="who">${it.zh ? `<span class="zh">${esc(it.zh)}</span>` : ''}<span class="wh">${w.length ? (w.length >= P.length ? '全员' : w.map(id => `<span class="pn" data-person="${esc(id)}">${esc(pname(id))}</span>`).join('')) : '未点 · 按全员平分'}</span></div></div>` }).join('') +
    `<button class="btn" type="button" id="addItem" style="width:100%;margin-top:4px">＋ 添加一项</button><div class="note num" id="eDiff"></div>`;
}
function drawShares() {
  const d = D; d.total = toCents(d.totalStr); const r = parseFloat(String(d.rate).replace(',', '.')) || 0; const rr = cfg().rateMode === 'current' ? cfg().rates[d.cur] : r;
  $('eCny').textContent = d.total ? '≈ ' + fmtY(d.total / 100 * rr) : '';
  if (d.mode === 'items') { d.items.forEach(it => it.cents = toCents(it.priceStr)); const sum = d.items.reduce((s, it) => s + it.cents, 0), df = d.total - sum, el = $('eDiff');
    if (el) el.innerHTML = !d.items.length ? '' : df === 0 ? '<span class="pos">各项加起来正好等于总额 ✓</span>' : `各项合计 ${esc(fmt(sum, d.cur))}，与总额相差 ${esc(fmt(df, d.cur))}，差额（小费、折扣等）按各人比例分摊${d.total ? '' : '（请填写实付总额）'}` }
  const sh = shares(d);
  document.querySelectorAll('[data-pt]').forEach(el => { const c = sh[el.dataset.pt] || 0; el.textContent = c ? fmt(c, d.cur) : '' });
  $('eShares').innerHTML = cfg().people.map(p => `<div class="share num"><span>${esc(p.name)}</span><span>${esc(fmt(sh[p.id] || 0, d.cur))} · ${esc(fmtY((sh[p.id] || 0) / 100 * rr))}</span></div>`).join('');
  LS.set('trip.draft', D);
}
function toggleIn(arr, id) { const P = cfg().people.map(p => p.id); if (id === '__all') return P.every(x => arr.includes(x)) ? [] : P.slice(); return arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id] }
$('sBody').addEventListener('input', e => { if (ui.sheet !== 'exp' || !D) return; const t = e.target, d = D;
  if (t.id === 'eTitle') d.title = t.value; else if (t.id === 'eDate') d.date = t.value; else if (t.id === 'eTotal') d.totalStr = t.value; else if (t.id === 'ePayer') d.payer = t.value; else if (t.id === 'eRate') d.rate = t.value; else if (t.id === 'eRaw') { d._raw = t.value; return }
  else if (t.dataset.iname != null) d.items[+t.dataset.iname].name = t.value; else if (t.dataset.iprice != null) d.items[+t.dataset.iprice].priceStr = t.value; else return;
  drawShares() });
$('sBody').addEventListener('change', e => { if (ui.sheet === 'exp' && e.target.id === 'ePayer') { D.payer = e.target.value; LS.set('trip.draft', D) } });
$('sBody').addEventListener('click', e => { if (ui.sheet !== 'exp' || !D) return; const d = D, b = e.target.closest('button');
  const row = e.target.closest('[data-row]');
  if (row && !e.target.closest('input') && (!b || b.dataset.tick != null)) { const it = d.items[+row.dataset.row]; it.who = (it.who || []).includes(d._pick) ? it.who.filter(x => x !== d._pick) : [...(it.who || []), d._pick]; drawSplit(); drawShares(); return }
  if (!b) return;
  if (b.dataset.ppick) { d._pick = b.dataset.ppick; drawSplit(); drawShares(); return }
  if (b.dataset.allmine != null) { d.items.forEach(it => { if (!(it.who && it.who.length)) it.who = [d._pick] }); drawSplit(); drawShares(); return }
  if (b.dataset.clearwho != null) { d.items.forEach(it => it.who = []); drawSplit(); drawShares(); return }
  if (b.dataset.allshare != null) { d.mode = 'equal'; d.among = cfg().people.map(p => p.id); document.querySelectorAll('#eMode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === 'equal')); drawSplit(); drawShares(); return }
  if (b.id === 'ePaste') { d._scanOpen = !d._scanOpen; $('ePasteBox').classList.toggle('hide', !d._scanOpen); if (d._scanOpen) $('eRaw').focus(); return }
  if (b.id === 'ePhoto') { if (!hasScanKey()) { d._msg = '拍照识别需要先在「设置」（右上角齿轮）里填一个免费的 Gemini API 密钥；没填的话请用「粘贴小票文字」。'; drawEd(); return } $('photoFile').click(); return }
  if (b.id === 'eParse') { applyReceipt(parseReceiptText(d._raw || ''), '粘贴'); return }
  if (b.dataset.choose) { d.mode = b.dataset.choose; d._choose = false; if (d.mode === 'equal') d.among = cfg().people.map(p => p.id); d._msg = d.mode === 'items' ? '点每一项下面的名字，选这项是谁的（可以多选，多人会平分这一项）。' : '已设为全部平分，可以在下面去掉不参与的人。'; drawEd(); return }
  if (b.dataset.c) { d.cur = b.dataset.c; d.rate = cfg().rates[d.cur]; drawEd(); return }
  if (b.dataset.m) { d.mode = b.dataset.m; document.querySelectorAll('#eMode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === d.mode)); if (d.mode === 'items' && !d.items.length) d.items.push({ name: '', priceStr: '', cents: 0, who: [] }); drawSplit(); drawShares(); return }
  if (b.dataset.am) { d.among = toggleIn(d.among, b.dataset.am); drawSplit(); drawShares(); return }
  if (b.dataset.iw != null) { const it = d.items[+b.dataset.wp]; it.who = toggleIn(it.who || [], b.dataset.iw); drawSplit(); drawShares(); return }
  if (b.dataset.idel != null) { d.items.splice(+b.dataset.idel, 1); drawSplit(); drawShares(); return }
  if (b.id === 'addItem') { d.items.push({ name: '', priceStr: '', cents: 0, who: [] }); drawSplit(); drawShares(); const ins = document.querySelectorAll('[data-iname]'); ins[ins.length - 1]?.focus(); return }
});
function saveExpense() {
  const d = D; d.total = toCents(d.totalStr);
  if (d.mode === 'items' && !d.total) { d.total = d.items.reduce((s, it) => s + toCents(it.priceStr), 0); d.totalStr = c2s(d.total) }
  if (!d.total) { toast('请填写金额'); $('eTotal')?.focus(); return false }
  const out = { id: d.id, title: d.title.trim() || '未命名', date: d.date || today(), cur: d.cur, total: d.total, payer: d.payer, mode: d.mode, among: d.among, items: d.mode === 'items' ? d.items.map(it => ({ name: it.name.trim(), zh: it.zh || '', cents: toCents(it.priceStr), who: it.who || [] })) : [], rate: parseFloat(String(d.rate).replace(',', '.')) || cfg().rates[d.cur], createdAt: d.createdAt || Date.now() };
  if (d.planId) out.planId = d.planId;
  upsert('expenses', out, (d._new ? '记账：' : '修改账目：') + out.title + ' ' + fmt(out.total, out.cur)); D = null;
}

/* ---------- receipts ---------- */
const SKIP = /(zwischen)?summe|^total|gesamt|subtotal|sous[- ]?total|mwst|ust\b|tva|iva|vat|netto|brutto|steuer|tax|\bbar\b|gegeben|r[üu]ckgeld|change|wechselgeld|karte|visa|master|maestro|girocard|ec[- ]?cash|kredit|cash|zahlung|payment|betrag|totale|montant|pay[ée]|rendu|resto|contanti|carta|trinkgeld|tip\b|datum|uhrzeit|kasse|bon[- ]?nr|beleg|filiale|tel\b|ust-?id|steuer-?nr/i;
const TOTALW = /summe|total|gesamt|zu zahlen|totale|montant|à payer|a payer|betrag|importo/i;
const PRICE = /(-?\d{1,5}(?:[.’' ]\d{3})*[.,]\d{2})(?!\d)/g;
function parseReceiptText(txt) {
  const lines = txt.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const cur = /\bCHF\b|Fr\.\s?\d|SFr/i.test(txt) ? 'CHF' : 'EUR';
  let date = null; const dm = txt.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b/); if (dm) { let y = +dm[3]; if (y < 100) y += 2000; const m = +dm[2], dd = +dm[1]; if (m >= 1 && m <= 12 && dd >= 1 && dd <= 31) date = y + '-' + pad(m) + '-' + pad(dd) }
  const items = []; let total = null; const names = [], prices = [];
  for (const ln of lines) {
    const ps = [...ln.matchAll(PRICE)]; const num = s => parseFloat(s.replace(/[’' ]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
    if (TOTALW.test(ln) && ps.length) { const v = num(ps[ps.length - 1][1]); if (!/zwischen|sub|sous/i.test(ln) && (total == null || v > total)) total = v; continue }
    if (SKIP.test(ln)) continue;
    if (ps.length) { const last = ps[ps.length - 1]; let name = ln.slice(0, last.index).replace(/\b\d+\s*[x×*]\s*$/i, '').replace(/[€*]|EUR|CHF/gi, '').replace(/\s+\d+[.,]\d{2}\s*$/, '').trim();
      if (/^[\d\s.,x×*@%-]*$/.test(name)) { prices.push(num(last[1])); continue } items.push({ name, price: num(last[1]) }) }
    else if (/[A-Za-zÀ-ÿ]{3,}/.test(ln) && !/^\d/.test(ln)) names.push(ln);
  }
  if (items.length < 2 && prices.length >= 2) { const nm = names.slice(-prices.length); prices.forEach((p, i) => items.push({ name: nm[i] || '项目 ' + (i + 1), price: p })) }
  const clean = items.filter(it => isFinite(it.price) && Math.abs(it.price) < 10000);
  if (total == null && clean.length) total = Math.round(clean.reduce((s, it) => s + it.price, 0) * 100) / 100;
  return { currency: cur, date, total, merchant: names[0] || '', items: clean.map(it => ({ name: it.name.slice(0, 80), zh: '', price: it.price })) };
}
function applyReceipt(v, how) {
  const d = D; if (!d) return;
  const items = Array.isArray(v?.items) ? v.items : [];
  if (v?.currency === 'CHF' || v?.currency === 'EUR') { d.cur = v.currency; d.rate = cfg().rates[d.cur] }
  if (v?.date && /^\d{4}-\d{2}-\d{2}$/.test(v.date)) d.date = v.date;
  if (!d.title) d.title = [v?.merchant_zh, v?.merchant].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' · ').slice(0, 60);
  if (typeof v?.total === 'number' && isFinite(v.total)) d.totalStr = v.total.toFixed(2);
  if (items.length) { d.items = items.map(it => ({ name: String(it.name ?? '').slice(0, 80), zh: String(it.zh ?? '').slice(0, 40), priceStr: (Number(it.price) || 0).toFixed(2), cents: 0, who: [] })); d.mode = 'items'; d._choose = false; d._pick = cfg().people[0].id; d._scanOpen = false; d._msg = `${how}识别出 ${items.length} 项。下面先选人，再点他/她的项目；也可以点「全部平分」。记得核对金额。` }
  else d._msg = '没认出具体项目。可以手动添加，或重新拷贝小票文字再试。';
  drawEd();
}
const CLAUDE_PROMPT = `You read a photo of a receipt from Europe (shop, restaurant, transport, museum; often German, French, Italian or Swiss).
Return ONLY JSON, no prose:
{"merchant": string, "merchant_zh": short Chinese name or description, "date": "YYYY-MM-DD" or null, "currency": "EUR" or "CHF", "total": number (final amount paid), "items": [{"name": original item text, "zh": short Chinese translation, "price": number = line total after quantity}]}
Rules: list each purchased line once with its line total. Discounts or vouchers are items with negative price. Do NOT list VAT/MwSt/TVA/IVA summary lines, subtotals, payment lines or change. Deposit (Pfand) and service charges are items. A tip written on the receipt is an item named "Tip" (zh "小费"). Use dot decimals. If the currency is not visible, use CHF for Switzerland, else EUR. If unreadable, return items [] and total null.`;
async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => null); if (!img) throw new Error('img');
  const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85).split(',')[1];
}
const GEMINI_MODELS = ['gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const hasScanKey = () => !!(LS.raw('trip.geminiKey') || LS.raw('trip.claudeKey'));
async function scanGemini(data) {
  let last = '';
  for (const model of GEMINI_MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': LS.raw('trip.geminiKey'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data } }, { text: CLAUDE_PROMPT }] }], generationConfig: { responseMimeType: 'application/json' } }) });
    if (r.status === 404) { last = '模型不可用'; continue }
    if (!r.ok) { const e = new Error(r.status === 400 || r.status === 403 ? 'Gemini 密钥无效，请在设置里检查' : r.status === 429 ? '今天的免费次数用完了，或请求太快，稍后再试' : 'Gemini 出错（' + r.status + '）'); throw e }
    const j = await r.json(); return (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  }
  throw new Error(last || '识别失败');
}
async function scanClaude(data) {
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': LS.raw('trip.claudeKey'), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 3000, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }, { type: 'text', text: CLAUDE_PROMPT }] }] }) });
  if (!r.ok) throw new Error(r.status === 401 ? 'Claude 密钥无效，请在设置里检查' : r.status === 429 ? '请求太频繁或额度不足，稍后再试' : 'Claude 出错（' + r.status + '）');
  const j = await r.json(); return (j.content || []).map(c => c.text || '').join('');
}
$('photoFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || !D) return; const d = D;
  d._msg = '正在识别小票…（约 5–30 秒）'; drawEd();
  try {
    const data = await shrink(f);
    const txt = LS.raw('trip.geminiKey') ? await scanGemini(data) : await scanClaude(data);
    if (D !== d) return;
    const m = txt.match(/\{[\s\S]*\}/); applyReceipt(m ? JSON.parse(m[0]) : null, '拍照');
  } catch (err) { if (D === d) { d._msg = (err && err.message && !/JSON|Unexpected/.test(err.message) ? err.message + '。' : '识别失败，请重拍（拍平、光线亮一点）。') + '也可以改用粘贴文字。'; drawEd() } }
});

/* ---------- settings events ---------- */
$('setv').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.m) { $('sMode').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return }
  if (b.id === 'setBack') { setTab(prevTab === 'set' ? 'plan' : prevTab); return }
  if (b.id === 'saveSet') { const c = structuredClone(cfg()); readSet(c); saveCfg(c, '修改设置'); renderSet(); toast('已保存'); return }
  if (b.id === 'addP') { const c = structuredClone(cfg()); if (c.people.length >= 8) return; readSet(c); c.people.push({ id: 'p' + uid(), name: '新成员' }); saveCfg(c, '添加成员'); renderSet(); return }
  if (b.dataset.rmp) { const id = b.dataset.rmp; if (expenses().some(x => x.payer === id || (shares(x)[id] || 0) !== 0)) { toast(pname(id) + ' 已有账目，不能移除（可以改名）'); return } const c = structuredClone(cfg()); readSet(c); c.people = c.people.filter(p => p.id !== id); saveCfg(c, '移除成员'); renderSet(); return }
  if (b.id === 'fetchRate') { $('rateMsg').textContent = '正在查询…';
    try { let j = null; for (const u of ['https://api.frankfurter.dev/v1/latest?base=EUR&symbols=CNY,CHF', 'https://api.frankfurter.app/latest?from=EUR&to=CNY,CHF']) { try { const r = await fetch(u); if (r.ok) { j = await r.json(); break } } catch {} }
      if (!j || !j.rates?.CNY) throw 0; const eur = j.rates.CNY, chf = j.rates.CNY / j.rates.CHF;
      $('sEur').value = eur.toFixed(4); $('sChf').value = chf.toFixed(4); $('rateMsg').dataset.at = j.date; $('rateMsg').textContent = `查到 ${j.date} 欧洲央行汇率，点「保存设置」生效` } catch { $('rateMsg').textContent = '没查到，请手动填写' } return }
  if (b.id === 'saveTok') { const v = $('sTok').value.trim(); if (v) LS.setRaw('trip.token', v); $('sTok').value = ''; $('tokMsg').textContent = '测试中…';
    try { const r = await fetch(`https://api.github.com/repos/${GH.owner}/${GH.repo}`, { headers: { Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json' } }); const j = await r.json();
      if (!r.ok) throw new Error(r.status === 401 ? '令牌无效' : '无法访问仓库（' + r.status + '）'); if (!j.permissions?.push) throw new Error('令牌没有写入权限：Contents 要选 Read and write');
      $('tokMsg').textContent = '✓ 连接成功，可以保存了'; syncState = 'ok'; sync() } catch (err) { $('tokMsg').textContent = '✗ ' + (err.message || err) } renderSet(); return }
  if (b.id === 'clrTok') { LS.setRaw('trip.token', ''); renderSet(); renderSync(); return }
  if (b.id === 'saveKey') { const v = $('sKey').value.trim(); if (v) LS.setRaw('trip.claudeKey', v); toast(v ? '已保存在本机' : '没有改动'); renderSet(); return }
  if (b.id === 'clrKey') { LS.setRaw('trip.claudeKey', ''); renderSet(); return }
  if (b.id === 'vOpen') { const pw = $('vPw').value; if (!pw) return; $('vMsg').textContent = '解锁中…';
    try { await vaultFetch(); const sec = await vaultOpen(vaultMeta, pw); for (const [n, lk] of Object.entries(SECRET_KEYS)) if (sec[n]) LS.setRaw(lk, sec[n]);
      syncState = 'ok'; renderSet(); toast('✓ 已恢复：' + Object.keys(sec).map(k => SECRET_ZH[k]).join('、')); sync() } catch { $('vMsg').textContent = '✗ 通行密码不对' } return }
  if (b.id === 'vSeal') { const a = $('vNew').value, c2 = $('vNew2').value; if (a.length < 10) { $('vMsg').textContent = '通行密码至少 10 个字符'; return } if (a !== c2) { $('vMsg').textContent = '两次输入不一样'; return }
    $('vMsg').textContent = '加密并上传中…'; try { const v = await vaultUpload(a); renderSet(); toast('✓ 已加密保存：' + v.keys.map(k => SECRET_ZH[k]).join('、')) } catch (err) { $('vMsg').textContent = '✗ ' + (err.message || err) } return }
  if (b.id === 'clrGem') { LS.setRaw('trip.geminiKey', ''); renderSet(); return }
  if (b.id === 'saveGem') { const v = $('sGem').value.trim(); if (v) LS.setRaw('trip.geminiKey', v); $('sGem').value = ''; if (!LS.raw('trip.geminiKey')) { $('gemMsg').textContent = '请先粘贴密钥'; return } $('gemMsg').textContent = '测试中…';
    try { const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': LS.raw('trip.geminiKey') } }); if (!r.ok) throw new Error(r.status === 400 || r.status === 403 ? '密钥无效' : '无法连接（' + r.status + '）');
      const j = await r.json(); const names = (j.models || []).map(m => m.name.replace('models/', '')); const ok = GEMINI_MODELS.find(m => names.includes(m));
      renderSet(); $('gemMsg').textContent = (ok ? '✓ 可以用了（模型 ' + ok + '）' : '✓ 密钥有效') + (vaultMeta || token() ? '。下一步（不用再输密钥）：往上翻到「换手机也能用」，设通行密码，点「加密并保存到仓库」' : '') } catch (err) { renderSet(); $('gemMsg').textContent = '✗ ' + (err.message || err) } return }
  if (b.id === 'dlJson') { download(JSON.stringify(S, null, 1), '旅行备份-' + today() + '.json', 'application/json'); return }
  if (b.id === 'dlCsv') { const P = cfg().people, q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const rows = [['日期', '名称', '币种', '金额', '汇率', '人民币', '付款人', ...P.map(p => p.name + '(原币)'), ...P.map(p => p.name + '(人民币)')].map(q).join(',')];
    for (const e of expenses()) { const r = rateOf(e), sh = shares(e); rows.push([e.date, e.title, e.cur, c2s(e.total), r, (e.total / 100 * r).toFixed(2), pname(e.payer), ...P.map(p => c2s(sh[p.id] || 0)), ...P.map(p => ((sh[p.id] || 0) / 100 * r).toFixed(2))].map(q).join(',')) }
    download('\ufeff' + rows.join('\n'), '旅行账目-' + today() + '.csv', 'text/csv'); return }
  if (b.id === 'imp') { $('importFile').click(); return }
});
$('importFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); let x = j; if (j.app === 'trip-ledger' && Array.isArray(j.expenses)) x = { config: j.config ? { ...j.config, updatedAt: 0 } : undefined, expenses: j.expenses.map(e => ({ ...e, updatedAt: e.updatedAt || 1 })) };
    if (!x.config && !COLS.some(k => Array.isArray(x[k]))) throw 0; S = mergeState(S, { ...x, config: x.config || { updatedAt: 0 } }); if (!S.config || !S.config.people) S.config = cfg() || SEED.config; commit('从备份恢复'); toast('已恢复（已有的不会重复）') } catch { toast('这不是本应用的备份文件') } });

/* ---------- map ---------- */
let map = null, mapCat = 'day', markers = [], focusId = null, poiCache = {}, mapStyleReady = false;
const DAYCOL = ['#1b2333', '#c2410c', '#6d28d9', '#be123c', '#15803d', '#a16207', '#1d4ed8', '#9d174d'];
function initMap() {
  if (map) return; if (!window.maplibregl) { setTimeout(initMap, 300); return }
  map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty', center: [8.68, 50.11], zoom: 10, attributionControl: { compact: true }, cooperativeGestures: false });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'top-right');
  map.on('load', () => {
    for (const l of map.getStyle().layers) if (l.type === 'symbol' && l['source-layer'] === 'place') { try { map.setLayoutProperty(l.id, 'text-field', ['case', ['all', ['has', 'name:zh'], ['!=', ['get', 'name:zh'], ['get', 'name']]], ['concat', ['get', 'name:zh'], '\n', ['get', 'name']], ['get', 'name']]) } catch {} }
    map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': .9 } });
    map.addLayer({ id: 'route', type: 'line', source: 'route', filter: ['!=', ['get', 'straight'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['coalesce', ['get', 'color'], '#1b2333'], 'line-width': 4 } });
    map.addLayer({ id: 'route-straight', type: 'line', source: 'route', filter: ['==', ['get', 'straight'], true], layout: { 'line-join': 'round' }, paint: { 'line-color': ['coalesce', ['get', 'color'], '#1b2333'], 'line-width': 3, 'line-dasharray': [2, 2] } });
    mapStyleReady = true; drawMap(true);
  });
  let poiT; map.on('moveend', () => { updateGBtn(); if (['sights', 'hotels', 'food', 'cafe'].includes(mapCat)) { clearTimeout(poiT); poiT = setTimeout(() => loadPois(false), 700) } });
}
function clearMarkers() { markers.forEach(m => m.remove()); markers = [] }
function pinEl(cls, txt, bg, label) { const el = document.createElement('div'); el.className = 'pin ' + cls; if (bg) el.style.background = bg; if (String(txt).startsWith('<svg')) el.innerHTML = txt; else el.textContent = txt; el.setAttribute('role', 'button'); el.setAttribute('aria-label', label || txt); return el }
function addMarker(lng, lat, el, popHTML, onOpen) { const p = new maplibregl.Popup({ offset: 18, maxWidth: '280px' }).setHTML(popHTML); if (onOpen) p.on('open', () => onOpen(p)); const m = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).setPopup(p).addTo(map); markers.push(m); return m }
function setRoute(features) { const src = map.getSource('route'); if (src) src.setData({ type: 'FeatureCollection', features }) }
function fit(pts) { if (!pts.length) return; if (pts.length === 1) { map.flyTo({ center: [pts[0].lng, pts[0].lat], zoom: 14 }); return } const b = new maplibregl.LngLatBounds(); pts.forEach(p => b.extend([p.lng, p.lat])); map.fitBounds(b, { padding: { top: 90, bottom: 150, left: 50, right: 60 }, maxZoom: 15, duration: 600 }) }
function mapMsg(t) { const el = $('mapMsg'); if (!t) { el.classList.add('hide'); return } el.textContent = t; el.classList.remove('hide') }
function dayPoints(d) {
  const pts = []; const prev = stayOn(addDays(d, -1)), st = stayOn(d);
  if (prev && prev.lat != null && prev !== st) pts.push({ kind: 'stay', o: prev, lat: prev.lat, lng: prev.lng, label: '早上从这里出发' });
  dayItems(d).filter(x => x.t || true).forEach(x => { const l = locOf(x); if (l) pts.push({ kind: 'plan', o: x.o, lat: l.lat, lng: l.lng }) });
  if (st && st.lat != null) pts.push({ kind: 'stay', o: st, lat: st.lat, lng: st.lng, label: '今晚住' });
  return pts;
}
function planPop(p) { const pl = p.place || {}, ty = TYPES[p.type] || TYPES.other; return `<div class="pp"><b>${ty.ic} ${esc(p.title || pl.name)}</b><div class="m">第${dayNo(p.date)}天 · ${p.anytime ? '任意时间' : esc(p.start || '') + (p.end ? '–' + esc(p.end) : '')}${pl.address ? '<br>' + esc(pl.address) : ''}</div><div class="btns"><a class="btn" href="${esc(gmaps({ ...pl, name: pl.name || p.title }))}" target="_blank" rel="noopener">谷歌地图</a><a class="btn" href="${esc(gnav(pl))}" target="_blank" rel="noopener">导航</a><button class="btn" data-edit-plan="${esc(p.id)}">修改</button></div></div>` }
function stayPop(s, lbl) { return `<div class="pp"><b>${I('bed','sm')}${esc(s.name)}</b><div class="m">${esc(lbl || '')} · ${esc(md(s.from))}–${esc(md(s.to))} · ${s.booked ? '已订' : '未订'}<br>${esc(s.address || '')}</div><div class="btns"><a class="btn" href="${esc(gmaps(s))}" target="_blank" rel="noopener">谷歌地图</a><a class="btn" href="${esc(gnav(s))}" target="_blank" rel="noopener">导航</a><button class="btn" data-edit-stay="${esc(s.id)}">修改</button></div></div>` }
let routeSeq = 0;
async function drawMap(doFit) {
  if (!map || !mapStyleReady) return;
  document.querySelectorAll('#mapCats button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === mapCat));
  if (!ui.day || !days().includes(ui.day)) pickDefaultDay();
  $('mDayLbl').textContent = `第${dayNo(ui.day)}天 · ${md(ui.day)} ${WK[parseD(ui.day).getDay()]}`;
  document.querySelector('.mday').classList.toggle('hide', mapCat !== 'day');
  updateGBtn();
  clearMarkers(); setRoute([]); mapMsg('');
  if (mapCat === 'day') {
    const pts = dayPoints(ui.day); let n = 0;
    pts.forEach(p => { if (p.kind === 'stay') addMarker(p.lng, p.lat, pinEl('hotel', I('bed'), '#ffffff', p.o.name), stayPop(p.o, p.label)); else { n++; const el = pinEl('', String(n), '#1b2333', p.o.title); const mk = addMarker(p.lng, p.lat, el, planPop(p.o)); if (focusId === p.o.id) setTimeout(() => { map.flyTo({ center: [p.lng, p.lat], zoom: 15 }); mk.togglePopup() }, 300) } });
    if (!pts.length) mapMsg('这天还没有带地点的安排'); else if (doFit && !focusId) fit(pts);
    focusId = null;
    if (pts.length >= 2) { const seq = ++routeSeq; setRoute([{ type: 'Feature', properties: { straight: true }, geometry: { type: 'LineString', coordinates: pts.map(p => [p.lng, p.lat]) } }]);
      try { const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${pts.slice(0, 25).map(p => p.lng + ',' + p.lat).join(';')}?overview=full&geometries=geojson`); const j = await r.json(); if (seq === routeSeq && mapCat === 'day' && j.routes?.[0]) { setRoute([{ type: 'Feature', properties: {}, geometry: j.routes[0].geometry }]); mapMsg(`全程约 ${(j.routes[0].distance / 1000).toFixed(1)} 公里 · 开车 ${fmtMin(j.routes[0].duration)}`); setTimeout(() => mapMsg(''), 4000) } } catch {} }
  } else if (mapCat === 'all') {
    const feats = [], all = [];
    days().forEach((d, i) => { const pts = dayPoints(d).filter(p => p.kind === 'plan'); const st = stayOn(d); if (st && st.lat != null) pts.push({ kind: 'stay', o: st, lat: st.lat, lng: st.lng }); const col = DAYCOL[i % DAYCOL.length];
      pts.forEach(p => { all.push(p); if (p.kind === 'stay') addMarker(p.lng, p.lat, pinEl('hotel', I('bed'), col, p.o.name), stayPop(p.o, `第${i + 1}天晚上`)); else addMarker(p.lng, p.lat, pinEl('', String(i + 1), col, p.o.title), planPop(p.o)) });
      if (pts.length >= 2) feats.push({ type: 'Feature', properties: { color: col, straight: true }, geometry: { type: 'LineString', coordinates: pts.map(p => [p.lng, p.lat]) } }) });
    setRoute(feats); if (!all.length) mapMsg('还没有带地点的安排'); else if (doFit) fit(all);
  } else if (mapCat === 'saved') {
    const sv = live('saved'); sv.forEach(s => addMarker(s.lng, s.lat, pinEl('saved', I('star'), null, s.name), poiPop(s, true), p => wirePoiPop(p, s)));
    if (!sv.length) mapMsg('还没有收藏，在地图上搜索或浏览「景点/餐厅」时点 ☆ 收藏'); else if (doFit) fit(sv);
  } else loadPois(true);
}
const NQ = { sights: ['museum', 'attraction', 'viewpoint', 'castle', 'monument'], hotels: ['hotel'], food: ['restaurant'], cafe: ['cafe'] };
const CATZH = { sights: '景点', hotels: '酒店', food: '餐厅', cafe: '咖啡' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function loadPois(fromClick) {
  const cat = mapCat; if (map.getZoom() < 12) { clearMarkers(); mapMsg('放大到城市里，才能看到附近的' + CATZH[cat]); return }
  const b = map.getBounds(), vb = [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].map(x => x.toFixed(4)).join(','), key = cat + ':' + vb;
  mapMsg('正在找附近的' + CATZH[cat] + '…');
  let list = poiCache[key];
  if (!list) { const seen = new Map();
    for (const [i, term] of NQ[cat].entries()) { if (mapCat !== cat) return; if (i) await sleep(1100);
      try { const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&amenity=${encodeURIComponent(term)}&viewbox=${vb}&bounded=1&limit=40&namedetails=1&extratags=1&accept-language=zh-CN,en`;
        const r = await fetch(u); if (!r.ok) continue;
        for (const x of await r.json()) { const nd = x.namedetails || {}, et = x.extratags || {}; const name = nd.name || x.name; if (!name || seen.has(x.osm_type + x.osm_id)) continue;
          seen.set(x.osm_type + x.osm_id, { id: 'osm-' + x.osm_type + x.osm_id, name, zh: nd['name:zh'] || nd['name:zh-Hans'] || '', lat: +x.lat, lng: +x.lon, cat, address: x.display_name.split(',').slice(1, 4).join(',').trim(), web: et.website || et['contact:website'] || '', stars: et.stars || '', cuisine: et.cuisine || '' }) } } catch {} }
    list = [...seen.values()]; if (list.length) poiCache[key] = list }
  if (mapCat !== cat) return;
  clearMarkers();
  list.forEach(p => addMarker(p.lng, p.lat, pinEl('poi', I({ sights: 'sight', hotels: 'bed', food: 'food', cafe: 'cafe' }[cat]), null, p.name), poiPop(p, false), pp => wirePoiPop(pp, p)));
  mapMsg(list.length ? `这一片有 ${list.length} 个${CATZH[cat]}，点图标看详情` : '这一片没找到' + CATZH[cat] + '，拖动地图换个地方试试'); setTimeout(() => { if (mapCat === cat) mapMsg('') }, 3500);
}
function poiPop(p) { const sv = live('saved').some(s => s.id === p.id); return `<div class="pp"><b>${esc(p.name)}</b>${p.zh && p.zh !== p.name ? `<div>${esc(p.zh)}</div>` : ''}<div class="m">${esc([CATZH[p.cat], p.stars && p.stars + '星', p.cuisine && p.cuisine.replace(/;/g, ', ')].filter(Boolean).join(' · '))}${p.address ? '<br>' + esc(p.address) : ''}</div>
  <select class="in" data-addday>${days().map((d, i) => `<option value="${d}"${d === ui.day ? ' selected' : ''}>第${i + 1}天 · ${esc(mdz(d))}</option>`).join('')}</select>
  <div class="btns"><button class="btn pri" data-add>${p.cat === 'hotels' ? '设为这天住宿' : '加入这天行程'}</button><button class="btn" data-save>${sv ? '★ 已收藏' : '☆ 收藏'}</button><a class="btn" href="${esc(gmaps(p))}" target="_blank" rel="noopener">谷歌地图</a>${/^https?:\/\//.test(p.web) ? `<a class="btn" href="${esc(p.web)}" target="_blank" rel="noopener">官网</a>` : ''}</div></div>` }
function wirePoiPop(popup, p) {
  const el = popup.getElement(); if (!el) return;
  el.querySelector('[data-add]').onclick = () => { const d = el.querySelector('[data-addday]').value; popup.remove(); const place = { name: p.name, address: p.address, lat: p.lat, lng: p.lng };
    if (p.cat === 'hotels') openStay(null, { from: d, name: p.name, address: p.address, lat: p.lat, lng: p.lng }); else openPlan(null, { date: d, title: p.zh && p.zh !== p.name ? p.zh + ' ' + p.name : p.name, type: { sights: 'sight', food: 'food', cafe: 'cafe' }[p.cat] || 'other', place }) };
  el.querySelector('[data-save]').onclick = e => { const on = live('saved').some(s => s.id === p.id); if (on) removeItem('saved', p.id, '取消收藏：' + p.name); else upsert('saved', { id: p.id, name: p.name, zh: p.zh || '', lat: p.lat, lng: p.lng, cat: p.cat || 'sights', address: p.address || '', web: p.web || '' }, '收藏：' + p.name); e.target.textContent = on ? '☆ 收藏' : '★ 已收藏' };
}
$('mapCats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; mapCat = b.dataset.cat; if (searchMk && ['day', 'all', 'saved'].includes(mapCat)) { searchMk.remove(); searchMk = null } $('mapResults').classList.add('hide'); drawMap(true) });
$('mPrev').onclick = () => { const ds = days(), i = ds.indexOf(ui.day); if (i > 0) { ui.day = ds[i - 1]; drawMap(true) } };
$('mNext').onclick = () => { const ds = days(), i = ds.indexOf(ui.day); if (i < ds.length - 1) { ui.day = ds[i + 1]; drawMap(true) } };
$('mapSearch').addEventListener('submit', async e => { e.preventDefault(); const q = $('mapQ').value.trim(); if (!q || !map) return; $('mapQ').blur(); const box = $('mapResults'); box.classList.remove('hide'); mapMsg(''); box.innerHTML = '<div class="res">搜索中…</div>';
  const b = map.getBounds(); try { const rs = await geoSearch(q, { w: b.getWest(), n: b.getNorth(), e: b.getEast(), s: b.getSouth() }); mapRes = rs;
    box.innerHTML = rs.length ? rs.map((r, i) => `<button class="res" data-mr="${i}"><b>${esc(r.name)}</b>${r.zh ? ' ' + esc(r.zh) : ''}<small>${esc(r.address)}</small></button>`).join('') + '<button class="res" data-mr="x" style="text-align:center;color:var(--mute)">关闭</button>' : '<button class="res" data-mr="x">没找到，换个写法试试（当地语言或英文更准）· 关闭</button>' } catch { box.innerHTML = '<button class="res" data-mr="x">搜索失败 · 关闭</button>' } });
let mapRes = [];
$('mapResults').addEventListener('click', e => { const b = e.target.closest('[data-mr]'); if (!b) return; $('mapResults').classList.add('hide'); if (b.dataset.mr === 'x') return;
  const r = mapRes[+b.dataset.mr]; const c = r.cat || ''; const cat = /hotel|hostel|guest_house|apartment/.test(c) ? 'hotels' : /restaurant|fast_food|biergarten|pub|bar/.test(c) ? 'food' : /cafe/.test(c) ? 'cafe' : 'sights';
  const p = { id: 'osm-q' + r.lat.toFixed(5) + r.lng.toFixed(5), name: r.name, zh: r.zh, lat: r.lat, lng: r.lng, cat, address: r.address, web: '' };
  if (searchMk) searchMk.remove(); const pop = new maplibregl.Popup({ offset: 18, maxWidth: '280px' }).setHTML(poiPop(p)); pop.on('open', () => wirePoiPop(pop, p));
  searchMk = new maplibregl.Marker({ element: pinEl('poi', I('pin'), '#1b2333', r.name) }).setLngLat([r.lng, r.lat]).setPopup(pop).addTo(map);
  map.flyTo({ center: [r.lng, r.lat], zoom: 15 }); setTimeout(() => { if (!pop.isOpen()) searchMk.togglePopup() }, 700) });
let searchMk = null;
function updateGBtn() {
  const a = $('mGoogle'); if (!a || !map) return; let href = '', txt = '在谷歌地图打开';
  if (mapCat === 'day') { const pts = dayPoints(ui.day); href = pts.length ? groute(pts) : ''; txt = pts.length >= 2 ? '谷歌地图看路线' : '在谷歌地图打开' }
  else if (CATZH[mapCat]) { const c = map.getCenter(); href = `https://www.google.com/maps/search/${encodeURIComponent({ sights: 'tourist attractions', hotels: 'hotels', food: 'restaurants', cafe: 'cafes' }[mapCat])}/@${c.lat.toFixed(5)},${c.lng.toFixed(5)},${Math.round(map.getZoom())}z`; txt = '谷歌地图里找' + CATZH[mapCat] }
  if (!href) { const c = map.getCenter(); href = `https://www.google.com/maps/@${c.lat.toFixed(5)},${c.lng.toFixed(5)},${Math.round(map.getZoom())}z` }
  a.href = href; a.textContent = 'G ' + txt;
}
document.addEventListener('click', e => { if (e.target.closest('.maplibregl-popup [data-edit-plan],.maplibregl-popup [data-edit-stay]')) markers.forEach(m => m.getPopup()?.remove()) }, true);

/* ---------- boot ---------- */
(function boot() {
  document.querySelectorAll('.ti').forEach(el => el.innerHTML = I(el.dataset.i));
  pickDefaultDay();
  const dr = LS.get('trip.draft', null);
  render();
  if (dr && dr.id) openExpense(dr, dr._new);
  sync();
  vaultFetch().then(() => { renderSync(); if (ui.tab === 'set' && !document.activeElement?.closest?.('#setv')) renderSet() });
})();
})();
