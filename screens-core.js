// Screens: Login, Dashboard Kehadiran, Absensi Bertingkat (+ Camera QR & Web NFC), Jadwal, Juknis PDF

import {
  AttendancePeriodHelper,
  AttendanceTimeEvaluator,
  GenderFilterHelper,
  JuknisRuleEngine,
  MmqaBarcodeEngine,
  MmqaConstants
} from './models.js';
import {
  buildBarcodeCardsPdfHtml,
  buildReportPdfHtml,
  openWhatsApp,
  PdfHtmlSanitizer,
  printHtmlAsPdf,
  resolveActiveAppLogoSrc
} from './pdf-export.js';

const esc = PdfHtmlSanitizer.esc;

export function renderLoginScreen(ctx) {
  const { db, state, actions } = ctx;
  const logoSrc = resolveActiveAppLogoSrc(db);
  const pubJadwal = (db.jadwal || []).filter((j) => j.isPublicOnLogin !== false).slice(0, 4);
  const pubJuknis = (db.juknisDocs || []).filter((d) => d.isPublicOnLogin !== false).slice(0, 3);

  return `
  <div class="login-page">
    <div class="login-shell">
      <div class="login-hero">
        <img src="${logoSrc}" alt="Logo MMQA Al-Rifai" />
        <div style="font-size:20px;font-weight:900;letter-spacing:1.2px;margin-top:10px;">MMQA AL-RIFAI</div>
        <div style="font-size:12.5px;opacity:0.9;margin-top:2px;">Madrasah Murottil Al-Qur'an Al-Rifai</div>
        <div style="font-size:11px;opacity:0.75;margin-top:6px;">Sistem Manajemen Terpadu • PWA v1.0.18</div>
        ${state.installPromptEvent ? `<div style="margin-top:12px;"><button type="button" class="btn btn-accent btn-sm" data-action="install-pwa">📲 Pasang Aplikasi ke Layar Utama</button></div>` : ''}
      </div>

      <form class="card" id="login-form">
        <div class="section-title">🔐 Masuk ke Akun MMQA Al-Rifai</div>
        <div class="section-sub">Gunakan akun Dewan Harian, Mu'allim, atau Wali Santri Anda.</div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="field">
            <label for="login-user">Username</label>
            <input class="input" id="login-user" name="username" placeholder="Contoh: admin / muallim1" autocomplete="username" required />
          </div>
          <div class="field">
            <label for="login-pass">Password</label>
            <input class="input" id="login-pass" name="password" type="password" placeholder="Masukkan password" autocomplete="current-password" required />
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Masuk Aplikasi</button>
          <div class="row-between" style="font-size:11.5px;color:var(--text-secondary);">
            <span>Default: <b>admin / 123</b> atau <b>muallim1 / 123</b></span>
            <button type="button" class="btn btn-outline btn-sm" data-action="sync-now">🔄 Sinkron Cloud</button>
          </div>
        </div>
      </form>

      ${pubJadwal.length ? `
      <div class="card">
        <div class="section-title">🗓️ Jadwal Kegiatan Majelis</div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
          ${pubJadwal.map((j) => `
            <div class="list-item">
              <div class="row-between">
                <strong style="font-size:13px;">${esc(j.judul)}</strong>
                <span class="pill">${esc(j.kategori)}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary);">⏰ ${esc(j.hari)} • ${esc(j.jamMulai)}–${esc(j.jamSelesai)} • 📍 ${esc(j.tempat)}</div>
            </div>`).join('')}
        </div>
      </div>` : ''}

      ${pubJuknis.length ? `
      <div class="card">
        <div class="section-title">📘 Juknis & Pengumuman Resmi</div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
          ${pubJuknis.map((d) => `
            <div class="list-item">
              <div class="row-between">
                <strong style="font-size:13px;">${esc(d.judul)}</strong>
                ${d.isAcuanAturan ? '<span class="pill pill-amber">Acuan Aturan</span>' : `<span class="pill">${esc(d.kategori)}</span>`}
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary);">${esc(d.deskripsi)}</div>
            </div>`).join('')}
        </div>
      </div>` : ''}
    </div>
  </div>`;
}

export function renderDashboardScreen(ctx) {
  const { db, state, canAnak } = ctx;
  const gFilter = state.genderFilter || 'ALL';
  const period = state.dashboardPeriod || 'BULANAN';
  const refDate = state.dashboardRefDate || MmqaConstants.todayStr();
  const periodLabel = AttendancePeriodHelper.getPeriodRangeLabel(period, refDate);

  const santriFiltered = db.santri.filter((s) => GenderFilterHelper.matchesPerson(s.jenisKelamin, gFilter));
  const santriIds = new Set(santriFiltered.map((s) => s.id));
  const absInPeriod = db.absensi.filter((a) => AttendancePeriodHelper.matchesPeriod(a.tanggal, period, refDate));
  const absSantri = absInPeriod.filter((a) => a.tipe === 'santri' && santriIds.has(a.targetId));
  const absMuallim = absInPeriod.filter((a) => a.tipe === 'muallim');
  const absDewan = absInPeriod.filter((a) => a.tipe === 'dewan_harian');

  const countStatus = (list) => ({
    h: list.filter((x) => x.status === 'Hadir').length,
    i: list.filter((x) => x.status === 'Izin').length,
    s: list.filter((x) => x.status === 'Sakit').length,
    a: list.filter((x) => x.status === 'Alpha').length,
    late: list.filter((x) => x.terlambat).length,
    total: list.length
  });
  const stS = countStatus(absSantri);
  const stM = countStatus(absMuallim);
  const stD = countStatus(absDewan);
  const pctS = stS.total ? Math.round((stS.h * 100) / stS.total) : 0;

  // Evaluate Problem Santri using JuknisRuleEngine
  const acuan = JuknisRuleEngine.getActiveAcuan(db.juknisDocs);
  const problemList = [];
  for (const s of santriFiltered) {
    const recs = absSantri.filter((a) => a.targetId === s.id);
    if (!recs.length) continue;
    const c = countStatus(recs);
    const pct = Math.round((c.h * 100) / c.total);
    const firqohName = db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-';
    const viol = JuknisRuleEngine.evaluateSantri(s, { hadir: c.h, izin: c.i, sakit: c.s, alpha: c.a }, acuan, firqohName);
    if (viol || c.a >= 1 || c.late >= 2 || pct < 75) {
      const reasons = [];
      if (c.a > 0) reasons.push(`Alpha ${c.a}x`);
      if (c.late > 0) reasons.push(`Telat ${c.late}x`);
      if (pct < 75) reasons.push(`Hadir ${pct}%`);
      if (viol) reasons.push(viol.levelBadge);
      problemList.push({
        santri: s, firqohName, ...c, pct, viol,
        reason: reasons.join(' • '),
        score: (viol ? (viol.severityRank + 1) * 100 : 0) + c.a * 30 + c.late * 10 + (100 - pct)
      });
    }
  }
  problemList.sort((a, b) => b.score - a.score);

  const pemasukan = db.keuangan.filter((k) => k.jenis === 'pemasukan').reduce((acc, k) => acc + (Number(k.nominal) || 0), 0);
  const pengeluaran = db.keuangan.filter((k) => k.jenis === 'pengeluaran').reduce((acc, k) => acc + (Number(k.nominal) || 0), 0);
  const saldo = pemasukan - pengeluaran;

  return `
  <div class="card">
    <div class="row-between">
      <div>
        <div class="section-title">📅 Filter Periode & Putra/Putri</div>
        <div class="section-sub" style="margin:0;">${esc(periodLabel)}${esc(GenderFilterHelper.reportSuffix(gFilter))}</div>
      </div>
      <div class="row">
        ${['ALL', 'Putra', 'Putri'].map((g) => `<button type="button" class="tab-chip ${gFilter === g ? 'active' : ''}" data-action="set-gender" data-val="${g}">${g === 'ALL' ? 'Semua' : g}</button>`).join('')}
      </div>
    </div>
    <div class="tabs-row" style="margin-top:10px;">
      ${['HARIAN', 'MINGGUAN', 'BULANAN', 'SEMESTER', 'TAHUNAN', 'ALL'].map((p) => `<button type="button" class="tab-chip ${period === p ? 'active' : ''}" data-action="set-period" data-val="${p}">${p === 'ALL' ? 'Semua' : p[0] + p.slice(1).toLowerCase()}</button>`).join('')}
    </div>
    ${period !== 'ALL' ? `
    <div class="row" style="margin-top:8px;">
      <button type="button" class="btn btn-outline btn-sm" data-action="shift-period" data-val="-1">◀ Sebelumnya</button>
      <input type="date" class="input" style="max-width:170px;min-height:34px;" value="${esc(refDate)}" data-change="set-ref-date" />
      <button type="button" class="btn btn-outline btn-sm" data-action="shift-period" data-val="1">Berikutnya ▶</button>
    </div>` : ''}
  </div>

  <div class="grid-4">
    <div class="metric-card highlight">
      <div class="metric-label">Kehadiran Santri</div>
      <div class="metric-val">${pctS}%</div>
      <div class="metric-sub">H:${stS.h} • I:${stS.i} • S:${stS.s} • A:${stS.a}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Total Santri Aktif</div>
      <div class="metric-val">${santriFiltered.length}</div>
      <div class="metric-sub">${db.firqoh.length} Firqoh terdaftar</div>
    </div>
    ${canAnak('dashboard_muallim_rekap_view') ? `
    <div class="metric-card">
      <div class="metric-label">Presensi Mu'allim</div>
      <div class="metric-val">${stM.h}/${stM.total || db.muallim.length}</div>
      <div class="metric-sub">I:${stM.i} • S:${stM.s} • A:${stM.a}</div>
    </div>` : ''}
    ${canAnak('dashboard_dewan_rekap_view') ? `
    <div class="metric-card">
      <div class="metric-label">Dewan Harian</div>
      <div class="metric-val">${stD.h}/${stD.total || db.dewanHarian.length}</div>
      <div class="metric-sub">I:${stD.i} • S:${stD.s} • A:${stD.a}</div>
    </div>` : ''}
  </div>

  ${canAnak('dashboard_keuangan_view') ? `
  <div class="card">
    <div class="row-between">
      <div>
        <div class="section-title">💰 Ringkasan Keuangan Majelis</div>
        <div class="section-sub" style="margin:0;">Saldo kas terkini dari Buku Kas & Syahriah</div>
      </div>
      <strong style="font-size:18px;color:var(--brand-primary);">${esc(MmqaConstants.formatRupiah(saldo))}</strong>
    </div>
    <div class="row" style="margin-top:8px;">
      <span class="pill">Masuk: ${esc(MmqaConstants.formatRupiah(pemasukan))}</span>
      <span class="pill pill-rose">Keluar: ${esc(MmqaConstants.formatRupiah(pengeluaran))}</span>
      <span class="pill pill-amber">Syahriah Lunas: ${santriFiltered.filter((s) => s.statusSyahriah === 'Lunas').length}/${santriFiltered.length}</span>
    </div>
  </div>` : ''}

  ${canAnak('dashboard_bermasalah_view') ? `
  <div class="card">
    <div class="row-between" style="margin-bottom:10px;">
      <div>
        <div class="section-title">⚠️ Santri Bermasalah Kehadiran (Acuan: ${esc(acuan.judul)})</div>
        <div class="section-sub" style="margin:0;">Ditemukan ${problemList.length} santri perlu pembinaan pada periode ini.</div>
      </div>
      <div class="row">
        <button type="button" class="btn btn-soft btn-sm" data-action="pdf-problem-santri">🖨️ Cetak PDF</button>
        <button type="button" class="btn btn-wa btn-sm" data-action="wa-problem-santri">📲 Kirim WA</button>
      </div>
    </div>
    ${problemList.length === 0 ? '<div class="pill">Alhamdulillah, tidak ada santri bermasalah pada periode ini.</div>' : `
    <div style="display:flex;flex-direction:column;gap:8px;">
      ${problemList.map((p) => `
        <div class="list-item">
          <div class="row-between">
            <div>
              <strong>${esc(p.santri.nama)}</strong> <span style="font-size:11.5px;color:var(--text-secondary);">(${esc(p.firqohName)})</span>
            </div>
            <span class="pill ${p.viol && p.viol.severityRank >= 2 ? 'pill-rose' : 'pill-amber'}">${esc(p.reason)}</span>
          </div>
          ${p.viol ? `<div style="font-size:12px;color:var(--rose-text);">📌 Konsekuensi Juknis: ${esc(p.viol.konsekuensi)}</div>` : ''}
          <div class="row-between" style="font-size:11.5px;color:var(--text-secondary);">
            <span>H:${p.h} • I:${p.i} • S:${p.s} • A:${p.a} • Telat:${p.late}</span>
            ${p.santri.hpWali ? `<button type="button" class="btn btn-wa btn-sm" data-action="wa-wali-problem" data-id="${esc(p.santri.id)}" data-reason="${esc(p.reason)}">WA Wali</button>` : ''}
          </div>
        </div>`).join('')}
    </div>`}
  </div>` : ''}
  `;
}

export function renderAbsensiScreen(ctx) {
  const { db, state, currentUser, canSubmenu, canAnak } = ctx;
  const sub = state.activeSubmenu.absensi || 'santri';
  const tanggal = state.absTanggal || MmqaConstants.todayStr();
  const sesi = state.absSesi || 'Pagi';
  const firqohId = state.absFirqoh || (currentUser.role === 'muallim' && currentUser.firqohId ? currentUser.firqohId : 'ALL');
  const gFilter = state.genderFilter || 'ALL';
  const cutoff = AttendanceTimeEvaluator.defaultCutoffForSession(sesi, db.adminConfig.permissions);

  const subTabs = db.adminConfig.submenus.absensi.filter((s) => canSubmenu('absensi', s.id));
  const findRec = (tipe, targetId) => db.absensi.find((a) => a.tanggal === tanggal && a.sesi === sesi && a.tipe === tipe && a.targetId === targetId);

  let rowsHtml = '';
  if (sub === 'santri') {
    const list = db.santri.filter((s) =>
      (firqohId === 'ALL' || s.firqohId === firqohId) &&
      GenderFilterHelper.matchesPerson(s.jenisKelamin, gFilter)
    );
    rowsHtml = list.map((s) => {
      const rec = findRec('santri', s.id);
      const st = rec?.status || '';
      const fname = db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-';
      return `
      <div class="list-item">
        <div class="row-between">
          <div>
            <strong>${esc(s.nama)}</strong>
            <div style="font-size:11.5px;color:var(--text-secondary);">NIS: ${esc(s.nis)} • ${esc(fname)} ${rec?.terlambat ? `<span class="pill pill-rose">Telat ${rec.menitTelat}m</span>` : ''}</div>
          </div>
          <div class="row">
            ${['Hadir', 'Izin', 'Sakit', 'Alpha'].map((opt) => `
              <button type="button" class="btn btn-sm ${st === opt ? (opt === 'Alpha' ? 'btn-danger' : opt === 'Hadir' ? 'btn-primary' : 'btn-accent') : 'btn-outline'}"
                data-action="mark-absensi" data-tipe="santri" data-id="${esc(s.id)}" data-firqoh="${esc(s.firqohId)}" data-status="${opt}"
                ${!canAnak('absensi_santri_edit') ? 'disabled' : ''}>${opt[0]}</button>
            `).join('')}
          </div>
        </div>
      </div>`;
    }).join('') || '<div class="pill">Tidak ada santri pada filter ini.</div>';
  } else if (sub === 'muallim') {
    const list = db.muallim.filter((m) => GenderFilterHelper.matchesPerson(m.jenisKelamin, gFilter));
    rowsHtml = list.map((m) => {
      const rec = findRec('muallim', m.id);
      const st = rec?.status || '';
      const fname = db.firqoh.find((f) => f.id === m.firqohId)?.nama || '-';
      return `
      <div class="list-item">
        <div class="row-between">
          <div><strong>${esc(m.nama)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">${esc(fname)} • ${esc(m.bidang)}</div></div>
          <div class="row">
            ${['Hadir', 'Izin', 'Sakit', 'Alpha'].map((opt) => `
              <button type="button" class="btn btn-sm ${st === opt ? (opt === 'Alpha' ? 'btn-danger' : opt === 'Hadir' ? 'btn-primary' : 'btn-accent') : 'btn-outline'}"
                data-action="mark-absensi" data-tipe="muallim" data-id="${esc(m.id)}" data-firqoh="${esc(m.firqohId)}" data-status="${opt}"
                ${!canAnak('absensi_pengurus_edit') ? 'disabled' : ''}>${opt[0]}</button>
            `).join('')}
          </div>
        </div>
      </div>`;
    }).join('');
  } else {
    const list = db.dewanHarian.filter((d) => GenderFilterHelper.matchesPerson(d.jenisKelamin, gFilter));
    rowsHtml = list.map((d) => {
      const rec = findRec('dewan_harian', d.id);
      const st = rec?.status || '';
      return `
      <div class="list-item">
        <div class="row-between">
          <div><strong>${esc(d.nama)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">${esc(d.jabatan)}</div></div>
          <div class="row">
            ${['Hadir', 'Izin', 'Sakit', 'Alpha'].map((opt) => `
              <button type="button" class="btn btn-sm ${st === opt ? (opt === 'Alpha' ? 'btn-danger' : opt === 'Hadir' ? 'btn-primary' : 'btn-accent') : 'btn-outline'}"
                data-action="mark-absensi" data-tipe="dewan_harian" data-id="${esc(d.id)}" data-firqoh="" data-status="${opt}"
                ${!canAnak('absensi_pengurus_edit') ? 'disabled' : ''}>${opt[0]}</button>
            `).join('')}
          </div>
        </div>
      </div>`;
    }).join('');
  }

  return `
  <div class="tabs-row">
    ${subTabs.map((t) => `<button type="button" class="tab-chip ${sub === t.id ? 'active' : ''}" data-action="set-sub" data-menu="absensi" data-sub="${t.id}">${esc(t.label)}</button>`).join('')}
  </div>

  <div class="card">
    <div class="row">
      <div class="field"><label>Tanggal</label><input type="date" class="input" value="${esc(tanggal)}" data-change="abs-tanggal" /></div>
      <div class="field"><label>Sesi (Batas Telat ${esc(cutoff)})</label>
        <select class="select" data-change="abs-sesi">
          ${['Pagi', 'Sore', 'Malam', 'Event Khusus'].map((s) => `<option value="${s}" ${sesi === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      ${sub === 'santri' ? `
      <div class="field"><label>Filter Firqoh</label>
        <select class="select" data-change="abs-firqoh">
          <option value="ALL" ${firqohId === 'ALL' ? 'selected' : ''}>Semua Firqoh</option>
          ${db.firqoh.map((f) => `<option value="${esc(f.id)}" ${firqohId === f.id ? 'selected' : ''}>${esc(f.nama)}</option>`).join('')}
        </select>
      </div>` : ''}
    </div>

    <div class="row" style="margin-top:10px;">
      ${sub === 'santri' && canAnak('absensi_santri_mark_all') ? `<button type="button" class="btn btn-primary btn-sm" data-action="abs-mark-all">✅ Semua Hadir</button>` : ''}
      ${canAnak('absensi_barcode_scan') ? `
        <button type="button" class="btn btn-accent btn-sm" data-action="open-scanner">📷 Scan Barcode/NFC</button>
        <button type="button" class="btn btn-soft btn-sm" data-action="print-barcode-cards">🪪 Cetak Kartu Barcode</button>
      ` : ''}
      <button type="button" class="btn btn-outline btn-sm" data-action="pdf-absensi">🖨️ Cetak PDF</button>
      <button type="button" class="btn btn-wa btn-sm" data-action="wa-absensi">📲 Rekap WA</button>
    </div>
  </div>

  <div class="card" style="display:flex;flex-direction:column;gap:8px;">
    <div class="section-title">Daftar Presensi (${esc(tanggal)} • ${esc(sesi)})</div>
    ${rowsHtml}
  </div>`;
}

export function renderJadwalScreen(ctx) {
  const { db, canAnak } = ctx;
  return `
  <div class="card">
    <div class="row-between">
      <div>
        <div class="section-title">🗓️ Jadwal Kegiatan MMQA Al-Rifai</div>
        <div class="section-sub" style="margin:0;">Total ${db.jadwal.length} jadwal kegiatan aktif</div>
      </div>
      <div class="row">
        ${canAnak('jadwal_manage') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-jadwal">➕ Tambah Jadwal</button>` : ''}
        <button type="button" class="btn btn-soft btn-sm" data-action="pdf-jadwal">🖨️ Cetak PDF</button>
        <button type="button" class="btn btn-wa btn-sm" data-action="wa-jadwal">📲 Share WA</button>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:10px;">
    ${db.jadwal.map((j) => `
      <div class="card">
        <div class="row-between">
          <div>
            <strong>${esc(j.judul)}</strong>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">📅 ${esc(j.hari)} (${esc(j.tanggal)}) • ⏰ ${esc(j.jamMulai)}–${esc(j.jamSelesai)}</div>
            <div style="font-size:12px;color:var(--text-secondary);">📍 ${esc(j.tempat)} • 👤 ${esc(j.penanggungJawab)}</div>
          </div>
          <span class="pill">${esc(j.kategori)}</span>
        </div>
        ${j.keterangan ? `<div style="font-size:12px;margin-top:6px;">${esc(j.keterangan)}</div>` : ''}
        ${canAnak('jadwal_delete') ? `<div class="row" style="margin-top:8px;"><button type="button" class="btn btn-danger btn-sm" data-action="del-jadwal" data-id="${esc(j.id)}">Hapus</button></div>` : ''}
      </div>`).join('')}
  </div>`;
}

export function renderJuknisScreen(ctx) {
  const { db, canAnak } = ctx;
  return `
  <div class="card">
    <div class="row-between">
      <div>
        <div class="section-title">📘 Juknis & Materi Rapat PDF</div>
        <div class="section-sub" style="margin:0;">Dokumen acuan aturan pelanggaran otomatis tersinkron ke Dashboard.</div>
      </div>
      ${canAnak('juknis_upload') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-juknis">➕ Tambah Juknis</button>` : ''}
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:10px;">
    ${db.juknisDocs.map((d) => `
      <div class="card">
        <div class="row-between">
          <div>
            <strong>${esc(d.judul)}</strong>
            <div style="font-size:11.5px;color:var(--text-secondary);">No: ${esc(d.nomorDokumen || '-')} • ${esc(d.tanggal)} • Oleh: ${esc(d.uploadedBy)}</div>
          </div>
          ${d.isAcuanAturan ? '<span class="pill pill-amber">⭐ Acuan Aturan Aktif</span>' : `<span class="pill">${esc(d.kategori)}</span>`}
        </div>
        <p style="font-size:12.5px;margin:8px 0;">${esc(d.deskripsi)}</p>
        ${d.isAcuanAturan ? `
          <div style="font-size:11.5px;background:var(--brand-soft-bg);padding:8px 10px;border-radius:10px;margin-bottom:8px;">
            <strong>Aturan Pelanggaran:</strong> SP1 (A≥${d.batasAlphaSp1}): ${esc(d.konsekuensiSp1)} • SP2 (A≥${d.batasAlphaSp2}): ${esc(d.konsekuensiSp2)} • SP3 (A≥${d.batasAlphaSp3}): ${esc(d.konsekuensiSp3)} • Izin≥${d.batasIzinPeringatan}: ${esc(d.konsekuensiIzin)}
          </div>` : ''}
        <div class="row">
          <button type="button" class="btn btn-soft btn-sm" data-action="pdf-juknis" data-id="${esc(d.id)}">🖨️ Cetak PDF</button>
          ${d.pdfDataUrl ? `<a class="btn btn-outline btn-sm" href="${d.pdfDataUrl}" download="${esc(d.pdfName || 'juknis.pdf')}">⬇️ Unduh Lampiran PDF</a>` : ''}
          ${canAnak('juknis_upload') && !d.isAcuanAturan ? `<button type="button" class="btn btn-outline btn-sm" data-action="set-juknis-acuan" data-id="${esc(d.id)}">⭐ Jadikan Acuan</button>` : ''}
          ${canAnak('juknis_delete') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-juknis" data-id="${esc(d.id)}">Hapus</button>` : ''}
        </div>
      </div>`).join('')}
  </div>`;
}

// Helper for printing core reports
export function exportCorePdf(action, ctx, targetId = '') {
  const { db, state } = ctx;
  const gFilter = state.genderFilter || 'ALL';
  if (action === 'pdf-problem-santri') {
    const period = state.dashboardPeriod || 'BULANAN';
    const refDate = state.dashboardRefDate || MmqaConstants.todayStr();
    const acuan = JuknisRuleEngine.getActiveAcuan(db.juknisDocs);
    const abs = db.absensi.filter((a) => a.tipe === 'santri' && AttendancePeriodHelper.matchesPeriod(a.tanggal, period, refDate));
    const rows = [];
    db.santri.filter((s) => GenderFilterHelper.matchesPerson(s.jenisKelamin, gFilter)).forEach((s) => {
      const recs = abs.filter((a) => a.targetId === s.id);
      if (!recs.length) return;
      const h = recs.filter((x) => x.status === 'Hadir').length;
      const i = recs.filter((x) => x.status === 'Izin').length;
      const sk = recs.filter((x) => x.status === 'Sakit').length;
      const a = recs.filter((x) => x.status === 'Alpha').length;
      const pct = Math.round((h * 100) / recs.length);
      const fname = db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-';
      const viol = JuknisRuleEngine.evaluateSantri(s, { hadir: h, izin: i, sakit: sk, alpha: a }, acuan, fname);
      if (viol || a >= 1 || pct < 75) {
        rows.push([String(rows.length + 1), s.nama, fname, `H:${h} I:${i} S:${sk} A:${a} (${pct}%)`, viol ? viol.levelBadge : 'Perlu Pembinaan', viol ? viol.konsekuensi : 'Evaluasi kehadiran']);
      }
    });
    printHtmlAsPdf(buildReportPdfHtml({
      db, title: 'Rekap Santri Bermasalah Kehadiran',
      metaLine: `Periode: ${AttendancePeriodHelper.getPeriodRangeLabel(period, refDate)}${GenderFilterHelper.reportSuffix(gFilter)}`,
      headers: ['No', 'Nama Santri', 'Firqoh', 'Rekap', 'Status', 'Konsekuensi Juknis'],
      rows
    }));
  } else if (action === 'pdf-absensi') {
    const tgl = state.absTanggal || MmqaConstants.todayStr();
    const sesi = state.absSesi || 'Pagi';
    const sub = state.activeSubmenu.absensi || 'santri';
    const recs = db.absensi.filter((a) => a.tanggal === tgl && a.sesi === sesi && a.tipe === sub);
    const rows = recs.map((r, idx) => {
      const name = sub === 'santri' ? db.santri.find((x) => x.id === r.targetId)?.nama
        : sub === 'muallim' ? db.muallim.find((x) => x.id === r.targetId)?.nama
        : db.dewanHarian.find((x) => x.id === r.targetId)?.nama;
      const fname = db.firqoh.find((f) => f.id === r.firqohId)?.nama || '-';
      return [String(idx + 1), name || r.targetId, fname, r.status, r.terlambat ? `Telat ${r.menitTelat}m` : 'Tepat Waktu', r.catatan || '-'];
    });
    printHtmlAsPdf(buildReportPdfHtml({
      db, title: `Laporan Presensi ${sub.toUpperCase()}`,
      metaLine: `Tanggal: ${tgl} • Sesi: ${sesi}`,
      headers: ['No', 'Nama', 'Firqoh', 'Status', 'Ketepatan', 'Catatan'],
      rows
    }));
  } else if (action === 'pdf-jadwal') {
    const rows = db.jadwal.map((j, idx) => [String(idx + 1), j.judul, j.kategori, `${j.hari} (${j.jamMulai}-${j.jamSelesai})`, j.tempat, j.penanggungJawab]);
    printHtmlAsPdf(buildReportPdfHtml({
      db, title: 'Jadwal Kegiatan MMQA Al-Rifai',
      headers: ['No', 'Kegiatan', 'Kategori', 'Waktu', 'Tempat', 'Penanggung Jawab'],
      rows
    }));
  } else if (action === 'pdf-juknis') {
    const doc = db.juknisDocs.find((d) => d.id === targetId);
    if (!doc) return;
    const rows = [
      ['Judul Dokumen', doc.judul],
      ['Nomor Dokumen', doc.nomorDokumen || '-'],
      ['Kategori / Tanggal', `${doc.kategori} • ${doc.tanggal}`],
      ['Deskripsi / Isi', doc.deskripsi || '-']
    ];
    if (doc.isAcuanAturan) {
      rows.push(['Batas Alpha SP1', `≥ ${doc.batasAlphaSp1}x — ${doc.konsekuensiSp1}`]);
      rows.push(['Batas Alpha SP2', `≥ ${doc.batasAlphaSp2}x — ${doc.konsekuensiSp2}`]);
      rows.push(['Batas Alpha SP3', `≥ ${doc.batasAlphaSp3}x — ${doc.konsekuensiSp3}`]);
      rows.push(['Batas Izin', `≥ ${doc.batasIzinPeringatan}x — ${doc.konsekuensiIzin}`]);
    }
    printHtmlAsPdf(buildReportPdfHtml({ db, title: doc.judul, headers: ['Bagian', 'Uraian'], rows }));
  } else if (action === 'print-barcode-cards') {
    const sub = state.activeSubmenu.absensi || 'santri';
    const cards = sub === 'santri'
      ? db.santri.map((s) => ({
          badge: 'KARTU SANTRI', nama: s.nama,
          detail: `${db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-'} • NIS ${s.nis}`,
          code: MmqaBarcodeEngine.codeFor('santri', s.id, s.idSantri), uidNfc: s.uidNfc || ''
        }))
      : sub === 'muallim'
      ? db.muallim.map((m) => ({
          badge: "KARTU MU'ALLIM", nama: m.nama,
          detail: `${db.firqoh.find((f) => f.id === m.firqohId)?.nama || '-'} • NIY ${m.niy}`,
          code: MmqaBarcodeEngine.codeFor('muallim', m.id, m.idSantri), uidNfc: m.uidNfc || ''
        }))
      : db.dewanHarian.map((d) => ({
          badge: 'KARTU DEWAN HARIAN', nama: d.nama, detail: d.jabatan,
          code: MmqaBarcodeEngine.codeFor('dewan_harian', d.id, d.idSantri), uidNfc: d.uidNfc || ''
        }));
    printHtmlAsPdf(buildBarcodeCardsPdfHtml(db, `Kartu Barcode ${sub.toUpperCase()}`, cards));
  }
}

export function shareCoreWa(action, ctx) {
  const { db, state } = ctx;
  if (action === 'wa-jadwal') {
    const text = `*JADWAL KEGIATAN MMQA AL-RIFAI*\n` +
      db.jadwal.map((j, i) => `${i + 1}. *${j.judul}* (${j.hari} ${j.jamMulai}-${j.jamSelesai}) @ ${j.tempat}`).join('\n');
    openWhatsApp(text);
  } else if (action === 'wa-absensi') {
    const tgl = state.absTanggal || MmqaConstants.todayStr();
    const sesi = state.absSesi || 'Pagi';
    const sub = state.activeSubmenu.absensi || 'santri';
    const recs = db.absensi.filter((a) => a.tanggal === tgl && a.sesi === sesi && a.tipe === sub);
    const h = recs.filter((r) => r.status === 'Hadir').length;
    const i = recs.filter((r) => r.status === 'Izin').length;
    const s = recs.filter((r) => r.status === 'Sakit').length;
    const a = recs.filter((r) => r.status === 'Alpha').length;
    openWhatsApp(`*REKAP PRESENSI ${sub.toUpperCase()} — MMQA AL-RIFAI*\nTanggal: ${tgl} (${sesi})\nHadir: ${h} | Izin: ${i} | Sakit: ${s} | Alpha: ${a}`);
  } else if (action === 'wa-problem-santri') {
    const period = state.dashboardPeriod || 'BULANAN';
    const refDate = state.dashboardRefDate || MmqaConstants.todayStr();
    const acuan = JuknisRuleEngine.getActiveAcuan(db.juknisDocs);
    const abs = db.absensi.filter((a) => a.tipe === 'santri' && AttendancePeriodHelper.matchesPeriod(a.tanggal, period, refDate));
    const lines = [];
    db.santri.forEach((s) => {
      const recs = abs.filter((a) => a.targetId === s.id);
      const a = recs.filter((x) => x.status === 'Alpha').length;
      const i = recs.filter((x) => x.status === 'Izin').length;
      const h = recs.filter((x) => x.status === 'Hadir').length;
      const sk = recs.filter((x) => x.status === 'Sakit').length;
      const viol = JuknisRuleEngine.evaluateSantri(s, { hadir: h, izin: i, sakit: sk, alpha: a }, acuan);
      if (viol || a >= 1) lines.push(`• ${s.nama} — A:${a}, I:${i}, H:${h} ${viol ? `(${viol.levelBadge})` : ''}`);
    });
    openWhatsApp(`*REKAP SANTRI BERMASALAH KEHADIRAN — MMQA AL-RIFAI*\nPeriode: ${AttendancePeriodHelper.getPeriodRangeLabel(period, refDate)}\n` + (lines.join('\n') || 'Nihil'));
  }
}
