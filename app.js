// Main PWA Controller for MMQA Al-Rifai (100% feature parity with Android APK)

import {
  AttendancePeriodHelper,
  AttendanceTimeEvaluator,
  GenderFilterHelper,
  MmqaBarcodeEngine,
  MmqaConstants,
  MmqaDefaults,
  MmqaThemePresets
} from './models.js';
import {
  CloudSyncClient,
  getCloudConfig,
  idbGet,
  idbSet,
  isSupabaseConfigured,
  loadBrandingCache,
  loadSavedSessionUserId,
  normalizeDatabase,
  saveBrandingCache,
  saveCloudConfig,
  saveSessionUserId
} from './storage-sync.js';
import { openWhatsApp, PdfHtmlSanitizer, resolveActiveAppLogoSrc } from './pdf-export.js';
import {
  exportCorePdf,
  renderAbsensiScreen,
  renderDashboardScreen,
  renderJadwalScreen,
  renderJuknisScreen,
  renderLoginScreen,
  shareCoreWa
} from './screens-core.js';
import {
  exportAcademicData,
  renderInventarisScreen,
  renderKeuanganScreen,
  renderMateriScreen,
  renderSuratScreen,
  renderUjianScreen
} from './screens-academic.js';
import {
  exportPeopleData,
  renderAdminScreen,
  renderChatScreen,
  renderIndukScreen,
  renderPersonaliaScreen
} from './screens-people-admin.js';

const esc = PdfHtmlSanitizer.esc;

const state = {
  db: MmqaDefaults.createDefaultDatabase(),
  currentUserId: '',
  activeMenu: 'dashboard',
  activeSubmenu: { absensi: 'santri', ujian: 'peserta', keuangan: 'kas', surat: 'buat', induk: 'santri' },
  adminTab: 'tampilan',
  genderFilter: 'ALL',
  dashboardPeriod: 'BULANAN',
  dashboardRefDate: MmqaConstants.todayStr(),
  absTanggal: MmqaConstants.todayStr(),
  absSesi: 'Pagi',
  absFirqoh: 'ALL',
  materiFirqoh: 'ALL',
  indukSearch: '',
  activeChannelId: 'CHN-UMUM',
  drawerOpen: false,
  syncStatus: 'idle', // idle | syncing | synced | offline | error
  installPromptEvent: null,
  activeCameraStream: null,
  suratDraft: {
    kodeSurat: 'A',
    nomorSurat: `002/A/MMQA-AR2/${new Date().getFullYear()}`,
    tanggal: MmqaConstants.todayStr(),
    kotaTanggal: 'Malang',
    lampiran: '-',
    perihal: 'Undangan Rapat Koordinasi Majelis',
    tujuan: 'Yth. Seluruh Mu’allim Firqoh MMQA Al-Rifai',
    isi: "Assalamu’alaikum Warahmatullahi Wabarakatuh.\nDengan memohon rahmat dan ridho Allah SWT, mengharap kehadiran Bapak/Ustadz pada rapat evaluasi KBM di Majelis Utama MMQA Al-Rifai.\nWassalamu’alaikum Warahmatullahi Wabarakatuh.",
    kopBaris1: "MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI",
    kopBaris2: 'MMQA AL-RIFAI (AR2)',
    kopBaris3: 'Sekretariat Dewan Harian Majelis • Sistem Administrasi Terpadu',
    penandatangan: 'Ust. H. Ahmad Fauzi, M.Pd',
    jabatanPenandatangan: 'Ketua Dewan Harian MMQA',
    sekretaris: 'Ust. Muhammad Ridwan',
    jabatanSekretaris: 'Sekretaris Umum MMQA',
    tampilkanSekretaris: true
  }
};

function currentUser() {
  return state.db.users.find((u) => u.id === state.currentUserId) || null;
}

function canMenu(menuId) {
  const u = currentUser();
  if (!u) return false;
  if (u.username === 'admin') return true;
  if ((u.deniedMenus || []).includes(menuId)) return false;
  const m = state.db.adminConfig.menus.find((x) => x.id === menuId);
  return !!(m && m.enabled && MmqaConstants.matchesRoleAccess(m.roles, u.role));
}

function canSubmenu(menuId, subId) {
  const u = currentUser();
  if (!u) return false;
  if (u.username === 'admin') return true;
  if ((u.deniedSubmenus || []).includes(`${menuId}:${subId}`)) return false;
  const arr = state.db.adminConfig.submenus[menuId] || [];
  const s = arr.find((x) => x.id === subId);
  return !!(s && s.enabled && MmqaConstants.matchesRoleAccess(s.roles || 'all', u.role));
}

function canAnak(anakId) {
  const u = currentUser();
  if (!u) return false;
  if (u.username === 'admin') return true;
  if ((u.deniedAnakSub || []).includes(anakId)) return false;
  const a = state.db.adminConfig.anakSub.find((x) => x.id === anakId);
  if (!a) return true;
  return !!(a.enabled && MmqaConstants.matchesRoleAccess(a.roles || 'all', u.role));
}

function toast(message, isError = false) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${isError ? 'error' : ''}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function applyBrandingToDom() {
  const perm = state.db.adminConfig.permissions || {};
  const themeId = perm.appThemeId || 'emerald';
  const preset = MmqaThemePresets.find((t) => t.id === themeId) || MmqaThemePresets[0];
  document.body.setAttribute('data-theme', preset.id);
  const metaTheme = document.getElementById('meta-theme-color');
  if (metaTheme) metaTheme.setAttribute('content', preset.themeColor);

  const customBg = (perm.customBackgroundBase64 || '').trim();
  const bgImg = document.getElementById('bg-custom-img');
  if (customBg) {
    document.body.setAttribute('data-bg', 'custom');
    document.body.style.setProperty('--bg-veil-alpha', String(Number(perm.backgroundOverlayAlpha) || 0.86));
    if (bgImg) bgImg.style.backgroundImage = `url("${customBg}")`;
  } else {
    document.body.setAttribute('data-bg', perm.backgroundPreset || 'default');
    if (bgImg) bgImg.style.backgroundImage = '';
  }

  const splashLogo = document.getElementById('splash-logo-img');
  if (splashLogo) splashLogo.src = resolveActiveAppLogoSrc(state.db);
  saveBrandingCache(perm);
}

async function persistAndSync(mutations = []) {
  await idbSet('mmqa_db', state.db);
  applyBrandingToDom();
  const cfg = getCloudConfig();
  if (cfg.syncMode === 'local' || !navigator.onLine) {
    state.syncStatus = 'offline';
    return;
  }
  const actor = currentUser()?.name || 'MMQA Al-Rifai PWA';
  if ((cfg.syncMode === 'auto' || cfg.syncMode === 'supabase') && isSupabaseConfigured() && mutations.length) {
    state.syncStatus = 'syncing';
    try {
      await CloudSyncClient.pushMutationsToSupabase(state.db, mutations, actor);
      state.db.lastSync = `${MmqaConstants.todayStr()} ${MmqaConstants.nowTimeHm()}`;
      state.syncStatus = 'synced';
      await idbSet('mmqa_db', state.db);
    } catch {
      state.syncStatus = 'error';
    }
  }
}

async function syncFromCloud(showMsg = true) {
  const cfg = getCloudConfig();
  if (cfg.syncMode === 'local') {
    if (showMsg) toast('Mode Lokal aktif — ubah di Kontrol Admin untuk sinkronisasi Cloud.');
    return;
  }
  if (!navigator.onLine) {
    state.syncStatus = 'offline';
    if (showMsg) toast('Perangkat sedang offline. Data tetap tersimpan lokal.', true);
    render();
    return;
  }
  state.syncStatus = 'syncing';
  render();
  try {
    let res;
    if ((cfg.syncMode === 'auto' || cfg.syncMode === 'supabase') && isSupabaseConfigured()) {
      res = await CloudSyncClient.fetchFromSupabase(state.db);
    } else {
      res = await CloudSyncClient.fetchFromGas(state.db);
    }
    state.db = res.db;
    state.syncStatus = 'synced';
    await idbSet('mmqa_db', state.db);
    applyBrandingToDom();
    if (showMsg) toast(`Sinkronisasi berhasil via ${res.source}!`);
  } catch (err) {
    state.syncStatus = 'error';
    if (showMsg) toast(`Sinkronisasi gagal: ${err.message}`, true);
  }
  render();
}

function closeModal() {
  stopCameraScanner();
  const root = document.getElementById('modal-root');
  if (root) {
    root.classList.add('hidden');
    root.innerHTML = '';
  }
}

function openModal(title, innerHtml) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-card">
      <div class="row-between" style="margin-bottom:12px;">
        <strong style="font-size:16px;">${esc(title)}</strong>
        <button type="button" class="icon-btn" style="width:34px;height:34px;" data-action="close-modal" aria-label="Tutup">✕</button>
      </div>
      ${innerHtml}
    </div>`;
  root.classList.remove('hidden');
}

function stopCameraScanner() {
  if (state.activeCameraStream) {
    state.activeCameraStream.getTracks().forEach((t) => t.stop());
    state.activeCameraStream = null;
  }
}

function processScannedIdentity(rawCode, viaLabel = 'Scan QR/Barcode') {
  const hit = MmqaBarcodeEngine.resolveScannedCode(state.db, rawCode);
  if (!hit) {
    toast(`Kode/NFC "${rawCode}" tidak terdaftar di Data Induk.`, true);
    return false;
  }
  const tgl = state.absTanggal || MmqaConstants.todayStr();
  const sesi = state.absSesi || 'Pagi';
  const nowHms = MmqaConstants.nowTimeHms();
  const cutoff = AttendanceTimeEvaluator.defaultCutoffForSession(sesi, state.db.adminConfig.permissions);
  const timing = AttendanceTimeEvaluator.evaluateScanTiming(nowHms, cutoff, 'Hadir');

  const existingIdx = state.db.absensi.findIndex((a) => a.tanggal === tgl && a.sesi === sesi && a.tipe === hit.tipe && a.targetId === hit.targetId);
  const rec = {
    id: existingIdx >= 0 ? state.db.absensi[existingIdx].id : MmqaConstants.uid('ABS'),
    tanggal: tgl, sesi, tipe: hit.tipe, targetId: hit.targetId, firqohId: hit.firqohId || '',
    status: 'Hadir', catatan: timing.terlambat ? `Terlambat ${timing.menitTelat} menit` : '',
    waktuScan: nowHms, metode: viaLabel, terlambat: timing.terlambat, menitTelat: timing.menitTelat,
    batasWaktu: cutoff, petugasScan: currentUser()?.name || 'PWA'
  };
  if (existingIdx >= 0) state.db.absensi[existingIdx] = rec;
  else state.db.absensi.push(rec);

  persistAndSync([{ collection: 'absensi', itemId: rec.id, op: 'upsert' }]);
  toast(`✅ ${hit.nama} tercatat HADIR${timing.terlambat ? ` (Telat ${timing.menitTelat}m)` : ''} via ${viaLabel}`);
  render();
  return true;
}

async function openScannerModal() {
  const nfcSupported = 'NDEFReader' in window;
  openModal('📷 Scan Barcode / QR & Web NFC', `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <video id="scanner-video" class="scanner-video" playsinline muted></video>
      <div id="scanner-status" class="pill pill-sky">Arahkan kamera ke Barcode/QR atau masukkan kode manual di bawah.</div>
      <form id="manual-scan-form" class="row">
        <input class="input" name="code" placeholder="Masukkan kode MMQA|SNT|..., NIS, atau UID NFC" required />
        <button type="submit" class="btn btn-primary btn-sm">Catat Hadir</button>
      </form>
      <div class="row">
        ${nfcSupported ? `<button type="button" class="btn btn-accent btn-sm" id="btn-start-web-nfc">📡 Aktifkan Baca NFC (Chrome Android)</button>` : '<span class="pill pill-amber">Web NFC tersedia di Chrome Android (HTTPS)</span>'}
      </div>
    </div>`);

  const video = document.getElementById('scanner-video');
  const statusEl = document.getElementById('scanner-status');
  try {
    if (navigator.mediaDevices?.getUserMedia) {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      state.activeCameraStream = stream;
      video.srcObject = stream;
      await video.play();
      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
        let locked = false;
        const tick = async () => {
          if (!state.activeCameraStream || !video.isConnected) return;
          try {
            const codes = await detector.detect(video);
            if (codes.length && !locked) {
              locked = true;
              const val = codes[0].rawValue;
              if (statusEl) statusEl.textContent = `Terdeteksi: ${val}`;
              processScannedIdentity(val, 'Scan Kamera PWA');
              setTimeout(() => { locked = false; }, 1800);
            }
          } catch {}
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else if (statusEl) {
        statusEl.textContent = 'Kamera aktif. Gunakan input manual / USB scanner jika browser belum mendukung BarcodeDetector.';
      }
    }
  } catch {
    if (statusEl) statusEl.textContent = 'Kamera tidak tersedia/ditolak. Gunakan input kode manual atau Web NFC.';
  }

  const nfcBtn = document.getElementById('btn-start-web-nfc');
  if (nfcBtn && 'NDEFReader' in window) {
    nfcBtn.onclick = async () => {
      try {
        const ndef = new window.NDEFReader();
        await ndef.scan();
        if (statusEl) statusEl.textContent = '📡 Web NFC aktif! Tempelkan kartu NFC ke belakang HP...';
        ndef.onreading = (ev) => {
          const serial = ev.serialNumber || '';
          if (serial) processScannedIdentity(serial, 'Web NFC PWA');
        };
      } catch (e) {
        toast(`Gagal mengaktifkan Web NFC: ${e.message}`, true);
      }
    };
  }
}

function readImageAsCompressedDataUrl(file, maxDim = 640, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function renderActiveMenuBody(ctx) {
  switch (state.activeMenu) {
    case 'dashboard': return renderDashboardScreen(ctx);
    case 'absensi': return renderAbsensiScreen(ctx);
    case 'jadwal': return renderJadwalScreen(ctx);
    case 'juknis': return renderJuknisScreen(ctx);
    case 'materi': return renderMateriScreen(ctx);
    case 'ujian': return renderUjianScreen(ctx);
    case 'keuangan': return renderKeuanganScreen(ctx);
    case 'surat': return renderSuratScreen(ctx);
    case 'inventaris': return renderInventarisScreen(ctx);
    case 'induk': return renderIndukScreen(ctx);
    case 'personalia': return renderPersonaliaScreen(ctx);
    case 'chat': return renderChatScreen(ctx);
    case 'admin': return renderAdminScreen(ctx);
    default: return renderDashboardScreen(ctx);
  }
}

function render() {
  const root = document.getElementById('app-root');
  if (!root) return;
  const user = currentUser();
  const ctx = { db: state.db, state, currentUser: user, canMenu, canSubmenu, canAnak };

  if (!user) {
    root.innerHTML = renderLoginScreen(ctx);
    return;
  }

  const allowedMenus = [...state.db.adminConfig.menus]
    .filter((m) => canMenu(m.id))
    .sort((a, b) => (a.order || 99) - (b.order || 99));
  if (!allowedMenus.some((m) => m.id === state.activeMenu) && allowedMenus.length) {
    state.activeMenu = allowedMenus[0].id;
  }
  const activeMenuObj = allowedMenus.find((m) => m.id === state.activeMenu) || { label: 'MMQA Al-Rifai', icon: '📊' };
  const logoSrc = resolveActiveAppLogoSrc(state.db);
  const syncDotClass = state.syncStatus === 'error' ? 'err' : (state.syncStatus === 'offline' || state.syncStatus === 'syncing') ? 'warn' : '';
  const bottomMenus = allowedMenus.slice(0, 5);

  root.innerHTML = `
  <div class="shell">
    ${state.drawerOpen ? '<div class="sidebar-backdrop" data-action="close-drawer"></div>' : ''}
    <aside class="sidebar ${state.drawerOpen ? 'open' : ''}">
      <div class="sidebar-brand">
        <img src="${logoSrc}" alt="Logo MMQA Al-Rifai" />
        <div style="min-width:0;">
          <div style="font-size:14.5px;font-weight:900;letter-spacing:0.4px;">MMQA Al-Rifai</div>
          <div style="font-size:10.5px;opacity:0.8;">Madrasah Murottil Al-Qur'an</div>
        </div>
      </div>
      <nav class="sidebar-nav" aria-label="Menu Utama">
        ${allowedMenus.map((m) => `
          <button type="button" class="nav-item ${state.activeMenu === m.id ? 'active' : ''}" data-action="nav" data-menu="${esc(m.id)}">
            <span>${m.icon}</span><span>${esc(m.label)}</span>
          </button>`).join('')}
      </nav>
      <div style="border-top:1px solid rgba(255,255,255,0.14);padding-top:10px;display:flex;flex-direction:column;gap:6px;">
        <div style="font-size:11.5px;opacity:0.9;"><strong>${esc(user.name)}</strong><br/><span style="opacity:0.75;">${esc(user.jabatan)}</span></div>
        ${state.installPromptEvent ? `<button type="button" class="btn btn-accent btn-sm" data-action="install-pwa">📲 Pasang PWA</button>` : ''}
        <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.16);color:#fff;" data-action="modal-profile">👤 Profil & Password</button>
        <button type="button" class="btn btn-danger btn-sm" data-action="logout">🚪 Ganti Akun</button>
      </div>
    </aside>

    <div class="main-area">
      <header class="topbar">
        <button type="button" class="icon-btn btn-drawer-toggle" data-action="open-drawer" aria-label="Buka Menu">☰</button>
        <div class="topbar-titles">
          <div class="topbar-title">${activeMenuObj.icon} ${esc(activeMenuObj.label)}</div>
          <div class="topbar-sub">MMQA Al-Rifai • Madrasah Murottil Al-Qur'an Al-Rifai</div>
        </div>
        <div class="topbar-actions">
          <button type="button" class="icon-btn" data-action="open-theme-quick" title="Ganti Tema Modern">🎨</button>
          <button type="button" class="icon-btn" data-action="sync-now" title="Sinkronisasi Cloud">🔄<span class="sync-dot ${syncDotClass}"></span></button>
          <button type="button" class="icon-btn" data-action="modal-profile" title="Profil Saya">👤</button>
        </div>
      </header>

      <main class="page-content">
        ${renderActiveMenuBody(ctx)}
      </main>

      <nav class="mobile-bottom-nav" aria-label="Navigasi Cepat">
        ${bottomMenus.map((m) => `
          <button type="button" class="bnav-btn ${state.activeMenu === m.id ? 'active' : ''}" data-action="nav" data-menu="${esc(m.id)}">
            <span style="font-size:18px;">${m.icon}</span>
            <span>${esc(m.label.split(' ')[0])}</span>
          </button>`).join('')}
      </nav>
    </div>
  </div>`;
}

// ============================================================================
// Global Event Delegation (Clicks, Forms, Inputs, File Uploads)
// ============================================================================
document.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const act = btn.dataset.action;
  const id = btn.dataset.id || '';
  const val = btn.dataset.val || '';
  const ctx = { db: state.db, state, currentUser: currentUser(), canMenu, canSubmenu, canAnak };

  if (act === 'close-modal') { closeModal(); return; }
  if (act === 'open-drawer') { state.drawerOpen = true; render(); return; }
  if (act === 'close-drawer') { state.drawerOpen = false; render(); return; }
  if (act === 'nav') { state.activeMenu = btn.dataset.menu; state.drawerOpen = false; render(); return; }
  if (act === 'set-sub') { state.activeSubmenu[btn.dataset.menu] = btn.dataset.sub; render(); return; }
  if (act === 'set-admin-tab') { state.adminTab = val; render(); return; }
  if (act === 'set-gender') { state.genderFilter = val; render(); return; }
  if (act === 'set-period') { state.dashboardPeriod = val; render(); return; }
  if (act === 'shift-period') { state.dashboardRefDate = AttendancePeriodHelper.shiftReferenceDate(state.dashboardPeriod, state.dashboardRefDate, Number(val)); render(); return; }
  if (act === 'set-materi-firqoh') { state.materiFirqoh = val; render(); return; }
  if (act === 'set-channel') { state.activeChannelId = id; render(); return; }
  if (act === 'sync-now') { await syncFromCloud(true); return; }

  if (act === 'install-pwa' && state.installPromptEvent) {
    state.installPromptEvent.prompt();
    await state.installPromptEvent.userChoice;
    state.installPromptEvent = null;
    render();
    return;
  }

  if (act === 'logout') {
    state.currentUserId = '';
    saveSessionUserId('');
    state.drawerOpen = false;
    toast('Berhasil keluar sesi.');
    render();
    return;
  }

  if (act === 'open-theme-quick') {
    const activeId = state.db.adminConfig.permissions.appThemeId || 'emerald';
    openModal('🎨 Pilih Tema Modern', `
      <div class="grid-2">
        ${MmqaThemePresets.map((t) => `
          <button type="button" class="theme-swatch-card ${activeId === t.id ? 'active' : ''}" data-action="set-theme" data-val="${t.id}">
            <div class="swatch-dots">${t.dots.map((c) => `<span class="swatch-dot" style="background:${c};"></span>`).join('')}</div>
            <div style="font-weight:900;font-size:13px;color:var(--text-primary);">${esc(t.name)}</div>
            <div style="font-size:11px;color:var(--text-secondary);">${esc(t.subtitle)}</div>
          </button>`).join('')}
      </div>
      <div style="margin-top:12px;text-align:right;">
        <button type="button" class="btn btn-soft btn-sm" data-action="open-branding-admin">⚙️ Atur Logo, Kop & Background</button>
      </div>`);
    return;
  }
  if (act === 'open-branding-admin') {
    closeModal();
    if (canMenu('admin')) { state.activeMenu = 'admin'; state.adminTab = 'tampilan'; render(); }
    else toast('Pengaturan logo & background hanya dapat diubah oleh Admin.', true);
    return;
  }
  if (act === 'set-theme') {
    state.db.adminConfig.permissions.appThemeId = val;
    await persistAndSync([{ collection: 'adminConfig', itemId: 'ADMIN_CONFIG', op: 'upsert' }]);
    toast(`Tema diubah ke ${MmqaThemePresets.find((t) => t.id === val)?.name || val}`);
    closeModal();
    render();
    return;
  }
  if (act === 'set-bg-preset') {
    state.db.adminConfig.permissions.customBackgroundBase64 = '';
    state.db.adminConfig.permissions.backgroundPreset = val;
    await persistAndSync([{ collection: 'adminConfig', itemId: 'ADMIN_CONFIG', op: 'upsert' }]);
    toast('Preset background diperbarui!');
    render();
    return;
  }
  if (act === 'reset-brand') {
    const p = state.db.adminConfig.permissions;
    if (val === 'appLogo') p.customAppLogoBase64 = '';
    if (val === 'kopLogo') p.customKopLogoBase64 = '';
    if (val === 'background') { p.customBackgroundBase64 = ''; p.backgroundPreset = 'default'; }
    await persistAndSync([{ collection: 'adminConfig', itemId: 'ADMIN_CONFIG', op: 'upsert' }]);
    toast('Dikembalikan ke tampilan default.');
    render();
    return;
  }

  // Absensi actions
  if (act === 'mark-absensi') {
    const tipe = btn.dataset.tipe;
    const status = btn.dataset.status;
    const firqohId = btn.dataset.firqoh || '';
    const tgl = state.absTanggal;
    const sesi = state.absSesi;
    const idx = state.db.absensi.findIndex((a) => a.tanggal === tgl && a.sesi === sesi && a.tipe === tipe && a.targetId === id);
    const rec = {
      id: idx >= 0 ? state.db.absensi[idx].id : MmqaConstants.uid('ABS'),
      tanggal: tgl, sesi, tipe, targetId: id, firqohId, status, catatan: '', metode: 'Input Manual'
    };
    if (idx >= 0) state.db.absensi[idx] = { ...state.db.absensi[idx], ...rec };
    else state.db.absensi.push(rec);
    await persistAndSync([{ collection: 'absensi', itemId: rec.id, op: 'upsert' }]);
    render();
    return;
  }
  if (act === 'abs-mark-all') {
    const tgl = state.absTanggal;
    const sesi = state.absSesi;
    const fId = state.absFirqoh;
    const gFilter = state.genderFilter;
    const targets = state.db.santri.filter((s) => (fId === 'ALL' || s.firqohId === fId) && GenderFilterHelper.matchesPerson(s.jenisKelamin, gFilter));
    const muts = [];
    for (const s of targets) {
      const idx = state.db.absensi.findIndex((a) => a.tanggal === tgl && a.sesi === sesi && a.tipe === 'santri' && a.targetId === s.id);
      const rec = { id: idx >= 0 ? state.db.absensi[idx].id : MmqaConstants.uid('ABS'), tanggal: tgl, sesi, tipe: 'santri', targetId: s.id, firqohId: s.firqohId, status: 'Hadir', catatan: '', metode: 'Input Massal' };
      if (idx >= 0) state.db.absensi[idx] = { ...state.db.absensi[idx], ...rec };
      else state.db.absensi.push(rec);
      muts.push({ collection: 'absensi', itemId: rec.id, op: 'upsert' });
    }
    await persistAndSync(muts);
    toast(`✅ ${targets.length} santri ditandai Hadir.`);
    render();
    return;
  }
  if (act === 'open-scanner') { await openScannerModal(); return; }

  // PDF & WA exports
  if (['pdf-problem-santri', 'pdf-absensi', 'pdf-jadwal', 'pdf-juknis', 'print-barcode-cards'].includes(act)) { exportCorePdf(act, ctx, id); return; }
  if (['wa-jadwal', 'wa-absensi', 'wa-problem-santri'].includes(act)) { shareCoreWa(act, ctx); return; }
  if (act === 'wa-wali-problem') {
    const s = state.db.santri.find((x) => x.id === id);
    if (s) openWhatsApp(`Assalamu'alaikum Wr. Wb. Yth. ${s.wali}, kami menginformasikan laporan kehadiran ananda *${s.nama}* di *MMQA Al-Rifai*: ${btn.dataset.reason || ''}. Mohon kerja sama pembinaannya.`, s.hpWali);
    return;
  }
  if (['pdf-materi', 'pdf-ujian', 'csv-ujian', 'pdf-kas', 'csv-kas', 'pdf-syahriah', 'print-surat-draft', 'print-surat-arsip', 'pdf-inv', 'csv-inv'].includes(act)) { exportAcademicData(act, ctx, id); return; }
  if (['pdf-induk-santri', 'pdf-barcode-santri', 'pdf-induk-muallim', 'pdf-induk-dewan', 'pdf-mading', 'pdf-personalia', 'wa-personalia'].includes(act)) { exportPeopleData(act, ctx, id); return; }

  // Quick toggles & deletes
  if (act === 'inc-materi') {
    const m = state.db.materi.find((x) => x.id === id);
    if (m) { m.progress = Math.min(100, (Number(m.progress) || 0) + 10); await persistAndSync([{ collection: 'materi', itemId: m.id, op: 'upsert' }]); render(); }
    return;
  }
  if (act === 'toggle-peserta-ujian') {
    const s = state.db.santri.find((x) => x.id === id);
    if (s) { s.pesertaUjian = !s.pesertaUjian; await persistAndSync([{ collection: 'santri', itemId: s.id, op: 'upsert' }]); render(); }
    return;
  }
  if (act === 'toggle-syahriah') {
    const s = state.db.santri.find((x) => x.id === id);
    if (s) {
      const nextLunas = s.statusSyahriah !== 'Lunas';
      s.statusSyahriah = nextLunas ? 'Lunas' : 'Belum Lunas';
      const muts = [{ collection: 'santri', itemId: s.id, op: 'upsert' }];
      if (nextLunas) {
        const k = { id: MmqaConstants.uid('KEU'), tanggal: MmqaConstants.todayStr(), jenis: 'pemasukan', kategori: 'Syahriah Santri', nominal: Number(state.db.adminConfig.permissions.syahriahNominal) || 150000, keterangan: `Syahriah ${s.nama}`, pencatat: currentUser()?.name || 'Bendahara' };
        state.db.keuangan.unshift(k);
        muts.push({ collection: 'keuangan', itemId: k.id, op: 'upsert' });
      }
      await persistAndSync(muts);
      toast(`Syahriah ${s.nama}: ${s.statusSyahriah}`);
      render();
    }
    return;
  }
  if (act === 'share-ujian-chat' || act === 'share-kas-chat') {
    const u = currentUser();
    let text = '';
    if (act === 'share-ujian-chat') {
      const total = state.db.santri.filter((s) => s.pesertaUjian).length;
      const done = state.db.nilaiUjian.length;
      const avg = done ? (state.db.nilaiUjian.reduce((a, n) => a + (Number(n.nilaiAkhir) || 0), 0) / done).toFixed(1) : '0.0';
      text = `📊 *REKAPAN HASIL UJIAN MMQA AL-RIFAI*\n• Peserta: ${total} Santri\n• Sudah Dinilai: ${done}\n• Rata-Rata: ${avg}`;
    } else {
      const masuk = state.db.keuangan.filter((k) => k.jenis === 'pemasukan').reduce((a, b) => a + (Number(b.nominal) || 0), 0);
      const keluar = state.db.keuangan.filter((k) => k.jenis === 'pengeluaran').reduce((a, b) => a + (Number(b.nominal) || 0), 0);
      text = `💰 *LAPORAN KAS MMQA AL-RIFAI*\n• Pemasukan: ${MmqaConstants.formatRupiah(masuk)}\n• Pengeluaran: ${MmqaConstants.formatRupiah(keluar)}\n• Saldo Akhir: ${MmqaConstants.formatRupiah(masuk - keluar)}`;
    }
    const msg = { id: MmqaConstants.uid('MSG'), channelId: state.db.chatChannels[0]?.id || 'CHN-UMUM', senderId: u.id, senderName: u.name, senderRole: u.jabatan, text, time: MmqaConstants.nowTimeHm(), replyTo: null, reactions: {}, pinned: false };
    state.db.chatMessages.push(msg);
    await persistAndSync([{ collection: 'chatMessages', itemId: msg.id, op: 'upsert' }]);
    toast('Ringkasan dikirim ke Grup Chat Majelis!');
    return;
  }
  if (act === 'apply-surat-tpl') {
    const t = state.db.suratTemplates.find((x) => x.id === id);
    if (t) {
      state.suratDraft = {
        ...state.suratDraft,
        kodeSurat: t.kodeSurat, perihal: t.perihalDefault, isi: t.isiDefault,
        tujuan: t.tujuanDefault, lampiran: t.lampiranDefault || '-', kotaTanggal: t.kotaDefault || 'Malang',
        kopBaris1: t.kopBaris1 || "MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI",
        kopBaris2: t.kopBaris2 || 'MMQA AL-RIFAI (AR2)', kopBaris3: t.kopBaris3 || 'Sekretariat Dewan Harian Majelis',
        penandatangan: t.penandatanganDefault || state.suratDraft.penandatangan,
        jabatanPenandatangan: t.jabatanDefault || state.suratDraft.jabatanPenandatangan
      };
      state.activeSubmenu.surat = 'buat';
      toast(`Template "${t.nama}" diterapkan.`);
      render();
    }
    return;
  }
  if (act === 'save-surat-arsip') {
    const item = { id: MmqaConstants.uid('SRT'), ...state.suratDraft };
    state.db.suratArsip.unshift(item);
    await persistAndSync([{ collection: 'suratArsip', itemId: item.id, op: 'upsert' }]);
    toast('Surat disimpan ke Arsip Resmi!');
    render();
    return;
  }
  if (act === 'set-juknis-acuan') {
    state.db.juknisDocs.forEach((d) => { d.isAcuanAturan = d.id === id; });
    await persistAndSync(state.db.juknisDocs.map((d) => ({ collection: 'juknisDocs', itemId: d.id, op: 'upsert' })));
    toast('Acuan aturan pelanggaran Juknis diperbarui!');
    render();
    return;
  }

  // Delete handlers
  const delMap = {
    'del-jadwal': 'jadwal', 'del-juknis': 'juknisDocs', 'del-materi': 'materi',
    'del-ujian-materi': 'ujianMateri', 'del-rubrik': 'ujianFormat', 'del-kas': 'keuangan',
    'del-surat-arsip': 'suratArsip', 'del-inv': 'inventaris', 'del-santri': 'santri',
    'del-muallim': 'muallim', 'del-dewan': 'dewanHarian', 'del-firqoh': 'firqoh',
    'del-personalia': 'personalia', 'del-msg': 'chatMessages', 'del-user': 'users'
  };
  if (delMap[act]) {
    const col = delMap[act];
    state.db[col] = state.db[col].filter((x) => x.id !== id);
    await persistAndSync([{ collection: col, itemId: id, op: 'delete' }]);
    toast('Data berhasil dihapus.');
    render();
    return;
  }

  // Chat quick actions
  if (act === 'react-msg') {
    const m = state.db.chatMessages.find((x) => x.id === id);
    if (m) { m.reactions = { ...(m.reactions || {}), '👍': ((m.reactions || {})['👍'] || 0) + 1 }; await persistAndSync([{ collection: 'chatMessages', itemId: m.id, op: 'upsert' }]); render(); }
    return;
  }
  if (act === 'pin-msg') {
    const m = state.db.chatMessages.find((x) => x.id === id);
    if (m) { m.pinned = !m.pinned; await persistAndSync([{ collection: 'chatMessages', itemId: m.id, op: 'upsert' }]); render(); }
    return;
  }

  // Admin config toggles & backup
  if (act === 'toggle-menu') {
    const m = state.db.adminConfig.menus.find((x) => x.id === id);
    if (m) { m.enabled = !m.enabled; await persistAndSync([{ collection: 'adminConfig', itemId: 'ADMIN_CONFIG', op: 'upsert' }]); render(); }
    return;
  }
  if (act === 'toggle-submenu') {
    const s = (state.db.adminConfig.submenus[btn.dataset.menu] || []).find((x) => x.id === id);
    if (s) { s.enabled = !s.enabled; await persistAndSync([{ collection: 'adminConfig', itemId: 'ADMIN_CONFIG', op: 'upsert' }]); render(); }
    return;
  }
  if (act === 'toggle-anaksub') {
    const a = state.db.adminConfig.anakSub.find((x) => x.id === id);
    if (a) { a.enabled = !a.enabled; await persistAndSync([{ collection: 'adminConfig', itemId: 'ADMIN_CONFIG', op: 'upsert' }]); render(); }
    return;
  }
  if (act === 'push-all-cloud') {
    try {
      const actor = currentUser()?.name || 'PWA';
      if (isSupabaseConfigured()) {
        const n = await CloudSyncClient.pushAllToSupabase(state.db, actor);
        toast(`✅ ${n} record dikirim ke Supabase!`);
      } else {
        await CloudSyncClient.pushAllToGas(state.db, actor);
        toast('✅ Seluruh data dikirim ke Google Sheets (GAS)!');
      }
    } catch (e) { toast(`Gagal kirim cloud: ${e.message}`, true); }
    return;
  }
  if (act === 'export-json') {
    const blob = new Blob([JSON.stringify(state.db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mmqa-alrifai-backup-${MmqaConstants.todayStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast('Backup JSON berhasil diunduh.');
    return;
  }
  if (act === 'clean-chat-attach') {
    let cleaned = 0;
    state.db.chatMessages.forEach((m) => { if (m.attachmentDataUrl) { m.attachmentDataUrl = ''; m.attachmentName = ''; cleaned++; } });
    await persistAndSync(state.db.chatMessages.map((m) => ({ collection: 'chatMessages', itemId: m.id, op: 'upsert' })));
    toast(`🧹 ${cleaned} lampiran chat dibersihkan.`);
    render();
    return;
  }

  // Modal openers for CRUD forms
  openCrudModal(act, id);
});

function openCrudModal(act, id) {
  const firqohOpts = (sel = '') => state.db.firqoh.map((f) => `<option value="${esc(f.id)}" ${sel === f.id ? 'selected' : ''}>${esc(f.nama)}</option>`).join('');

  if (act === 'modal-jadwal') {
    openModal('➕ Tambah Jadwal Kegiatan', `<form id="form-jadwal" style="display:flex;flex-direction:column;gap:8px;">
      <input class="input" name="judul" placeholder="Judul kegiatan" required />
      <div class="grid-2"><input class="input" name="kategori" value="MMQA Harian" /><input class="input" name="hari" value="Senin - Sabtu" /></div>
      <div class="grid-2"><input class="input" name="jamMulai" value="05:30" /><input class="input" name="jamSelesai" value="06:45" /></div>
      <input class="input" name="tempat" placeholder="Tempat" value="Majelis Utama MMQA Al-Rifai" />
      <input class="input" name="penanggungJawab" placeholder="Penanggung Jawab" value="Dewan Harian" />
      <textarea class="textarea" name="keterangan" placeholder="Keterangan"></textarea>
      <button class="btn btn-primary" type="submit">Simpan Jadwal</button>
    </form>`);
  } else if (act === 'modal-juknis') {
    openModal('➕ Tambah Juknis / Materi Rapat', `<form id="form-juknis" style="display:flex;flex-direction:column;gap:8px;">
      <input class="input" name="judul" placeholder="Judul dokumen" required />
      <div class="grid-2"><input class="input" name="nomorDokumen" placeholder="Nomor dokumen" /><input class="input" name="kategori" value="Peraturan & Tata Tertib" /></div>
      <textarea class="textarea" name="deskripsi" placeholder="Uraian isi juknis / materi rapat" required></textarea>
      <div class="grid-2"><input class="input" type="number" name="batasAlphaSp1" value="3" placeholder="Batas Alpha SP1" /><input class="input" type="number" name="batasAlphaSp2" value="5" placeholder="Batas Alpha SP2" /></div>
      <button class="btn btn-primary" type="submit">Simpan Juknis</button>
    </form>`);
  } else if (act === 'modal-materi') {
    openModal('➕ Tambah Materi Perfirqoh', `<form id="form-materi" style="display:flex;flex-direction:column;gap:8px;">
      <select class="select" name="firqohId">${firqohOpts()}</select>
      <input class="input" name="kitab" placeholder="Nama kitab" required />
      <input class="input" name="bab" placeholder="Bab pembelajaran" required />
      <input class="input" name="target" placeholder="Target capaian / hafalan" required />
      <button class="btn btn-primary" type="submit">Simpan Materi</button>
    </form>`);
  } else if (act === 'modal-nilai') {
    const s = state.db.santri.find((x) => x.id === id);
    if (!s) return;
    const prev = state.db.nilaiUjian.find((n) => n.santriId === id);
    openModal(`✏️ Input Nilai: ${s.nama}`, `<form id="form-nilai" data-santri-id="${esc(s.id)}" style="display:flex;flex-direction:column;gap:8px;">
      ${state.db.ujianFormat.map((f) => `
        <div class="field"><label>${esc(f.aspek)} (Bobot ${f.bobot}%)</label>
        <input class="input" type="number" min="0" max="100" step="0.5" name="aspek_${esc(f.id)}" value="${prev?.skorAspek?.[f.id] ?? 80}" required /></div>`).join('')}
      <input class="input" name="catatan" placeholder="Catatan penguji" value="${esc(prev?.catatan || '')}" />
      <button class="btn btn-primary" type="submit">Simpan Nilai & Hitung Predikat</button>
    </form>`);
  } else if (act === 'modal-ujian-materi') {
    openModal('➕ Tambah Materi Ujian', `<form id="form-ujian-materi" style="display:flex;flex-direction:column;gap:8px;">
      <select class="select" name="firqohId">${firqohOpts()}</select>
      <input class="input" name="namaUjian" placeholder="Nama ujian" required />
      <input class="input" name="kitab" placeholder="Kitab" required />
      <input class="input" type="number" name="kkm" value="75" />
      <input class="input" name="keterangan" placeholder="Keterangan" />
      <button class="btn btn-primary" type="submit">Simpan</button>
    </form>`);
  } else if (act === 'modal-rubrik') {
    openModal('➕ Tambah Aspek Rubrik', `<form id="form-rubrik" style="display:flex;flex-direction:column;gap:8px;">
      <input class="input" name="aspek" placeholder="Nama aspek penilaian" required />
      <input class="input" type="number" name="bobot" placeholder="Bobot (%)" value="20" required />
      <input class="input" name="deskripsi" placeholder="Deskripsi" />
      <button class="btn btn-primary" type="submit">Simpan</button>
    </form>`);
  } else if (act === 'modal-kas') {
    openModal('➕ Catat Transaksi Kas', `<form id="form-kas" style="display:flex;flex-direction:column;gap:8px;">
      <div class="grid-2">
        <select class="select" name="jenis"><option value="pemasukan">Pemasukan</option><option value="pengeluaran">Pengeluaran</option></select>
        <input class="input" type="date" name="tanggal" value="${MmqaConstants.todayStr()}" />
      </div>
      <input class="input" name="kategori" placeholder="Kategori (Infaq / Operasional / dll)" required />
      <input class="input" type="number" name="nominal" placeholder="Nominal (Rp)" required />
      <input class="input" name="keterangan" placeholder="Keterangan transaksi" required />
      <button class="btn btn-primary" type="submit">Simpan Transaksi</button>
    </form>`);
  } else if (act === 'modal-surat-tpl') {
    openModal('➕ Tambah Template Surat', `<form id="form-surat-tpl" style="display:flex;flex-direction:column;gap:8px;">
      <select class="select" name="kodeSurat"><option value="A">Kode A — Undangan</option><option value="B">Kode B — Pemberitahuan</option><option value="C">Kode C — Instruksi</option></select>
      <input class="input" name="nama" placeholder="Nama template" required />
      <input class="input" name="perihalDefault" placeholder="Perihal default" required />
      <textarea class="textarea" name="isiDefault" placeholder="Isi surat default" required></textarea>
      <button class="btn btn-primary" type="submit">Simpan Template</button>
    </form>`);
  } else if (act === 'modal-inv') {
    openModal('➕ Tambah Aset Inventaris', `<form id="form-inv" style="display:flex;flex-direction:column;gap:8px;">
      <div class="grid-2"><input class="input" name="kodeAset" placeholder="Kode Aset" required /><input class="input" name="nama" placeholder="Nama Aset" required /></div>
      <div class="grid-2"><input class="input" name="kategori" value="Sarana Belajar" /><input class="input" name="lokasi" value="Majelis Utama" /></div>
      <div class="grid-3"><input class="input" type="number" name="jumlah" value="1" /><input class="input" name="satuan" value="Unit" /><input class="input" type="number" name="nilaiEstimasi" placeholder="Valuasi Rp" value="500000" /></div>
      <select class="select" name="kondisi"><option value="Baik">Baik</option><option value="Perlu Perawatan">Perlu Perawatan</option><option value="Rusak">Rusak</option></select>
      <button class="btn btn-primary" type="submit">Simpan Aset</button>
    </form>`);
  } else if (act === 'modal-santri') {
    const s = id ? state.db.santri.find((x) => x.id === id) : null;
    openModal(s ? '✏️ Edit Santri' : '➕ Tambah Santri', `<form id="form-santri" data-edit-id="${esc(s?.id || '')}" style="display:flex;flex-direction:column;gap:8px;">
      <div class="grid-2"><input class="input" name="nis" placeholder="NIS" value="${esc(s?.nis || '')}" required /><input class="input" name="nama" placeholder="Nama Lengkap" value="${esc(s?.nama || '')}" required /></div>
      <div class="grid-2">
        <select class="select" name="firqohId">${firqohOpts(s?.firqohId || '')}</select>
        <select class="select" name="jenisKelamin"><option value="Putra" ${(s?.jenisKelamin || 'Putra') === 'Putra' ? 'selected' : ''}>Putra</option><option value="Putri" ${s?.jenisKelamin === 'Putri' ? 'selected' : ''}>Putri</option></select>
      </div>
      <div class="grid-2"><input class="input" name="wali" placeholder="Nama Wali" value="${esc(s?.wali || '')}" /><input class="input" name="hpWali" placeholder="No HP Wali" value="${esc(s?.hpWali || '')}" /></div>
      <div class="grid-2"><input class="input" name="idSantri" placeholder="Kode Barcode Kustom (opsional)" value="${esc(s?.idSantri || '')}" /><input class="input" name="uidNfc" placeholder="UID Kartu NFC (opsional)" value="${esc(s?.uidNfc || '')}" /></div>
      <button class="btn btn-primary" type="submit">Simpan Santri</button>
    </form>`);
  } else if (act === 'modal-bulk-import') {
    openModal('📥 Impor Massal Santri (CSV / TSV / Tempel Excel)', `<form id="form-bulk-import" style="display:flex;flex-direction:column;gap:8px;">
      <div style="font-size:12px;color:var(--text-secondary);">Tempel baris data dari Excel/CSV dengan format: <b>NIS;Nama;Putra/Putri;Wali;NoHP</b> (pisahkan koma, titik koma, atau Tab).</div>
      <select class="select" name="defaultFirqohId">${firqohOpts()}</select>
      <textarea class="textarea" name="rawText" style="min-height:150px;" placeholder="2026091;Ahmad Baru;Putra;Bpk. Hasan;08123456789&#10;2026092;Aisyah Baru;Putri;Ibu Siti;08129876543" required></textarea>
      <button class="btn btn-primary" type="submit">Impor Sekarang</button>
    </form>`);
  } else if (act === 'modal-muallim') {
    openModal("➕ Tambah Mu'allim", `<form id="form-muallim" style="display:flex;flex-direction:column;gap:8px;">
      <div class="grid-2"><input class="input" name="niy" placeholder="NIY" required /><input class="input" name="nama" placeholder="Nama Mu'allim" required /></div>
      <select class="select" name="firqohId">${firqohOpts()}</select>
      <div class="grid-2"><input class="input" name="bidang" placeholder="Bidang / Kitab" /><input class="input" name="hp" placeholder="No HP" /></div>
      <button class="btn btn-primary" type="submit">Simpan Mu'allim</button>
    </form>`);
  } else if (act === 'modal-dewan') {
    openModal('➕ Tambah Dewan Harian', `<form id="form-dewan" style="display:flex;flex-direction:column;gap:8px;">
      <div class="grid-2"><input class="input" name="kode" placeholder="Kode (DH-05)" required /><input class="input" name="nama" placeholder="Nama" required /></div>
      <div class="grid-2"><input class="input" name="jabatan" placeholder="Jabatan" required /><input class="input" name="hp" placeholder="No HP" /></div>
      <button class="btn btn-primary" type="submit">Simpan Dewan</button>
    </form>`);
  } else if (act === 'modal-firqoh') {
    openModal('➕ Tambah Firqoh', `<form id="form-firqoh" style="display:flex;flex-direction:column;gap:8px;">
      <div class="grid-2"><input class="input" name="kode" placeholder="Kode (F-05)" required /><input class="input" name="nama" placeholder="Nama Firqoh" required /></div>
      <div class="grid-2"><input class="input" name="tingkat" placeholder="Tingkat" /><input class="input" name="ruangan" placeholder="Ruangan" /></div>
      <input class="input" name="jadwal" placeholder="Jadwal KBM" value="Ba'da Subuh & Ba'da Isya" />
      <button class="btn btn-primary" type="submit">Simpan Firqoh</button>
    </form>`);
  } else if (act === 'modal-personalia') {
    openModal('➕ Tambah Pengurus Personalia', `<form id="form-personalia" style="display:flex;flex-direction:column;gap:8px;">
      <div class="grid-2"><input class="input" name="nama" placeholder="Nama Pengurus" required /><input class="input" name="jabatan" placeholder="Jabatan" required /></div>
      <div class="grid-2"><input class="input" name="divisi" placeholder="Divisi / Bidang" required /><input class="input" name="kontak" placeholder="No HP" /></div>
      <div class="grid-2"><input class="input" name="periode" value="2026 - 2027" /><input class="input" type="number" name="urutan" value="${state.db.personalia.length + 1}" /></div>
      <button class="btn btn-primary" type="submit">Simpan Pengurus</button>
    </form>`);
  } else if (act === 'modal-channel') {
    openModal('➕ Buat Channel Grup Chat', `<form id="form-channel" style="display:flex;flex-direction:column;gap:8px;">
      <input class="input" name="name" placeholder="Nama Channel" required />
      <input class="input" name="desc" placeholder="Deskripsi singkat" />
      <button class="btn btn-primary" type="submit">Buat Channel</button>
    </form>`);
  } else if (act === 'modal-user') {
    openModal('➕ Tambah Akun Pengguna', `<form id="form-user" style="display:flex;flex-direction:column;gap:8px;">
      <div class="grid-2"><input class="input" name="username" placeholder="Username login" required /><input class="input" name="password" placeholder="Password awal" required /></div>
      <input class="input" name="name" placeholder="Nama Lengkap" required />
      <div class="grid-2">
        <select class="select" name="role"><option value="dewan_harian">Dewan Harian</option><option value="muallim">Mu'allim</option><option value="wali_santri">Wali Santri</option></select>
        <input class="input" name="jabatan" placeholder="Jabatan" value="Pengurus MMQA" />
      </div>
      <button class="btn btn-primary" type="submit">Buat Akun</button>
    </form>`);
  } else if (act === 'modal-profile') {
    const u = currentUser();
    if (!u) return;
    openModal('👤 Edit Profil & Password', `<form id="form-profile" style="display:flex;flex-direction:column;gap:8px;">
      <div class="field"><label>Nama Lengkap</label><input class="input" name="name" value="${esc(u.name)}" required /></div>
      <div class="field"><label>Jabatan</label><input class="input" name="jabatan" value="${esc(u.jabatan)}" /></div>
      <div class="field"><label>Password Baru (kosongkan jika tidak ubah)</label><input class="input" type="password" name="newPassword" placeholder="Minimal ${state.db.adminConfig.passwordRule.minLength || 3} karakter" /></div>
      <button class="btn btn-primary" type="submit">Simpan Profil</button>
    </form>`);
  }
}

document.addEventListener('submit', async (ev) => {
  const form = ev.target;
  ev.preventDefault();
  const fd = new FormData(form);
  const val = (k) => String(fd.get(k) || '').trim();

  if (form.id === 'login-form') {
    const uname = val('username').toLowerCase();
    const pass = val('password');
    const user = state.db.users.find((u) => u.username.toLowerCase() === uname);
    if (!user || user.password !== pass) {
      toast('Username atau password tidak cocok.', true);
      return;
    }
    state.currentUserId = user.id;
    saveSessionUserId(user.id);
    toast(`Ahlan wa Sahlan, ${user.name}!`);
    render();
    return;
  }

  if (form.id === 'manual-scan-form') {
    if (processScannedIdentity(val('code'), 'Input Kode Manual')) form.reset();
    return;
  }

  if (form.id === 'chat-send-form') {
    const u = currentUser();
    const input = document.getElementById('chat-input-text');
    const text = (input?.value || '').trim();
    const fileInput = document.getElementById('chat-attach-file');
    const file = fileInput?.files?.[0];
    if (!text && !file) return;
    let attach = { attachmentName: '', attachmentMime: '', attachmentSize: 0, attachmentDataUrl: '' };
    if (file) {
      if (file.type.startsWith('image/')) {
        attach.attachmentDataUrl = await readImageAsCompressedDataUrl(file, 800, 0.78);
      } else {
        attach.attachmentDataUrl = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
      }
      attach.attachmentName = file.name;
      attach.attachmentMime = file.type;
      attach.attachmentSize = file.size;
    }
    const msg = {
      id: MmqaConstants.uid('MSG'), channelId: state.activeChannelId || state.db.chatChannels[0]?.id || 'CHN-UMUM',
      senderId: u.id, senderName: u.name, senderRole: u.jabatan, text: text || `📎 ${attach.attachmentName}`,
      time: MmqaConstants.nowTimeHm(), replyTo: null, reactions: {}, pinned: false, ...attach
    };
    state.db.chatMessages.push(msg);
    await persistAndSync([{ collection: 'chatMessages', itemId: msg.id, op: 'upsert' }]);
    render();
    return;
  }

  if (form.id === 'cloud-cfg-form') {
    saveCloudConfig({ supabaseUrl: val('supabaseUrl'), supabaseAnonKey: val('supabaseAnonKey'), syncMode: val('syncMode') });
    if (val('gasUrl')) state.db.gasUrl = val('gasUrl');
    await idbSet('mmqa_db', state.db);
    toast('Konfigurasi Cloud disimpan! Menguji sinkronisasi...');
    await syncFromCloud(true);
    return;
  }

  if (form.id === 'admin-perm-form') {
    const p = state.db.adminConfig.permissions;
    p.syahriahNominal = Number(val('syahriahNominal')) || 150000;
    p.batasTelatPagi = val('batasTelatPagi') || '05:30';
    p.batasTelatSore = val('batasTelatSore') || '16:00';
    p.batasTelatMalam = val('batasTelatMalam') || '19:30';
    p.batasTelatEvent = val('batasTelatEvent') || '08:00';
    await persistAndSync([{ collection: 'adminConfig', itemId: 'ADMIN_CONFIG', op: 'upsert' }]);
    toast('Pengaturan izin & batas telat disimpan!');
    render();
    return;
  }

  if (form.id === 'form-jadwal') {
    const item = { id: MmqaConstants.uid('JDW'), judul: val('judul'), kategori: val('kategori'), hari: val('hari'), tanggal: MmqaConstants.todayStr(), jamMulai: val('jamMulai'), jamSelesai: val('jamSelesai'), tempat: val('tempat'), firqohId: 'ALL', penanggungJawab: val('penanggungJawab'), keterangan: val('keterangan'), isPublicOnLogin: true };
    state.db.jadwal.unshift(item);
    await persistAndSync([{ collection: 'jadwal', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-juknis') {
    const item = { id: MmqaConstants.uid('JUK'), judul: val('judul'), nomorDokumen: val('nomorDokumen'), kategori: val('kategori'), tanggal: MmqaConstants.todayStr(), deskripsi: val('deskripsi'), isPublicOnLogin: true, uploadedBy: currentUser()?.name || 'Admin', isAcuanAturan: false, batasAlphaSp1: Number(val('batasAlphaSp1')) || 3, batasAlphaSp2: Number(val('batasAlphaSp2')) || 5, batasAlphaSp3: 8, batasIzinPeringatan: 4, konsekuensiSp1: 'Teguran lisan', konsekuensiSp2: 'SP-1 & panggil wali', konsekuensiSp3: 'Sidang Dewan', konsekuensiIzin: 'Pembatasan izin' };
    state.db.juknisDocs.unshift(item);
    await persistAndSync([{ collection: 'juknisDocs', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-materi') {
    const item = { id: MmqaConstants.uid('MTR'), firqohId: val('firqohId'), kitab: val('kitab'), bab: val('bab'), target: val('target'), progress: 0, pengatur: currentUser()?.name || 'Dewan Harian' };
    state.db.materi.push(item);
    await persistAndSync([{ collection: 'materi', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-nilai') {
    const santriId = form.dataset.santriId;
    const s = state.db.santri.find((x) => x.id === santriId);
    const skorAspek = {};
    let weighted = 0;
    let totalW = 0;
    state.db.ujianFormat.forEach((f) => {
      const sc = Number(fd.get(`aspek_${f.id}`)) || 0;
      skorAspek[f.id] = sc;
      weighted += sc * (Number(f.bobot) || 0);
      totalW += Number(f.bobot) || 0;
    });
    const finalScore = totalW ? Math.round((weighted / totalW) * 10) / 10 : 0;
    const idx = state.db.nilaiUjian.findIndex((n) => n.santriId === santriId);
    const item = { id: idx >= 0 ? state.db.nilaiUjian[idx].id : MmqaConstants.uid('NIL'), santriId, firqohId: s?.firqohId || '', skorAspek, nilaiAkhir: finalScore, predikat: MmqaConstants.getPredikatNilai(finalScore), catatan: val('catatan') };
    if (idx >= 0) state.db.nilaiUjian[idx] = item; else state.db.nilaiUjian.push(item);
    await persistAndSync([{ collection: 'nilaiUjian', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-ujian-materi') {
    const item = { id: MmqaConstants.uid('UJM'), firqohId: val('firqohId'), namaUjian: val('namaUjian'), kitab: val('kitab'), kkm: Number(val('kkm')) || 75, keterangan: val('keterangan') };
    state.db.ujianMateri.push(item);
    await persistAndSync([{ collection: 'ujianMateri', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-rubrik') {
    const item = { id: MmqaConstants.uid('FMT'), aspek: val('aspek'), bobot: Number(val('bobot')) || 20, deskripsi: val('deskripsi') };
    state.db.ujianFormat.push(item);
    await persistAndSync([{ collection: 'ujianFormat', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-kas') {
    const item = { id: MmqaConstants.uid('KEU'), tanggal: val('tanggal'), jenis: val('jenis'), kategori: val('kategori'), nominal: Number(val('nominal')) || 0, keterangan: val('keterangan'), pencatat: currentUser()?.name || 'Bendahara' };
    state.db.keuangan.unshift(item);
    await persistAndSync([{ collection: 'keuangan', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-surat-tpl') {
    const item = { id: MmqaConstants.uid('TPL'), kodeSurat: val('kodeSurat'), nama: val('nama'), perihalDefault: val('perihalDefault'), isiDefault: val('isiDefault'), kopBaris1: "MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI", kopBaris2: 'MMQA AL-RIFAI (AR2)', kopBaris3: 'Sekretariat Dewan Harian Majelis', tujuanDefault: 'Yth. Bapak/Ibu', penandatanganDefault: 'Ust. H. Ahmad Fauzi, M.Pd', jabatanDefault: 'Ketua Dewan Harian MMQA', tampilkanSekretaris: true };
    state.db.suratTemplates.push(item);
    await persistAndSync([{ collection: 'suratTemplates', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-inv') {
    const item = { id: MmqaConstants.uid('INV'), kodeAset: val('kodeAset'), nama: val('nama'), kategori: val('kategori'), jumlah: Number(val('jumlah')) || 1, satuan: val('satuan'), lokasi: val('lokasi'), kondisi: val('kondisi'), nilaiEstimasi: Number(val('nilaiEstimasi')) || 0, pj: currentUser()?.name || 'Dewan Harian', keterangan: '' };
    state.db.inventaris.push(item);
    await persistAndSync([{ collection: 'inventaris', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-santri') {
    const editId = form.dataset.editId;
    const item = { id: editId || MmqaConstants.uid('SNT'), nis: val('nis'), nama: val('nama'), firqohId: val('firqohId'), angkatan: String(new Date().getFullYear()), wali: val('wali'), hpWali: val('hpWali'), statusSyahriah: 'Belum Lunas', pesertaUjian: true, idSantri: val('idSantri'), uidNfc: MmqaBarcodeEngine.normalizeUid(val('uidNfc')), jenisKelamin: val('jenisKelamin') };
    if (editId) {
      const idx = state.db.santri.findIndex((x) => x.id === editId);
      if (idx >= 0) state.db.santri[idx] = { ...state.db.santri[idx], ...item };
    } else state.db.santri.push(item);
    await persistAndSync([{ collection: 'santri', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-bulk-import') {
    const fId = val('defaultFirqohId');
    const lines = val('rawText').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const muts = [];
    for (const line of lines) {
      const cols = line.split(/[;\t,]/).map((c) => c.trim());
      if (cols.length < 2 || /^nis$/i.test(cols[0])) continue;
      const item = { id: MmqaConstants.uid('SNT'), nis: cols[0], nama: cols[1], jenisKelamin: GenderFilterHelper.normalizePersonGender(cols[2] || 'Putra'), firqohId: fId, angkatan: String(new Date().getFullYear()), wali: cols[3] || '-', hpWali: cols[4] || '', statusSyahriah: 'Belum Lunas', pesertaUjian: true, idSantri: '', uidNfc: '' };
      state.db.santri.push(item);
      muts.push({ collection: 'santri', itemId: item.id, op: 'upsert' });
    }
    await persistAndSync(muts);
    toast(`✅ ${muts.length} santri berhasil diimpor!`);
  } else if (form.id === 'form-muallim') {
    const item = { id: MmqaConstants.uid('MLM'), niy: val('niy'), nama: val('nama'), firqohId: val('firqohId'), bidang: val('bidang'), hp: val('hp'), idSantri: '', uidNfc: '', jenisKelamin: 'Putra' };
    state.db.muallim.push(item);
    await persistAndSync([{ collection: 'muallim', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-dewan') {
    const item = { id: MmqaConstants.uid('DWH'), kode: val('kode'), nama: val('nama'), jabatan: val('jabatan'), hp: val('hp'), idSantri: '', uidNfc: '', jenisKelamin: 'Putra' };
    state.db.dewanHarian.push(item);
    await persistAndSync([{ collection: 'dewanHarian', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-firqoh') {
    const item = { id: MmqaConstants.uid('FRQ'), kode: val('kode'), nama: val('nama'), tingkat: val('tingkat'), ruangan: val('ruangan'), jadwal: val('jadwal'), jenisKelamin: '' };
    state.db.firqoh.push(item);
    await persistAndSync([{ collection: 'firqoh', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-personalia') {
    const item = { id: MmqaConstants.uid('PRS'), kode: `STR-${state.db.personalia.length + 1}`, nama: val('nama'), jabatan: val('jabatan'), divisi: val('divisi'), periode: val('periode'), kontak: val('kontak'), urutan: Number(val('urutan')) || 1, jenisKelamin: 'Putra' };
    state.db.personalia.push(item);
    await persistAndSync([{ collection: 'personalia', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-channel') {
    const item = { id: MmqaConstants.uid('CHN'), name: val('name'), desc: val('desc') };
    state.db.chatChannels.push(item);
    state.activeChannelId = item.id;
    await persistAndSync([{ collection: 'chatChannels', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-user') {
    const item = { id: MmqaConstants.uid('USR'), username: val('username'), password: val('password'), name: val('name'), role: val('role'), jabatan: val('jabatan'), firqohId: '', failedAttempts: 0, lockedUntil: null, passwordUpdatedAt: MmqaConstants.todayStr(), avatarBase64: '', deniedMenus: [], deniedSubmenus: [], deniedAnakSub: [], santriId: '' };
    state.db.users.push(item);
    await persistAndSync([{ collection: 'users', itemId: item.id, op: 'upsert' }]);
  } else if (form.id === 'form-profile') {
    const u = currentUser();
    if (u) {
      u.name = val('name') || u.name;
      u.jabatan = val('jabatan') || u.jabatan;
      const np = val('newPassword');
      if (np) {
        const minLen = Number(state.db.adminConfig.passwordRule.minLength) || 3;
        if (np.length < minLen) { toast(`Password minimal ${minLen} karakter.`, true); return; }
        u.password = np;
        u.passwordUpdatedAt = MmqaConstants.todayStr();
      }
      await persistAndSync([{ collection: 'users', itemId: u.id, op: 'upsert' }]);
    }
  }

  closeModal();
  toast('Data berhasil disimpan!');
  render();
});

document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset.change === 'set-ref-date') { state.dashboardRefDate = el.value; render(); return; }
  if (el.dataset.change === 'abs-tanggal') { state.absTanggal = el.value; render(); return; }
  if (el.dataset.change === 'abs-sesi') { state.absSesi = el.value; render(); return; }
  if (el.dataset.change === 'abs-firqoh') { state.absFirqoh = el.value; render(); return; }
  if (el.dataset.draft) { state.suratDraft[el.dataset.draft] = el.value; render(); return; }

  if (el.dataset.uploadBrand && el.files?.[0]) {
    const kind = el.dataset.uploadBrand;
    try {
      const maxDim = kind === 'background' ? 1080 : 512;
      const dataUrl = await readImageAsCompressedDataUrl(el.files[0], maxDim, 0.84);
      const p = state.db.adminConfig.permissions;
      if (kind === 'appLogo') p.customAppLogoBase64 = dataUrl;
      else if (kind === 'kopLogo') p.customKopLogoBase64 = dataUrl;
      else if (kind === 'background') p.customBackgroundBase64 = dataUrl;
      await persistAndSync([{ collection: 'adminConfig', itemId: 'ADMIN_CONFIG', op: 'upsert' }]);
      toast('✅ Gambar berhasil diperbarui!');
      render();
    } catch { toast('Gagal memproses gambar.', true); }
    return;
  }

  if (el.id === 'import-json-file' && el.files?.[0]) {
    try {
      const txt = await el.files[0].text();
      state.db = normalizeDatabase(JSON.parse(txt));
      await persistAndSync([]);
      toast('✅ Backup JSON berhasil dipulihkan!');
      render();
    } catch { toast('File JSON tidak valid.', true); }
  }
});

document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.input === 'induk-search') { state.indukSearch = el.value; render(); return; }
  if (el.dataset.draft) { state.suratDraft[el.dataset.draft] = el.value; return; }
  if (el.dataset.input === 'bg-alpha') {
    state.db.adminConfig.permissions.backgroundOverlayAlpha = Number(el.value) || 0.86;
    applyBrandingToDom();
    idbSet('mmqa_db', state.db);
  }
});

// ============================================================================
// PWA Bootstrap, Service Worker Auto-Update & Glowing Rotating Splash Lifecycle
// ============================================================================
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.installPromptEvent = e;
  render();
});

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('./sw.js');
    const showUpdate = (worker) => {
      const banner = document.getElementById('pwa-update-banner');
      const btn = document.getElementById('btn-apply-pwa-update');
      if (!banner || !btn) return;
      banner.classList.remove('hidden');
      btn.onclick = () => {
        worker.postMessage({ type: 'SKIP_WAITING' });
        window.location.reload();
      };
    };
    if (reg.waiting) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(nw);
      });
    });
  } catch {}
}

async function bootstrap() {
  // 1. Instant branding cache before IndexedDB finishes so splash uses custom logo/theme immediately
  const cachedBrand = loadBrandingCache();
  if (cachedBrand) {
    state.db.adminConfig.permissions = { ...state.db.adminConfig.permissions, ...cachedBrand };
    applyBrandingToDom();
  }

  // 2. Load offline database & saved session
  const stored = await idbGet('mmqa_db');
  if (stored) state.db = normalizeDatabase(stored);
  const savedUid = loadSavedSessionUserId();
  if (savedUid && state.db.users.some((u) => u.id === savedUid)) {
    state.currentUserId = savedUid;
  }

  applyBrandingToDom();
  render();
  registerServiceWorker();

  // 3. Fade out animated glowing-logo rotating-ring splash after 1650ms
  setTimeout(() => {
    const splash = document.getElementById('splash-overlay');
    if (splash) splash.classList.add('fade-out');
  }, 1650);

  // 4. Silent background cloud sync if configured
  if (navigator.onLine && isSupabaseConfigured()) {
    syncFromCloud(false);
  }
}

bootstrap();
