// Screens: Data Induk Terpadu (+ Bulk Import & Mading PDF), Struktur Personalia, Grup Chat Majelis, Kontrol Admin (7 Tabs incl. Tema & Branding)

import {
  GenderFilterHelper,
  MmqaBackgroundPresets,
  MmqaBarcodeEngine,
  MmqaConstants,
  MmqaThemePresets
} from './models.js';
import {
  buildBarcodeCardsPdfHtml,
  buildReportPdfHtml,
  openWhatsApp,
  PdfHtmlSanitizer,
  printHtmlAsPdf,
  resolveActiveAppLogoSrc,
  resolveActiveKopLogoSrc
} from './pdf-export.js';
import { getCloudConfig, isSupabaseConfigured } from './storage-sync.js';

const esc = PdfHtmlSanitizer.esc;

export function renderIndukScreen(ctx) {
  const { db, state, canSubmenu, canAnak } = ctx;
  const sub = state.activeSubmenu.induk || 'santri';
  const subTabs = db.adminConfig.submenus.induk.filter((s) => canSubmenu('induk', s.id));
  const gFilter = state.genderFilter || 'ALL';
  const q = (state.indukSearch || '').trim().toLowerCase();

  let body = '';
  if (sub === 'santri') {
    const list = db.santri.filter((s) =>
      GenderFilterHelper.matchesPerson(s.jenisKelamin, gFilter) &&
      (!q || s.nama.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q) || (s.wali || '').toLowerCase().includes(q))
    );
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:8px;">
        <div class="section-title">👨‍🎓 Data Induk Santri (${list.length})</div>
        <div class="row">
          ${canAnak('induk_kelola') ? `
            <button type="button" class="btn btn-primary btn-sm" data-action="modal-santri">➕ Tambah Santri</button>
            <button type="button" class="btn btn-accent btn-sm" data-action="modal-bulk-import">📥 Impor CSV / Sheets</button>
          ` : ''}
          <button type="button" class="btn btn-soft btn-sm" data-action="pdf-induk-santri">🖨️ PDF</button>
          <button type="button" class="btn btn-outline btn-sm" data-action="pdf-barcode-santri">🪪 Kartu Barcode</button>
        </div>
      </div>
      <div class="row" style="margin-bottom:10px;">
        <input class="input" style="max-width:300px;" placeholder="Cari nama / NIS / wali..." value="${esc(state.indukSearch || '')}" data-input="induk-search" />
        ${['ALL', 'Putra', 'Putri'].map((g) => `<button type="button" class="tab-chip ${gFilter === g ? 'active' : ''}" data-action="set-gender" data-val="${g}">${g === 'ALL' ? 'Semua' : g}</button>`).join('')}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${list.map((s) => {
          const fname = db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-';
          return `
          <div class="list-item">
            <div class="row-between">
              <div>
                <strong>${esc(s.nama)}</strong> <span class="pill">${esc(GenderFilterHelper.normalizePersonGender(s.jenisKelamin))}</span>
                <div style="font-size:11.5px;color:var(--text-secondary);">NIS: ${esc(s.nis)} • ${esc(fname)} • Wali: ${esc(s.wali)} (${esc(s.hpWali || '-')})</div>
                ${s.uidNfc || s.idSantri ? `<div style="font-size:11px;color:var(--brand-primary);">Kartu: ${esc(s.idSantri || '-')} • NFC: ${esc(s.uidNfc || '-')}</div>` : ''}
              </div>
              <div class="row">
                ${canAnak('induk_kelola') ? `<button type="button" class="btn btn-outline btn-sm" data-action="modal-santri" data-id="${esc(s.id)}">Edit</button>` : ''}
                ${canAnak('induk_hapus') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-santri" data-id="${esc(s.id)}">Hapus</button>` : ''}
              </div>
            </div>
          </div>`;
        }).join('') || '<div class="pill">Data santri tidak ditemukan.</div>'}
      </div>
    </div>`;
  } else if (sub === 'muallim') {
    const list = db.muallim.filter((m) => GenderFilterHelper.matchesPerson(m.jenisKelamin, gFilter));
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div class="section-title">👨‍🏫 Data Mu'allim (${list.length})</div>
        <div class="row">
          ${canAnak('induk_kelola') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-muallim">➕ Tambah Mu'allim</button>` : ''}
          <button type="button" class="btn btn-soft btn-sm" data-action="pdf-induk-muallim">🖨️ PDF</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${list.map((m) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(m.nama)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">NIY: ${esc(m.niy)} • ${esc(db.firqoh.find((f) => f.id === m.firqohId)?.nama || '-')} • ${esc(m.bidang)} • ${esc(m.hp)}</div></div>
              ${canAnak('induk_hapus') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-muallim" data-id="${esc(m.id)}">Hapus</button>` : ''}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  } else if (sub === 'dewan') {
    const list = db.dewanHarian.filter((d) => GenderFilterHelper.matchesPerson(d.jenisKelamin, gFilter));
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div class="section-title">🏛️ Data Dewan Harian (${list.length})</div>
        <div class="row">
          ${canAnak('induk_kelola') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-dewan">➕ Tambah Dewan</button>` : ''}
          <button type="button" class="btn btn-soft btn-sm" data-action="pdf-induk-dewan">🖨️ PDF</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${list.map((d) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(d.nama)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">${esc(d.kode)} • ${esc(d.jabatan)} • ${esc(d.hp)}</div></div>
              ${canAnak('induk_hapus') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-dewan" data-id="${esc(d.id)}">Hapus</button>` : ''}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  } else {
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div class="section-title">🏫 Data Firqoh & Papan Mading (${db.firqoh.length})</div>
        <div class="row">
          ${canAnak('induk_kelola') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-firqoh">➕ Tambah Firqoh</button>` : ''}
          <button type="button" class="btn btn-soft btn-sm" data-action="pdf-mading" data-id="ALL">🖨️ Cetak Mading Semua</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${db.firqoh.map((f) => {
          const count = db.santri.filter((s) => s.firqohId === f.id).length;
          return `
          <div class="list-item">
            <div class="row-between">
              <div>
                <strong>${esc(f.nama)}</strong> <span class="pill">${count} Santri</span>
                <div style="font-size:11.5px;color:var(--text-secondary);">${esc(f.kode)} • ${esc(f.tingkat)} • ${esc(f.jadwal)} • 📍 ${esc(f.ruangan)}</div>
              </div>
              <div class="row">
                <button type="button" class="btn btn-soft btn-sm" data-action="pdf-mading" data-id="${esc(f.id)}">🖨️ Mading</button>
                ${canAnak('induk_hapus') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-firqoh" data-id="${esc(f.id)}">Hapus</button>` : ''}
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  return `
  <div class="tabs-row">
    ${subTabs.map((t) => `<button type="button" class="tab-chip ${sub === t.id ? 'active' : ''}" data-action="set-sub" data-menu="induk" data-sub="${t.id}">${esc(t.label)}</button>`).join('')}
  </div>
  ${body}`;
}

export function renderPersonaliaScreen(ctx) {
  const { db, state, canAnak } = ctx;
  const gFilter = state.genderFilter || 'ALL';
  const list = [...db.personalia]
    .filter((p) => GenderFilterHelper.matchesPerson(p.jenisKelamin, gFilter))
    .sort((a, b) => (Number(a.urutan) || 99) - (Number(b.urutan) || 99));
  return `
  <div class="card">
    <div class="row-between">
      <div>
        <div class="section-title">🧑‍💼 Struktur Personalia MMQA Al-Rifai</div>
        <div class="section-sub" style="margin:0;">${list.length} Pengurus aktif • Filter: ${esc(gFilter === 'ALL' ? 'Semua' : gFilter)}</div>
      </div>
      <div class="row">
        ${canAnak('personalia_manage') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-personalia">➕ Tambah Pengurus</button>` : ''}
        <button type="button" class="btn btn-soft btn-sm" data-action="pdf-personalia">🖨️ PDF</button>
        <button type="button" class="btn btn-wa btn-sm" data-action="wa-personalia">📲 WA</button>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:8px;">
    ${list.map((p) => `
      <div class="card">
        <div class="row-between">
          <div>
            <strong>${p.urutan}. ${esc(p.nama)}</strong> <span class="pill">${esc(p.divisi)}</span>
            <div style="font-size:12px;color:var(--text-secondary);">${esc(p.jabatan)} • Periode ${esc(p.periode)} • 📞 ${esc(p.kontak || '-')}</div>
          </div>
          ${canAnak('personalia_delete') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-personalia" data-id="${esc(p.id)}">Hapus</button>` : ''}
        </div>
      </div>`).join('')}
  </div>`;
}

export function renderChatScreen(ctx) {
  const { db, state, currentUser, canAnak } = ctx;
  const chId = state.activeChannelId || db.chatChannels[0]?.id || 'CHN-UMUM';
  const ch = db.chatChannels.find((c) => c.id === chId) || db.chatChannels[0];
  const msgs = db.chatMessages.filter((m) => m.channelId === chId);

  return `
  <div class="tabs-row">
    ${db.chatChannels.map((c) => `<button type="button" class="tab-chip ${chId === c.id ? 'active' : ''}" data-action="set-channel" data-id="${esc(c.id)}">💬 ${esc(c.name)}</button>`).join('')}
    ${canAnak('chat_add_channel') ? `<button type="button" class="tab-chip" data-action="modal-channel">➕ Channel</button>` : ''}
  </div>

  <div class="card">
    <div class="section-title">${esc(ch?.name || 'Majelis Umum MMQA Al-Rifai')}</div>
    <div class="section-sub">${esc(ch?.desc || '')}</div>

    <div class="chat-box" id="chat-scroll-box">
      ${msgs.map((m) => {
        const mine = m.senderId === currentUser.id;
        return `
        <div class="chat-bubble ${mine ? 'mine' : ''}">
          <div class="row-between" style="font-size:11px;margin-bottom:4px;">
            <strong>${esc(m.senderName)} <span style="opacity:0.7;font-weight:600;">(${esc(m.senderRole)})</span></strong>
            <span style="opacity:0.7;">${m.pinned ? '📌 ' : ''}${esc(m.time)}</span>
          </div>
          <div style="font-size:13px;white-space:pre-wrap;">${esc(m.text)}</div>
          ${m.attachmentDataUrl ? (
            (m.attachmentMime || '').startsWith('image/')
              ? `<img src="${m.attachmentDataUrl}" alt="${esc(m.attachmentName)}" style="max-width:220px;border-radius:10px;margin-top:6px;display:block;" />`
              : `<div style="margin-top:6px;"><a class="pill" href="${m.attachmentDataUrl}" download="${esc(m.attachmentName || 'lampiran')}">📎 ${esc(m.attachmentName || 'Unduh Lampiran')}</a></div>`
          ) : ''}
          <div class="row" style="margin-top:6px;font-size:11px;">
            <button type="button" class="btn btn-outline btn-sm" style="min-height:26px;padding:2px 8px;" data-action="react-msg" data-id="${esc(m.id)}">👍 ${m.reactions?.['👍'] || 0}</button>
            ${canAnak('chat_pin') ? `<button type="button" class="btn btn-outline btn-sm" style="min-height:26px;padding:2px 8px;" data-action="pin-msg" data-id="${esc(m.id)}">${m.pinned ? 'Lepas Pin' : '📌 Pin'}</button>` : ''}
            ${(mine || currentUser.role === 'dewan_harian') && canAnak('chat_delete') ? `<button type="button" class="btn btn-outline btn-sm" style="min-height:26px;padding:2px 8px;color:var(--rose-text);" data-action="del-msg" data-id="${esc(m.id)}">Hapus</button>` : ''}
          </div>
        </div>`;
      }).join('') || '<div class="pill">Belum ada pesan di channel ini.</div>'}
    </div>

    ${canAnak('chat_send') ? `
    <form id="chat-send-form" class="row" style="margin-top:12px;">
      <input class="input" id="chat-input-text" style="flex:1;" placeholder="Tulis pesan ke grup majelis..." />
      ${canAnak('chat_attach') ? `<label class="btn btn-outline btn-sm" style="cursor:pointer;">📎<input type="file" id="chat-attach-file" style="display:none;" /></label>` : ''}
      <button type="submit" class="btn btn-primary btn-sm">Kirim</button>
    </form>` : ''}
  </div>`;
}

export function renderAdminScreen(ctx) {
  const { db, state } = ctx;
  const tab = state.adminTab || 'tampilan';
  const cfg = db.adminConfig;
  const perm = cfg.permissions;
  const cloud = getCloudConfig();
  const appLogo = resolveActiveAppLogoSrc(db);
  const kopLogo = resolveActiveKopLogoSrc(db);

  const tabs = [
    ['tampilan', '7. Tema & Branding'],
    ['keamanan', '6. Keamanan & Cloud'],
    ['akun', '5. Akun & Hak Akses'],
    ['izin', '4. Izin & Batas Telat'],
    ['menus', '1. Menu Utama'],
    ['submenus', '2. Submenu'],
    ['anaksub', '3. Anak Sub']
  ];

  let body = '';
  if (tab === 'tampilan') {
    body = `
    <div class="card">
      <div class="section-title">🎨 Pilihan Tema Modern MMQA Al-Rifai</div>
      <div class="section-sub">Pilih tampilan warna modern (termasuk mode gelap Midnight Obsidian). Perubahan langsung aktif di seluruh aplikasi.</div>
      <div class="grid-3">
        ${MmqaThemePresets.map((t) => `
          <button type="button" class="theme-swatch-card ${perm.appThemeId === t.id ? 'active' : ''}" data-action="set-theme" data-val="${t.id}">
            <div class="swatch-dots">${t.dots.map((c) => `<span class="swatch-dot" style="background:${c};"></span>`).join('')}</div>
            <div style="font-weight:900;font-size:13px;color:var(--text-primary);">${esc(t.name)}</div>
            <div style="font-size:11px;color:var(--text-secondary);margin-top:2px;">${esc(t.subtitle)}</div>
          </button>`).join('')}
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="section-title">🛡️ Ubah Logo Aplikasi (APK / PWA)</div>
        <div class="section-sub">Tampil di animasi loading masuk, halaman login, dan sidebar.</div>
        <div class="row" style="margin-bottom:10px;">
          <img src="${appLogo}" alt="Preview Logo APK" style="width:68px;height:68px;border-radius:16px;object-fit:cover;border:2px solid var(--card-border);" />
          <div style="display:flex;flex-direction:column;gap:6px;">
            <label class="btn btn-primary btn-sm" style="cursor:pointer;">📷 Pilih Logo dari Galeri<input type="file" accept="image/*" data-upload-brand="appLogo" style="display:none;" /></label>
            <button type="button" class="btn btn-outline btn-sm" data-action="reset-brand" data-val="appLogo">↺ Kembalikan Logo Default</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="section-title">🏛️ Ubah Logo Kop Surat & PDF</div>
        <div class="section-sub">Tampil otomatis di kop surat resmi & seluruh laporan cetak PDF.</div>
        <div class="row" style="margin-bottom:10px;">
          <img src="${kopLogo}" alt="Preview Logo Kop" style="width:68px;height:68px;border-radius:12px;object-fit:contain;border:2px solid var(--card-border);background:#fff;padding:4px;" />
          <div style="display:flex;flex-direction:column;gap:6px;">
            <label class="btn btn-primary btn-sm" style="cursor:pointer;">📷 Pilih Logo Kop Surat<input type="file" accept="image/*" data-upload-brand="kopLogo" style="display:none;" /></label>
            <button type="button" class="btn btn-outline btn-sm" data-action="reset-brand" data-val="kopLogo">↺ Kembalikan Default</button>
          </div>
        </div>
        <div style="background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:10px;padding:8px;display:flex;align-items:center;gap:8px;">
          <img src="${kopLogo}" alt="Mini Kop" style="width:34px;height:34px;object-fit:contain;" />
          <div style="text-align:center;flex:1;line-height:1.25;">
            <div style="font-size:9px;font-weight:800;color:#047857;">MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI</div>
            <div style="font-size:11px;font-weight:900;">MMQA AL-RIFAI (AR2)</div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="section-title">🖼️ Ubah Background Aplikasi</div>
      <div class="section-sub">Pilih pola modern bawaan atau unggah foto background dari perangkat Anda.</div>
      <div class="grid-4" style="margin-bottom:12px;">
        ${MmqaBackgroundPresets.map((b) => `
          <button type="button" class="theme-swatch-card ${!perm.customBackgroundBase64 && (perm.backgroundPreset || 'default') === b.id ? 'active' : ''}" data-action="set-bg-preset" data-val="${b.id}">
            <div style="font-weight:800;font-size:12.5px;color:var(--text-primary);">${esc(b.name)}</div>
            <div style="font-size:11px;color:var(--text-secondary);">${esc(b.desc)}</div>
          </button>`).join('')}
      </div>
      <div class="row" style="margin-bottom:10px;">
        <label class="btn btn-accent btn-sm" style="cursor:pointer;">🖼️ Unggah Foto Background<input type="file" accept="image/*" data-upload-brand="background" style="display:none;" /></label>
        <button type="button" class="btn btn-outline btn-sm" data-action="reset-brand" data-val="background">↺ Hapus Foto Background</button>
      </div>
      ${perm.customBackgroundBase64 ? `
      <div class="field" style="max-width:360px;">
        <label>Kecerahan Lapisan Baca (${Math.round((Number(perm.backgroundOverlayAlpha) || 0.86) * 100)}%)</label>
        <input type="range" min="0.35" max="0.96" step="0.02" value="${Number(perm.backgroundOverlayAlpha) || 0.86}" data-input="bg-alpha" />
      </div>` : ''}
    </div>`;
  } else if (tab === 'keamanan') {
    body = `
    <div class="card">
      <div class="section-title">☁️ Sinkronisasi Cloud (100% Terhubung dengan APK Android)</div>
      <div class="section-sub">Masukkan URL & Anon Key Supabase yang sama dengan APK Anda agar seluruh data sinkron real-time antara APK dan PWA.</div>
      <div class="row" style="margin-bottom:10px;">
        <span class="pill ${isSupabaseConfigured() ? '' : 'pill-amber'}">${isSupabaseConfigured() ? 'Supabase Terkonfigurasi' : 'Supabase Belum Diatur'}</span>
        <span class="pill pill-sky">Sinkron Terakhir: ${esc(db.lastSync || 'Belum pernah')}</span>
      </div>
      <form id="cloud-cfg-form" style="display:flex;flex-direction:column;gap:10px;">
        <div class="grid-2">
          <div class="field"><label>Supabase Project URL</label><input class="input" name="supabaseUrl" placeholder="https://xxxx.supabase.co" value="${esc(cloud.supabaseUrl)}" /></div>
          <div class="field"><label>Supabase Anon Key</label><input class="input" name="supabaseAnonKey" type="password" placeholder="eyJhbGci..." value="${esc(cloud.supabaseAnonKey)}" /></div>
          <div class="field"><label>Google Apps Script (GAS) WebApp URL</label><input class="input" name="gasUrl" value="${esc(db.gasUrl)}" /></div>
          <div class="field"><label>Mode Sinkronisasi</label>
            <select class="select" name="syncMode">
              <option value="auto" ${cloud.syncMode === 'auto' ? 'selected' : ''}>Otomatis (Supabase → Cadangan GAS)</option>
              <option value="supabase" ${cloud.syncMode === 'supabase' ? 'selected' : ''}>Utamakan Supabase</option>
              <option value="gas" ${cloud.syncMode === 'gas' ? 'selected' : ''}>Google Sheets (GAS)</option>
              <option value="local" ${cloud.syncMode === 'local' ? 'selected' : ''}>Lokal Offline Saja</option>
            </select>
          </div>
        </div>
        <div class="row">
          <button type="submit" class="btn btn-primary btn-sm">💾 Simpan Konfigurasi Cloud</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="sync-now">🔄 Tarik & Sinkron Sekarang</button>
          <button type="button" class="btn btn-outline btn-sm" data-action="push-all-cloud">⬆️ Kirim Semua Data ke Cloud</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="section-title">💾 Cadangan & Pemulihan JSON (Kompatibel APK Android)</div>
      <div class="section-sub">Ekspor/impor file backup JSON yang sama persis dengan fitur Backup JSON di APK Android.</div>
      <div class="row">
        <button type="button" class="btn btn-primary btn-sm" data-action="export-json">⬇️ Ekspor Backup JSON</button>
        <label class="btn btn-outline btn-sm" style="cursor:pointer;">⬆️ Pulihkan Backup JSON<input type="file" accept="application/json" id="import-json-file" style="display:none;" /></label>
        <button type="button" class="btn btn-danger btn-sm" data-action="clean-chat-attach">🧹 Hemat Kuota Lampiran Chat</button>
      </div>
    </div>`;
  } else if (tab === 'akun') {
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div class="section-title">👥 Manajemen Akun Pengguna (${db.users.length})</div>
        <button type="button" class="btn btn-primary btn-sm" data-action="modal-user">➕ Tambah Akun</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${db.users.map((u) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(u.name)}</strong> <span class="pill">@${esc(u.username)} • ${esc(u.role)}</span><div style="font-size:11.5px;color:var(--text-secondary);">${esc(u.jabatan)}</div></div>
              ${u.username !== 'admin' ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-user" data-id="${esc(u.id)}">Hapus</button>` : '<span class="pill pill-amber">Super Admin</span>'}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  } else if (tab === 'izin') {
    body = `
    <form class="card" id="admin-perm-form">
      <div class="section-title">⚙️ Batas Keterlambatan & Nominal Syahriah</div>
      <div class="grid-3" style="margin:10px 0;">
        <div class="field"><label>Nominal Syahriah (Rp)</label><input class="input" type="number" name="syahriahNominal" value="${Number(perm.syahriahNominal) || 150000}" /></div>
        <div class="field"><label>Batas Telat Pagi</label><input class="input" name="batasTelatPagi" value="${esc(perm.batasTelatPagi || '05:30')}" /></div>
        <div class="field"><label>Batas Telat Sore</label><input class="input" name="batasTelatSore" value="${esc(perm.batasTelatSore || '16:00')}" /></div>
        <div class="field"><label>Batas Telat Malam</label><input class="input" name="batasTelatMalam" value="${esc(perm.batasTelatMalam || '19:30')}" /></div>
        <div class="field"><label>Batas Telat Event</label><input class="input" name="batasTelatEvent" value="${esc(perm.batasTelatEvent || '08:00')}" /></div>
      </div>
      <button type="submit" class="btn btn-primary btn-sm">💾 Simpan Pengaturan</button>
    </form>`;
  } else if (tab === 'menus') {
    body = `
    <div class="card">
      <div class="section-title">1. Pengaturan Menu Utama</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
        ${cfg.menus.map((m) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${m.icon} ${esc(m.label)}</strong> <span class="pill">${esc(m.roles)}</span></div>
              ${m.id !== 'admin' ? `<button type="button" class="btn btn-sm ${m.enabled ? 'btn-primary' : 'btn-outline'}" data-action="toggle-menu" data-id="${esc(m.id)}">${m.enabled ? 'Aktif' : 'Nonaktif'}</button>` : '<span class="pill pill-amber">Wajib</span>'}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  } else if (tab === 'submenus') {
    const groups = Object.entries(cfg.submenus || {});
    body = `
    <div class="card">
      <div class="section-title">2. Pengaturan Submenu</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
        ${groups.map(([menuId, items]) => items.map((s) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>[${esc(menuId.toUpperCase())}] ${esc(s.label)}</strong> <span class="pill">${esc(s.roles)}</span></div>
              <button type="button" class="btn btn-sm ${s.enabled ? 'btn-primary' : 'btn-outline'}" data-action="toggle-submenu" data-menu="${esc(menuId)}" data-id="${esc(s.id)}">${s.enabled ? 'Aktif' : 'Nonaktif'}</button>
            </div>
          </div>`).join('')).join('')}
      </div>
    </div>`;
  } else {
    body = `
    <div class="card">
      <div class="section-title">3. Pengaturan Anak Sub (Aksi Detail)</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
        ${cfg.anakSub.map((a) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(a.label)}</strong><div style="font-size:11px;color:var(--text-secondary);">${esc(a.menuId)} → ${esc(a.submenuId)} • Role: ${esc(a.roles)}</div></div>
              <button type="button" class="btn btn-sm ${a.enabled ? 'btn-primary' : 'btn-outline'}" data-action="toggle-anaksub" data-id="${esc(a.id)}">${a.enabled ? 'Aktif' : 'Nonaktif'}</button>
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  }

  return `
  <div class="tabs-row">
    ${tabs.map(([id, label]) => `<button type="button" class="tab-chip ${tab === id ? 'active' : ''}" data-action="set-admin-tab" data-val="${id}">${esc(label)}</button>`).join('')}
  </div>
  ${body}`;
}

export function exportPeopleData(action, ctx, targetId = '') {
  const { db } = ctx;
  if (action === 'pdf-induk-santri') {
    const rows = db.santri.map((s, i) => {
      const f = db.firqoh.find((x) => x.id === s.firqohId);
      const m = db.muallim.find((x) => x.firqohId === s.firqohId);
      return [String(i + 1), s.nis, s.nama, GenderFilterHelper.normalizePersonGender(s.jenisKelamin), f?.nama || '-', m?.nama || '-', s.wali];
    });
    printHtmlAsPdf(buildReportPdfHtml({ db, title: 'Data Induk Santri MMQA Al-Rifai', headers: ['No', 'NIS', 'Nama Santri', 'JK', 'Firqoh', "Mu'allim", 'Wali'], rows }));
  } else if (action === 'pdf-barcode-santri') {
    const cards = db.santri.map((s) => ({
      badge: 'KARTU SANTRI', nama: s.nama,
      detail: `${db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-'} • NIS ${s.nis}`,
      code: MmqaBarcodeEngine.codeFor('santri', s.id, s.idSantri), uidNfc: s.uidNfc || ''
    }));
    printHtmlAsPdf(buildBarcodeCardsPdfHtml(db, 'Kartu Barcode Santri', cards));
  } else if (action === 'pdf-induk-muallim') {
    const rows = db.muallim.map((m, i) => [String(i + 1), m.niy, m.nama, db.firqoh.find((f) => f.id === m.firqohId)?.nama || '-', m.bidang, m.hp]);
    printHtmlAsPdf(buildReportPdfHtml({ db, title: "Data Induk Mu'allim", headers: ['No', 'NIY', 'Nama', 'Firqoh', 'Bidang', 'Kontak'], rows }));
  } else if (action === 'pdf-induk-dewan') {
    const rows = db.dewanHarian.map((d, i) => [String(i + 1), d.kode, d.nama, d.jabatan, d.hp]);
    printHtmlAsPdf(buildReportPdfHtml({ db, title: 'Data Induk Dewan Harian', headers: ['No', 'Kode', 'Nama', 'Jabatan', 'Kontak'], rows }));
  } else if (action === 'pdf-mading') {
    const targetFirqohs = targetId === 'ALL' ? db.firqoh : db.firqoh.filter((f) => f.id === targetId);
    const rows = [];
    targetFirqohs.forEach((f) => {
      const m = db.muallim.find((x) => x.firqohId === f.id)?.nama || '-';
      db.santri.filter((s) => s.firqohId === f.id).forEach((s) => {
        rows.push([String(rows.length + 1), f.nama, f.ruangan, m, s.nis, s.nama]);
      });
    });
    printHtmlAsPdf(buildReportPdfHtml({ db, title: 'PAPAN INFORMASI FIRQOH (MADING)', subtitle: 'Tanpa Nomor HP Pribadi Wali', headers: ['No', 'Firqoh', 'Ruangan', "Mu'allim", 'NIS', 'Nama Santri'], rows }));
  } else if (action === 'pdf-personalia') {
    const rows = [...db.personalia].sort((a, b) => a.urutan - b.urutan).map((p, i) => [String(i + 1), p.nama, p.jabatan, p.divisi, p.periode, p.kontak || '-']);
    printHtmlAsPdf(buildReportPdfHtml({ db, title: 'Struktur Personalia MMQA Al-Rifai', headers: ['No', 'Nama', 'Jabatan', 'Divisi', 'Periode', 'Kontak'], rows }));
  } else if (action === 'wa-personalia') {
    const text = `*STRUKTUR PERSONALIA MMQA AL-RIFAI*\n` +
      [...db.personalia].sort((a, b) => a.urutan - b.urutan).map((p) => `${p.urutan}. ${p.nama} — ${p.jabatan} (${p.divisi})`).join('\n');
    openWhatsApp(text);
  }
}
