// Screens: Materi Perfirqoh, Ujian & Penilaian, Keuangan & Syahriah, Surat Menyurat & Arsip, Inventaris Modern

import { GenderFilterHelper, MmqaConstants } from './models.js';
import {
  buildReportPdfHtml,
  buildSuratPdfHtml,
  downloadCsv,
  PdfHtmlSanitizer,
  printHtmlAsPdf,
  resolveActiveKopLogoSrc
} from './pdf-export.js';

const esc = PdfHtmlSanitizer.esc;

export function renderMateriScreen(ctx) {
  const { db, state, canAnak } = ctx;
  const fId = state.materiFirqoh || 'ALL';
  const list = db.materi.filter((m) => fId === 'ALL' || m.firqohId === fId);
  return `
  <div class="card">
    <div class="row-between">
      <div>
        <div class="section-title">📚 Materi Pembelajaran Perfirqoh</div>
        <div class="section-sub" style="margin:0;">Kelola kitab, bab pembelajaran, target hafalan & capaian.</div>
      </div>
      <div class="row">
        ${canAnak('materi_manage') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-materi">➕ Tambah Materi</button>` : ''}
        <button type="button" class="btn btn-soft btn-sm" data-action="pdf-materi">🖨️ Cetak PDF</button>
      </div>
    </div>
    <div class="tabs-row" style="margin-top:10px;">
      <button type="button" class="tab-chip ${fId === 'ALL' ? 'active' : ''}" data-action="set-materi-firqoh" data-val="ALL">Semua Firqoh</button>
      ${db.firqoh.map((f) => `<button type="button" class="tab-chip ${fId === f.id ? 'active' : ''}" data-action="set-materi-firqoh" data-val="${esc(f.id)}">${esc(f.kode)}</button>`).join('')}
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:10px;">
    ${list.map((m) => {
      const fname = db.firqoh.find((f) => f.id === m.firqohId)?.nama || m.firqohId;
      return `
      <div class="card">
        <div class="row-between">
          <div>
            <strong>${esc(m.kitab)}</strong>
            <div style="font-size:12px;color:var(--text-secondary);">${esc(fname)} • ${esc(m.bab)}</div>
          </div>
          <span class="pill">${Number(m.progress) || 0}%</span>
        </div>
        <div style="font-size:12px;margin-top:6px;">🎯 Target: ${esc(m.target)}</div>
        <div style="height:7px;background:var(--brand-soft-bg);border-radius:99px;overflow:hidden;margin:8px 0;">
          <div style="height:100%;width:${Math.min(100, Number(m.progress) || 0)}%;background:var(--brand-primary);"></div>
        </div>
        <div class="row">
          ${canAnak('materi_manage') ? `<button type="button" class="btn btn-outline btn-sm" data-action="inc-materi" data-id="${esc(m.id)}">+10% Progress</button>` : ''}
          ${canAnak('materi_delete') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-materi" data-id="${esc(m.id)}">Hapus</button>` : ''}
        </div>
      </div>`;
    }).join('') || '<div class="card">Belum ada materi pada firqoh ini.</div>'}
  </div>`;
}

export function renderUjianScreen(ctx) {
  const { db, state, canSubmenu, canAnak } = ctx;
  const sub = state.activeSubmenu.ujian || 'peserta';
  const subTabs = db.adminConfig.submenus.ujian.filter((s) => canSubmenu('ujian', s.id));
  const gFilter = state.genderFilter || 'ALL';
  const santriList = db.santri.filter((s) => GenderFilterHelper.matchesPerson(s.jenisKelamin, gFilter));

  let body = '';
  if (sub === 'peserta') {
    body = `
    <div class="card">
      <div class="section-title">1. Daftar Peserta Ujian (Dari Data Induk)</div>
      <div class="section-sub">Total terdaftar ujian: ${santriList.filter((s) => s.pesertaUjian).length}/${santriList.length} santri.</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${santriList.map((s) => {
          const fname = db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-';
          return `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(s.nama)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">NIS ${esc(s.nis)} • ${esc(fname)}</div></div>
              <button type="button" class="btn btn-sm ${s.pesertaUjian ? 'btn-primary' : 'btn-outline'}"
                data-action="toggle-peserta-ujian" data-id="${esc(s.id)}" ${!canAnak('ujian_peserta_toggle') ? 'disabled' : ''}>
                ${s.pesertaUjian ? '✅ Peserta Aktif' : 'Non-Peserta'}
              </button>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  } else if (sub === 'rekapan') {
    const peserta = santriList.filter((s) => s.pesertaUjian);
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div>
          <div class="section-title">2. Rekapan Nilai Rubrik & Predikat Otomatis</div>
          <div class="section-sub" style="margin:0;">Mumtaz (≥90) • Jayyid Jiddan (≥80) • Jayyid (≥70) • Maqbul (≥60) • Rosib (&lt;60)</div>
        </div>
        <div class="row">
          <button type="button" class="btn btn-soft btn-sm" data-action="pdf-ujian">🖨️ Cetak PDF</button>
          ${canAnak('ujian_export_csv') ? `<button type="button" class="btn btn-outline btn-sm" data-action="csv-ujian">📥 CSV</button>` : ''}
          ${canAnak('ujian_share_chat') ? `<button type="button" class="btn btn-primary btn-sm" data-action="share-ujian-chat">💬 Kirim Chat</button>` : ''}
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${peserta.map((s) => {
          const n = db.nilaiUjian.find((x) => x.santriId === s.id);
          const fname = db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-';
          return `
          <div class="list-item">
            <div class="row-between">
              <div>
                <strong>${esc(s.nama)}</strong>
                <div style="font-size:11.5px;color:var(--text-secondary);">${esc(fname)} ${n?.catatan ? `• ${esc(n.catatan)}` : ''}</div>
              </div>
              <div class="row">
                ${n ? `<span class="pill">${Number(n.nilaiAkhir).toFixed(1)} (${esc(n.predikat)})</span>` : '<span class="pill pill-amber">Belum Dinilai</span>'}
                ${canAnak('ujian_input_nilai') ? `<button type="button" class="btn btn-outline btn-sm" data-action="modal-nilai" data-id="${esc(s.id)}">✏️ Nilai</button>` : ''}
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  } else if (sub === 'materi_ujian') {
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div class="section-title">3. Materi Ujian Perfirqoh</div>
        ${canAnak('ujian_materi_manage') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-ujian-materi">➕ Tambah</button>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${db.ujianMateri.map((u) => {
          const fname = db.firqoh.find((f) => f.id === u.firqohId)?.nama || '-';
          return `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(u.namaUjian)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">${esc(fname)} • Kitab: ${esc(u.kitab)} • KKM: ${u.kkm}</div></div>
              ${canAnak('ujian_materi_manage') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-ujian-materi" data-id="${esc(u.id)}">Hapus</button>` : ''}
            </div>
            <div style="font-size:12px;">${esc(u.keterangan)}</div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  } else {
    const totalBobot = db.ujianFormat.reduce((a, f) => a + (Number(f.bobot) || 0), 0);
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div>
          <div class="section-title">4. Format & Bobot Penilaian Rubrik</div>
          <div class="section-sub" style="margin:0;">Total bobot saat ini: <strong>${totalBobot}%</strong> (ideal 100%)</div>
        </div>
        ${canAnak('ujian_rubrik_manage') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-rubrik">➕ Tambah Aspek</button>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${db.ujianFormat.map((f) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(f.aspek)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">${esc(f.deskripsi)}</div></div>
              <div class="row">
                <span class="pill">${f.bobot}%</span>
                ${canAnak('ujian_rubrik_manage') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-rubrik" data-id="${esc(f.id)}">Hapus</button>` : ''}
              </div>
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  }

  return `
  <div class="tabs-row">
    ${subTabs.map((t) => `<button type="button" class="tab-chip ${sub === t.id ? 'active' : ''}" data-action="set-sub" data-menu="ujian" data-sub="${t.id}">${esc(t.label)}</button>`).join('')}
  </div>
  ${body}`;
}

export function renderKeuanganScreen(ctx) {
  const { db, state, canSubmenu, canAnak } = ctx;
  const sub = state.activeSubmenu.keuangan || 'kas';
  const subTabs = db.adminConfig.submenus.keuangan.filter((s) => canSubmenu('keuangan', s.id));
  const pemasukan = db.keuangan.filter((k) => k.jenis === 'pemasukan').reduce((a, b) => a + (Number(b.nominal) || 0), 0);
  const pengeluaran = db.keuangan.filter((k) => k.jenis === 'pengeluaran').reduce((a, b) => a + (Number(b.nominal) || 0), 0);
  const saldo = pemasukan - pengeluaran;
  const syahriahNom = Number(db.adminConfig.permissions.syahriahNominal) || 150000;

  let body = '';
  if (sub === 'kas') {
    body = `
    <div class="grid-3">
      <div class="metric-card highlight"><div class="metric-label">Saldo Kas</div><div class="metric-val" style="font-size:18px;">${esc(MmqaConstants.formatRupiah(saldo))}</div></div>
      <div class="metric-card"><div class="metric-label">Total Pemasukan</div><div class="metric-val" style="font-size:18px;color:var(--brand-primary);">${esc(MmqaConstants.formatRupiah(pemasukan))}</div></div>
      <div class="metric-card"><div class="metric-label">Total Pengeluaran</div><div class="metric-val" style="font-size:18px;color:var(--rose-text);">${esc(MmqaConstants.formatRupiah(pengeluaran))}</div></div>
    </div>
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div class="section-title">Riwayat Transaksi Kas</div>
        <div class="row">
          ${canAnak('keuangan_kas_tambah') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-kas">➕ Catat Kas</button>` : ''}
          <button type="button" class="btn btn-soft btn-sm" data-action="pdf-kas">🖨️ PDF</button>
          ${canAnak('keuangan_export_share') ? `
            <button type="button" class="btn btn-outline btn-sm" data-action="csv-kas">📥 CSV</button>
            <button type="button" class="btn btn-outline btn-sm" data-action="share-kas-chat">💬 Chat</button>` : ''}
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${db.keuangan.map((k) => `
          <div class="list-item">
            <div class="row-between">
              <div>
                <strong>${esc(k.kategori)}</strong> <span class="pill ${k.jenis === 'pemasukan' ? '' : 'pill-rose'}">${k.jenis === 'pemasukan' ? 'Masuk' : 'Keluar'}</span>
                <div style="font-size:11.5px;color:var(--text-secondary);">${esc(k.tanggal)} • ${esc(k.keterangan)} • ${esc(k.pencatat)}</div>
              </div>
              <div class="row">
                <strong>${esc(MmqaConstants.formatRupiah(k.nominal))}</strong>
                ${canAnak('keuangan_kas_hapus') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-kas" data-id="${esc(k.id)}">Hapus</button>` : ''}
              </div>
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  } else {
    const gFilter = state.genderFilter || 'ALL';
    const list = db.santri.filter((s) => GenderFilterHelper.matchesPerson(s.jenisKelamin, gFilter));
    const lunasCount = list.filter((s) => s.statusSyahriah === 'Lunas').length;
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div>
          <div class="section-title">Kontrol Syahriah Santri (${esc(MmqaConstants.formatRupiah(syahriahNom))}/bulan)</div>
          <div class="section-sub" style="margin:0;">Lunas: ${lunasCount}/${list.length} santri • Menandai lunas otomatis menambah pemasukan kas.</div>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-action="pdf-syahriah">🖨️ Cetak PDF</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${list.map((s) => {
          const fname = db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-';
          const lunas = s.statusSyahriah === 'Lunas';
          return `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(s.nama)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">${esc(fname)} • Wali: ${esc(s.wali)}</div></div>
              <button type="button" class="btn btn-sm ${lunas ? 'btn-primary' : 'btn-outline'}"
                data-action="toggle-syahriah" data-id="${esc(s.id)}" ${!canAnak('keuangan_syahriah_toggle') ? 'disabled' : ''}>
                ${lunas ? '✅ Lunas' : '⏳ Belum Lunas'}
              </button>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  return `
  <div class="tabs-row">
    ${subTabs.map((t) => `<button type="button" class="tab-chip ${sub === t.id ? 'active' : ''}" data-action="set-sub" data-menu="keuangan" data-sub="${t.id}">${esc(t.label)}</button>`).join('')}
  </div>
  ${body}`;
}

export function renderSuratScreen(ctx) {
  const { db, state, canSubmenu, canAnak } = ctx;
  const sub = state.activeSubmenu.surat || 'buat';
  const subTabs = db.adminConfig.submenus.surat.filter((s) => canSubmenu('surat', s.id));
  const d = state.suratDraft;
  const kopLogo = resolveActiveKopLogoSrc(db);

  let body = '';
  if (sub === 'buat') {
    body = `
    <div class="card">
      <div class="section-title">✉️ Editor Surat Resmi MMQA Al-Rifai</div>
      <div class="section-sub">Pilih template atau sunting langsung. Cetakan PDF otomatis bebas baris kosong & memakai Logo Kop aktif.</div>
      <div class="tabs-row" style="margin-bottom:10px;">
        ${db.suratTemplates.map((t) => `<button type="button" class="tab-chip" data-action="apply-surat-tpl" data-id="${esc(t.id)}">📄 ${esc(t.kodeSurat)}: ${esc(t.nama)}</button>`).join('')}
      </div>
      <div class="grid-2">
        <div class="field"><label>Kode Surat</label>
          <select class="select" data-draft="kodeSurat">
            <option value="A" ${d.kodeSurat === 'A' ? 'selected' : ''}>Kode A — Undangan</option>
            <option value="B" ${d.kodeSurat === 'B' ? 'selected' : ''}>Kode B — Permohonan & Pemberitahuan</option>
            <option value="C" ${d.kodeSurat === 'C' ? 'selected' : ''}>Kode C — Instruksi</option>
          </select>
        </div>
        <div class="field"><label>Nomor Surat</label><input class="input" value="${esc(d.nomorSurat)}" data-draft="nomorSurat" /></div>
        <div class="field"><label>Kota</label><input class="input" value="${esc(d.kotaTanggal)}" data-draft="kotaTanggal" /></div>
        <div class="field"><label>Tanggal</label><input type="date" class="input" value="${esc(d.tanggal)}" data-draft="tanggal" /></div>
        <div class="field"><label>Perihal</label><input class="input" value="${esc(d.perihal)}" data-draft="perihal" /></div>
        <div class="field"><label>Lampiran</label><input class="input" value="${esc(d.lampiran)}" data-draft="lampiran" /></div>
        <div class="field"><label>Tujuan (Yth.)</label><input class="input" value="${esc(d.tujuan)}" data-draft="tujuan" /></div>
        <div class="field"><label>Ketua Penandatangan</label><input class="input" value="${esc(d.penandatangan)}" data-draft="penandatangan" /></div>
      </div>
      <div class="field" style="margin-top:8px;">
        <label>Isi Surat</label>
        <textarea class="textarea" style="min-height:140px;" data-draft="isi">${esc(d.isi)}</textarea>
      </div>
      <div class="row" style="margin-top:10px;">
        ${canAnak('surat_terbitkan') ? `<button type="button" class="btn btn-primary" data-action="save-surat-arsip">💾 Simpan ke Arsip</button>` : ''}
        ${canAnak('surat_cetak_pdf') ? `<button type="button" class="btn btn-accent" data-action="print-surat-draft">🖨️ Cetak PDF (Tanpa Baris Kosong)</button>` : ''}
      </div>
    </div>

    <div class="surat-paper">
      <div class="surat-kop">
        <img src="${kopLogo}" alt="Logo Kop" />
        <div style="flex:1;text-align:center;">
          <div style="font-size:12px;font-weight:800;">${esc(d.kopBaris1)}</div>
          <div style="font-size:15px;font-weight:900;">${esc(d.kopBaris2)}</div>
          <div style="font-size:10.5px;color:#475569;">${esc(d.kopBaris3)}</div>
        </div>
      </div>
      <div style="font-size:12px;margin-bottom:8px;">
        <div><strong>Nomor:</strong> ${esc(d.nomorSurat)} &nbsp;|&nbsp; ${esc(d.kotaTanggal)}, ${esc(d.tanggal)}</div>
        <div><strong>Perihal:</strong> ${esc(d.perihal)}</div>
        <div style="margin-top:6px;"><strong>Kepada Yth.</strong> ${esc(d.tujuan)}</div>
      </div>
      <div style="font-size:12.5px;line-height:1.5;">
        ${PdfHtmlSanitizer.sanitizeDocumentLinesToParagraphHtml(d.isi)}
      </div>
    </div>`;
  } else if (sub === 'arsip') {
    body = `
    <div class="card">
      <div class="section-title">📂 Arsip Surat Resmi (${db.suratArsip.length})</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
        ${db.suratArsip.map((s) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(s.perihal)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">${esc(s.nomorSurat)} • ${esc(s.tanggal)} • Yth. ${esc(s.tujuan)}</div></div>
              <span class="pill">${esc(MmqaConstants.getKodeSuratLabel(s.kodeSurat))}</span>
            </div>
            <div class="row">
              <button type="button" class="btn btn-soft btn-sm" data-action="print-surat-arsip" data-id="${esc(s.id)}">🖨️ Cetak PDF</button>
              ${canAnak('surat_arsip_hapus') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-surat-arsip" data-id="${esc(s.id)}">Hapus</button>` : ''}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  } else {
    body = `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <div class="section-title">📑 Template Surat (${db.suratTemplates.length})</div>
        ${canAnak('surat_template_kelola') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-surat-tpl">➕ Tambah Template</button>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${db.suratTemplates.map((t) => `
          <div class="list-item">
            <div class="row-between">
              <div><strong>${esc(t.nama)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">${esc(MmqaConstants.getKodeSuratLabel(t.kodeSurat))} • ${esc(t.perihalDefault)}</div></div>
              <button type="button" class="btn btn-soft btn-sm" data-action="apply-surat-tpl" data-id="${esc(t.id)}">Pakai</button>
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  }

  return `
  <div class="tabs-row">
    ${subTabs.map((t) => `<button type="button" class="tab-chip ${sub === t.id ? 'active' : ''}" data-action="set-sub" data-menu="surat" data-sub="${t.id}">${esc(t.label)}</button>`).join('')}
  </div>
  ${body}`;
}

export function renderInventarisScreen(ctx) {
  const { db, canAnak } = ctx;
  const totalVal = db.inventaris.reduce((a, i) => a + (Number(i.nilaiEstimasi) || 0), 0);
  const totalUnit = db.inventaris.reduce((a, i) => a + (Number(i.jumlah) || 0), 0);
  return `
  <div class="grid-2">
    <div class="metric-card highlight"><div class="metric-label">Total Valuasi Aset</div><div class="metric-val" style="font-size:20px;">${esc(MmqaConstants.formatRupiah(totalVal))}</div></div>
    <div class="metric-card"><div class="metric-label">Total Aset & Unit</div><div class="metric-val">${db.inventaris.length} jenis (${totalUnit} unit)</div></div>
  </div>
  <div class="card">
    <div class="row-between" style="margin-bottom:10px;">
      <div class="section-title">🏛️ Daftar Inventaris Majelis</div>
      <div class="row">
        ${canAnak('inventaris_kelola') ? `<button type="button" class="btn btn-primary btn-sm" data-action="modal-inv">➕ Tambah Aset</button>` : ''}
        <button type="button" class="btn btn-soft btn-sm" data-action="pdf-inv">🖨️ PDF</button>
        ${canAnak('inventaris_export') ? `<button type="button" class="btn btn-outline btn-sm" data-action="csv-inv">📥 CSV</button>` : ''}
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;">
      ${db.inventaris.map((i) => `
        <div class="list-item">
          <div class="row-between">
            <div>
              <strong>${esc(i.nama)}</strong> <span style="font-size:11.5px;color:var(--text-secondary);">(${esc(i.kodeAset)})</span>
              <div style="font-size:11.5px;color:var(--text-secondary);">${esc(i.kategori)} • ${i.jumlah} ${esc(i.satuan)} • 📍 ${esc(i.lokasi)} • PJ: ${esc(i.pj)}</div>
            </div>
            <div class="row">
              <span class="pill ${i.kondisi === 'Baik' ? '' : i.kondisi === 'Rusak' ? 'pill-rose' : 'pill-amber'}">${esc(i.kondisi)}</span>
              <strong>${esc(MmqaConstants.formatRupiah(i.nilaiEstimasi))}</strong>
              ${canAnak('inventaris_hapus') ? `<button type="button" class="btn btn-danger btn-sm" data-action="del-inv" data-id="${esc(i.id)}">Hapus</button>` : ''}
            </div>
          </div>
        </div>`).join('')}
    </div>
  </div>`;
}

export function exportAcademicData(action, ctx, targetId = '') {
  const { db, state } = ctx;
  if (action === 'pdf-materi') {
    const rows = db.materi.map((m, i) => [String(i + 1), db.firqoh.find((f) => f.id === m.firqohId)?.nama || '-', m.kitab, m.bab, m.target, `${m.progress}%`]);
    printHtmlAsPdf(buildReportPdfHtml({ db, title: 'Materi Pembelajaran Perfirqoh', headers: ['No', 'Firqoh', 'Kitab', 'Bab', 'Target', 'Progress'], rows }));
  } else if (action === 'pdf-ujian' || action === 'csv-ujian') {
    const rows = db.santri.filter((s) => s.pesertaUjian).map((s, i) => {
      const n = db.nilaiUjian.find((x) => x.santriId === s.id);
      return [String(i + 1), s.nis, s.nama, db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-', n ? Number(n.nilaiAkhir).toFixed(1) : '-', n ? n.predikat : 'Belum Dinilai', n?.catatan || '-'];
    });
    const headers = ['No', 'NIS', 'Nama Santri', 'Firqoh', 'Nilai Akhir', 'Predikat', 'Catatan'];
    if (action === 'csv-ujian') downloadCsv('rekapan-ujian-mmqa.csv', headers, rows);
    else printHtmlAsPdf(buildReportPdfHtml({ db, title: 'Rekapan Hasil Ujian & Penilaian', headers, rows }));
  } else if (action === 'pdf-kas' || action === 'csv-kas') {
    const rows = db.keuangan.map((k, i) => [String(i + 1), k.tanggal, k.jenis.toUpperCase(), k.kategori, MmqaConstants.formatRupiah(k.nominal), k.keterangan, k.pencatat]);
    const headers = ['No', 'Tanggal', 'Jenis', 'Kategori', 'Nominal', 'Keterangan', 'Pencatat'];
    if (action === 'csv-kas') downloadCsv('buku-kas-mmqa.csv', headers, rows);
    else printHtmlAsPdf(buildReportPdfHtml({ db, title: 'Laporan Buku Kas Majelis', headers, rows }));
  } else if (action === 'pdf-syahriah') {
    const rows = db.santri.map((s, i) => [String(i + 1), s.nis, s.nama, db.firqoh.find((f) => f.id === s.firqohId)?.nama || '-', s.wali, s.statusSyahriah]);
    printHtmlAsPdf(buildReportPdfHtml({ db, title: 'Kontrol Syahriah Santri', headers: ['No', 'NIS', 'Nama Santri', 'Firqoh', 'Wali', 'Status'], rows }));
  } else if (action === 'print-surat-draft') {
    printHtmlAsPdf(buildSuratPdfHtml(db, state.suratDraft));
  } else if (action === 'print-surat-arsip') {
    const s = db.suratArsip.find((x) => x.id === targetId);
    if (s) printHtmlAsPdf(buildSuratPdfHtml(db, s));
  } else if (action === 'pdf-inv' || action === 'csv-inv') {
    const rows = db.inventaris.map((x, i) => [String(i + 1), x.kodeAset, x.nama, x.kategori, `${x.jumlah} ${x.satuan}`, x.lokasi, x.kondisi, MmqaConstants.formatRupiah(x.nilaiEstimasi)]);
    const headers = ['No', 'Kode', 'Nama Aset', 'Kategori', 'Jumlah', 'Lokasi', 'Kondisi', 'Estimasi'];
    if (action === 'csv-inv') downloadCsv('inventaris-mmqa.csv', headers, rows);
    else printHtmlAsPdf(buildReportPdfHtml({ db, title: 'Daftar Inventaris Modern', headers, rows }));
  }
}
