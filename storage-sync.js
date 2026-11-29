// Offline-first IndexedDB storage + 100% APK-compatible Supabase & GAS Cloud Sync

import { MmqaConstants, MmqaDefaults } from './models.js';

const IDB_NAME = 'mmqa_alrifai_pwa_v1';
const IDB_STORE = 'kv';
const LS_BRANDING = 'mmqa_alrifai_branding_v1';
const LS_CLOUD_CFG = 'mmqa_alrifai_cloud_cfg_v1';
const LS_SESSION = 'mmqa_alrifai_session_v1';

function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet(key) {
  try {
    const db = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem('idb_fallback_' + key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
}

export async function idbSet(key, value) {
  try {
    const db = await openIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try { localStorage.setItem('idb_fallback_' + key, JSON.stringify(value)); } catch {}
  }
}

export function loadBrandingCache() {
  try {
    const raw = localStorage.getItem(LS_BRANDING);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function saveBrandingCache(perm) {
  try {
    localStorage.setItem(LS_BRANDING, JSON.stringify({
      appThemeId: perm.appThemeId || 'emerald',
      customAppLogoBase64: perm.customAppLogoBase64 || '',
      customKopLogoBase64: perm.customKopLogoBase64 || '',
      customBackgroundBase64: perm.customBackgroundBase64 || '',
      backgroundPreset: perm.backgroundPreset || 'default',
      backgroundOverlayAlpha: Number(perm.backgroundOverlayAlpha) || 0.86
    }));
  } catch {}
}

export function getCloudConfig() {
  const winCfg = (window.MMQA_PWA_CONFIG || {});
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(LS_CLOUD_CFG) || '{}'); } catch {}
  return {
    supabaseUrl: String(saved.supabaseUrl || winCfg.supabaseUrl || '').trim().replace(/\/+$/, ''),
    supabaseAnonKey: String(saved.supabaseAnonKey || winCfg.supabaseAnonKey || '').trim(),
    syncMode: saved.syncMode || 'auto' // auto | supabase | gas | local
  };
}

export function saveCloudConfig(cfg) {
  try {
    localStorage.setItem(LS_CLOUD_CFG, JSON.stringify({
      supabaseUrl: String(cfg.supabaseUrl || '').trim().replace(/\/+$/, ''),
      supabaseAnonKey: String(cfg.supabaseAnonKey || '').trim(),
      syncMode: cfg.syncMode || 'auto'
    }));
  } catch {}
}

export function loadSavedSessionUserId() {
  try { return localStorage.getItem(LS_SESSION) || ''; } catch { return ''; }
}

export function saveSessionUserId(userId) {
  try {
    if (userId) localStorage.setItem(LS_SESSION, userId);
    else localStorage.removeItem(LS_SESSION);
  } catch {}
}

export function normalizeDatabase(raw) {
  const def = MmqaDefaults.createDefaultDatabase();
  if (!raw || typeof raw !== 'object') return def;
  const mergedAdmin = {
    menus: Array.isArray(raw.adminConfig?.menus) && raw.adminConfig.menus.length ? raw.adminConfig.menus : def.adminConfig.menus,
    submenus: { ...def.adminConfig.submenus, ...(raw.adminConfig?.submenus || {}) },
    anakSub: Array.isArray(raw.adminConfig?.anakSub) && raw.adminConfig.anakSub.length ? raw.adminConfig.anakSub : def.adminConfig.anakSub,
    permissions: { ...def.adminConfig.permissions, ...(raw.adminConfig?.permissions || {}) },
    passwordRule: { ...def.adminConfig.passwordRule, ...(raw.adminConfig?.passwordRule || {}) }
  };
  return {
    ...def,
    ...raw,
    gasUrl: raw.gasUrl || def.gasUrl,
    sheetId: raw.sheetId || def.sheetId,
    users: Array.isArray(raw.users) && raw.users.length ? raw.users : def.users,
    firqoh: Array.isArray(raw.firqoh) ? raw.firqoh : def.firqoh,
    santri: Array.isArray(raw.santri) ? raw.santri : def.santri,
    muallim: Array.isArray(raw.muallim) ? raw.muallim : def.muallim,
    dewanHarian: Array.isArray(raw.dewanHarian) ? raw.dewanHarian : def.dewanHarian,
    absensi: Array.isArray(raw.absensi) ? raw.absensi : def.absensi,
    materi: Array.isArray(raw.materi) ? raw.materi : def.materi,
    ujianMateri: Array.isArray(raw.ujianMateri) ? raw.ujianMateri : def.ujianMateri,
    ujianFormat: Array.isArray(raw.ujianFormat) ? raw.ujianFormat : def.ujianFormat,
    nilaiUjian: Array.isArray(raw.nilaiUjian) ? raw.nilaiUjian : def.nilaiUjian,
    keuangan: Array.isArray(raw.keuangan) ? raw.keuangan : def.keuangan,
    suratTemplates: Array.isArray(raw.suratTemplates) ? raw.suratTemplates : def.suratTemplates,
    suratArsip: Array.isArray(raw.suratArsip) ? raw.suratArsip : def.suratArsip,
    inventaris: Array.isArray(raw.inventaris) ? raw.inventaris : def.inventaris,
    personalia: Array.isArray(raw.personalia) ? raw.personalia : def.personalia,
    juknisDocs: Array.isArray(raw.juknisDocs) ? raw.juknisDocs : def.juknisDocs,
    jadwal: Array.isArray(raw.jadwal) ? raw.jadwal : def.jadwal,
    chatChannels: Array.isArray(raw.chatChannels) && raw.chatChannels.length ? raw.chatChannels : def.chatChannels,
    chatMessages: Array.isArray(raw.chatMessages) ? raw.chatMessages : def.chatMessages,
    adminConfig: mergedAdmin
  };
}

function supabaseHeaders(anonKey, extra = {}) {
  const h = { 'apikey': anonKey, 'Content-Type': 'application/json', ...extra };
  if (anonKey.startsWith('eyJ')) h['Authorization'] = `Bearer ${anonKey}`;
  return h;
}

export function isSupabaseConfigured() {
  const { supabaseUrl, supabaseAnonKey } = getCloudConfig();
  return supabaseUrl.startsWith('https://') &&
    !supabaseUrl.toLowerCase().includes('your-project-id') &&
    supabaseAnonKey.length > 10 &&
    !supabaseAnonKey.toUpperCase().includes('YOUR_SUPABASE_ANON_KEY');
}

function encodeCollectionsForRemote(db) {
  const out = {};
  for (const col of MmqaConstants.SHEET_NAMES) {
    if (col === 'adminConfig') {
      out[col] = [{ id: 'ADMIN_CONFIG', ...db.adminConfig }];
    } else {
      out[col] = Array.isArray(db[col]) ? db[col] : [];
    }
  }
  return out;
}

function mergeRemoteCollections(baseDb, grouped) {
  const next = { ...baseDb };
  for (const col of MmqaConstants.SHEET_NAMES) {
    const arr = grouped[col];
    if (!Array.isArray(arr) || arr.length === 0) continue;
    if (col === 'adminConfig') {
      const cfgObj = arr[0];
      if (cfgObj && typeof cfgObj === 'object') {
        const clean = { ...cfgObj };
        delete clean.id;
        // Handle Android MmqaJsonCodec format where menus/submenus/permissions might be JSON strings
        const parseMaybe = (v, fb) => {
          if (typeof v === 'string') { try { return JSON.parse(v); } catch { return fb; } }
          return v ?? fb;
        };
        next.adminConfig = {
          menus: parseMaybe(clean.menus, baseDb.adminConfig.menus),
          submenus: { ...baseDb.adminConfig.submenus, ...parseMaybe(clean.submenus, {}) },
          anakSub: parseMaybe(clean.anakSub, baseDb.adminConfig.anakSub),
          permissions: { ...baseDb.adminConfig.permissions, ...parseMaybe(clean.permissions, {}) },
          passwordRule: { ...baseDb.adminConfig.passwordRule, ...parseMaybe(clean.passwordRule, {}) }
        };
      }
    } else {
      next[col] = arr;
    }
  }
  return normalizeDatabase(next);
}

export const CloudSyncClient = {
  async fetchFromSupabase(baseDb) {
    const { supabaseUrl, supabaseAnonKey } = getCloudConfig();
    if (!isSupabaseConfigured()) throw new Error('Supabase belum dikonfigurasi.');
    const resp = await fetch(`${supabaseUrl}/rest/v1/mmqa_records?select=collection,id,payload,updated_at`, {
      headers: supabaseHeaders(supabaseAnonKey)
    });
    if (!resp.ok) throw new Error(`Supabase GET error ${resp.status}`);
    const rows = await resp.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      return { db: baseDb, count: 0, source: 'Supabase (Kosong)' };
    }
    const grouped = {};
    for (const r of rows) {
      if (!r || !r.collection || !r.payload) continue;
      if (!grouped[r.collection]) grouped[r.collection] = [];
      grouped[r.collection].push(r.payload);
    }
    const merged = mergeRemoteCollections(baseDb, grouped);
    merged.lastSync = `${MmqaConstants.todayStr()} ${MmqaConstants.nowTimeHm()}`;
    merged.pendingSync = false;
    return { db: merged, count: rows.length, source: 'Supabase' };
  },

  async pushMutationsToSupabase(db, mutations, actor) {
    const { supabaseUrl, supabaseAnonKey } = getCloudConfig();
    if (!isSupabaseConfigured()) throw new Error('Supabase belum dikonfigurasi.');
    if (!mutations.length) return 0;
    const cols = encodeCollectionsForRemote(db);
    const nowIso = new Date().toISOString();
    const rowsToUpsert = [];
    const deletes = [];

    for (const m of mutations) {
      if (m.op === 'delete') {
        deletes.push(m);
      } else {
        const arr = cols[m.collection] || [];
        const item = m.collection === 'adminConfig'
          ? arr[0]
          : arr.find((x) => x.id === m.itemId);
        if (item) {
          rowsToUpsert.push({
            collection: m.collection,
            id: item.id || m.itemId,
            payload: item,
            updated_by: actor,
            updated_at: nowIso
          });
        }
      }
    }

    if (rowsToUpsert.length > 0) {
      const resp = await fetch(`${supabaseUrl}/rest/v1/mmqa_records?on_conflict=collection,id`, {
        method: 'POST',
        headers: supabaseHeaders(supabaseAnonKey, { 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify(rowsToUpsert)
      });
      if (!resp.ok) throw new Error(`Supabase UPSERT error ${resp.status}`);
    }

    for (const d of deletes) {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/mmqa_records?collection=eq.${encodeURIComponent(d.collection)}&id=eq.${encodeURIComponent(d.itemId)}`,
        { method: 'DELETE', headers: supabaseHeaders(supabaseAnonKey, { 'Prefer': 'return=minimal' }) }
      );
      if (!resp.ok) throw new Error(`Supabase DELETE error ${resp.status}`);
    }
    return rowsToUpsert.length + deletes.length;
  },

  async pushAllToSupabase(db, actor) {
    const { supabaseUrl, supabaseAnonKey } = getCloudConfig();
    if (!isSupabaseConfigured()) throw new Error('Supabase belum dikonfigurasi.');
    const cols = encodeCollectionsForRemote(db);
    const nowIso = new Date().toISOString();
    const rows = [];
    for (const [col, arr] of Object.entries(cols)) {
      arr.forEach((item, idx) => {
        rows.push({
          collection: col,
          id: item.id || `${col}_${idx}`,
          payload: item,
          updated_by: actor,
          updated_at: nowIso
        });
      });
    }
    if (!rows.length) return 0;
    const resp = await fetch(`${supabaseUrl}/rest/v1/mmqa_records?on_conflict=collection,id`, {
      method: 'POST',
      headers: supabaseHeaders(supabaseAnonKey, { 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify(rows)
    });
    if (!resp.ok) throw new Error(`Supabase PushAll error ${resp.status}`);
    return rows.length;
  },

  async fetchFromGas(baseDb) {
    const gasUrl = (baseDb.gasUrl || MmqaConstants.DEFAULT_GAS_WEBAPP_URL).trim();
    const sheetId = (baseDb.sheetId || MmqaConstants.GOOGLE_SHEET_ID).trim();
    if (!gasUrl.startsWith('https://')) throw new Error('URL GAS harus HTTPS.');
    const sep = gasUrl.includes('?') ? '&' : '?';
    const resp = await fetch(`${gasUrl}${sep}action=getAllData&sheetId=${encodeURIComponent(sheetId)}&_t=${Date.now()}`);
    if (!resp.ok) throw new Error(`GAS HTTP ${resp.status}`);
    const json = await resp.json();
    if (json.status !== 'success' || !json.data) throw new Error(json.message || 'Respons GAS tidak valid');
    const merged = mergeRemoteCollections(baseDb, json.data);
    merged.lastSync = `${MmqaConstants.todayStr()} ${MmqaConstants.nowTimeHm()}`;
    merged.pendingSync = false;
    return { db: merged, source: 'Google Sheets (GAS)' };
  },

  async pushAllToGas(db, actor) {
    const gasUrl = (db.gasUrl || MmqaConstants.DEFAULT_GAS_WEBAPP_URL).trim();
    const sheetId = (db.sheetId || MmqaConstants.GOOGLE_SHEET_ID).trim();
    if (!gasUrl.startsWith('https://')) throw new Error('URL GAS harus HTTPS.');
    const payload = encodeCollectionsForRemote(db);
    const resp = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'syncAll', sheetId, actor, data: payload })
    });
    if (!resp.ok) throw new Error(`GAS Push HTTP ${resp.status}`);
    return true;
  }
};
