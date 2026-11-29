// 100% compatible JS port of MmqaModels.kt + MmqaBranding.kt

export const MmqaConstants = {
  GOOGLE_SHEET_ID: '17q_0Ms9D4kACfs7K5sqU7VP9jmXq8b0SQDNDC8zf6Z8',
  DEFAULT_GAS_WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbxzzhSwMzRw53zqnk_z9xjAuWf8G-3QsZR9qcV-m_rHENz8bZuNiTrhkE_LV8MTgtsxsg/exec',
  SHEET_NAMES: [
    'users', 'santri', 'muallim', 'dewanHarian', 'firqoh',
    'absensi', 'materi', 'ujianMateri', 'ujianFormat',
    'nilaiUjian', 'keuangan', 'suratTemplates', 'suratArsip',
    'inventaris', 'personalia', 'juknisDocs', 'jadwal',
    'chatChannels', 'chatMessages', 'adminConfig'
  ],
  todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },
  nowTimeHm() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  },
  nowTimeHms() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  },
  formatRupiah(amount) {
    const n = Number(amount) || 0;
    return 'Rp ' + n.toLocaleString('id-ID');
  },
  getPredikatNilai(nilai) {
    const v = Number(nilai) || 0;
    if (v >= 90) return 'Mumtaz';
    if (v >= 80) return 'Jayyid Jiddan';
    if (v >= 70) return 'Jayyid';
    if (v >= 60) return 'Maqbul';
    return 'Rosib';
  },
  getKodeSuratLabel(kode) {
    if (kode === 'A') return 'Kode A — Undangan';
    if (kode === 'B') return 'Kode B — Permohonan & Pemberitahuan';
    if (kode === 'C') return 'Kode C — Instruksi';
    return `Kode ${kode}`;
  },
  normalizeIndoPhoneForWa(rawPhone) {
    const digits = String(rawPhone || '').replace(/\D/g, '');
    if (digits.length < 8) return '';
    if (digits.startsWith('62')) return digits;
    if (digits.startsWith('0')) return '62' + digits.slice(1);
    if (digits.startsWith('8')) return '62' + digits;
    return digits;
  },
  matchesRoleAccess(allowedRole, userRole) {
    if (allowedRole === 'all') return true;
    if (allowedRole === 'pengurus') return userRole === 'dewan_harian' || userRole === 'muallim';
    return allowedRole === userRole;
  },
  uid(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }
};

export const MmqaThemePresets = [
  { id: 'emerald', name: 'Emerald Al-Rifai', subtitle: 'Hijau zamrud klasik & emas madrasah', isDark: false, themeColor: '#064E3B', dots: ['#065F46', '#D97706', '#ECFDF5'] },
  { id: 'sapphire', name: 'Royal Sapphire', subtitle: 'Biru safir modern & aksen emas hangat', isDark: false, themeColor: '#1E40AF', dots: ['#1D4ED8', '#F59E0B', '#EFF6FF'] },
  { id: 'teal', name: 'Teal Oasis', subtitle: 'Hijau tosca segar & aksen terakota', isDark: false, themeColor: '#0F766E', dots: ['#0F766E', '#EA580C', '#F0FDFA'] },
  { id: 'sand', name: 'Warm Sand & Gold', subtitle: 'Nuansa islami hangat krem & perunggu', isDark: false, themeColor: '#7C2D12', dots: ['#7C2D12', '#D97706', '#FFFBEB'] },
  { id: 'obsidian', name: 'Midnight Obsidian', subtitle: 'Mode gelap elegan & pendar zamrud-emas', isDark: true, themeColor: '#0B1120', dots: ['#10B981', '#FBBF24', '#0B1120'] }
];

export const MmqaBackgroundPresets = [
  { id: 'default', name: 'Polos Modern', desc: 'Bersih & fokus bacaan' },
  { id: 'geometry', name: 'Geometri Islami', desc: 'Pola halus elegan' },
  { id: 'gradient', name: 'Gradien Lembut', desc: 'Gradasi warna tema modern' },
  { id: 'aurora', name: 'Aurora Cahaya', desc: 'Pendar cahaya modern' }
];

export const GenderFilterHelper = {
  ALL: 'ALL',
  PUTRA: 'Putra',
  PUTRI: 'Putri',
  normalizePersonGender(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'p' || s.includes('putri') || s.includes('perempuan') || s.includes('banat') || s === 'wanita') return 'Putri';
    return 'Putra';
  },
  normalizeFirqohGender(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (!s || s === 'umum' || s === 'semua' || s === 'all' || s === 'campuran') return '';
    if (s === 'p' || s.includes('putri') || s.includes('perempuan') || s.includes('banat')) return 'Putri';
    if (s === 'l' || s.includes('putra') || s.includes('laki') || s.includes('banin')) return 'Putra';
    return '';
  },
  matchesPerson(personGender, filter) {
    if (!filter || filter === 'ALL') return true;
    return this.normalizePersonGender(personGender) === filter;
  },
  matchesFirqoh(firqoh, filter, santriList = []) {
    if (!filter || filter === 'ALL') return true;
    const fg = this.normalizeFirqohGender(firqoh?.jenisKelamin);
    if (fg) return fg === filter;
    const members = santriList.filter((s) => s.firqohId === firqoh.id);
    if (members.length === 0) return true;
    return members.some((s) => this.matchesPerson(s.jenisKelamin, filter));
  },
  reportSuffix(filter) {
    if (filter === 'Putra') return ' • Putra';
    if (filter === 'Putri') return ' • Putri';
    return '';
  }
};

export const AttendancePeriodHelper = {
  BULAN: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  parseDate(ymd) {
    const [y, m, d] = String(ymd || MmqaConstants.todayStr()).slice(0, 10).split('-').map(Number);
    return new Date(y || 2026, (m || 1) - 1, d || 1);
  },
  formatDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  },
  getPeriodBounds(period, refDate) {
    const p = String(period || 'ALL').toUpperCase();
    const d = this.parseDate(refDate);
    if (p === 'HARIAN') {
      const s = this.formatDate(d);
      return [s, s];
    }
    if (p === 'MINGGUAN') {
      const start = new Date(d);
      const day = start.getDay();
      const diff = (day === 0 ? -6 : 1 - day);
      start.setDate(start.getDate() + diff);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return [this.formatDate(start), this.formatDate(end)];
    }
    if (p === 'BULANAN') {
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return [this.formatDate(start), this.formatDate(end)];
    }
    if (p === 'SEMESTER') {
      const y = d.getFullYear();
      return d.getMonth() <= 5 ? [`${y}-01-01`, `${y}-06-30`] : [`${y}-07-01`, `${y}-12-31`];
    }
    if (p === 'TAHUNAN') {
      const y = d.getFullYear();
      return [`${y}-01-01`, `${y}-12-31`];
    }
    return null;
  },
  matchesPeriod(recordDate, period, refDate) {
    const bounds = this.getPeriodBounds(period, refDate);
    if (!bounds) return true;
    const clean = String(recordDate || '').trim().slice(0, 10);
    if (clean.length !== 10) return false;
    return clean >= bounds[0] && clean <= bounds[1];
  },
  shiftReferenceDate(period, refDate, delta) {
    const p = String(period || 'ALL').toUpperCase();
    if (p === 'ALL' || !delta) return refDate;
    const d = this.parseDate(refDate);
    if (p === 'HARIAN') d.setDate(d.getDate() + delta);
    else if (p === 'MINGGUAN') d.setDate(d.getDate() + delta * 7);
    else if (p === 'BULANAN') d.setMonth(d.getMonth() + delta);
    else if (p === 'SEMESTER') d.setMonth(d.getMonth() + delta * 6);
    else if (p === 'TAHUNAN') d.setFullYear(d.getFullYear() + delta);
    return this.formatDate(d);
  },
  getPeriodRangeLabel(period, refDate) {
    const p = String(period || 'ALL').toUpperCase();
    const d = this.parseDate(refDate);
    const bounds = this.getPeriodBounds(p, refDate);
    if (p === 'HARIAN') return `Harian • ${bounds[0]}`;
    if (p === 'MINGGUAN') return `Mingguan • ${bounds[0]} s/d ${bounds[1]}`;
    if (p === 'BULANAN') return `Bulanan • ${this.BULAN[d.getMonth()]} ${d.getFullYear()}`;
    if (p === 'SEMESTER') return `Semester ${d.getMonth() <= 5 ? 'Genap (Jan–Jun)' : 'Ganjil (Jul–Des)'} ${d.getFullYear()}`;
    if (p === 'TAHUNAN') return `Tahunan • Tahun ${d.getFullYear()}`;
    return 'Semua Waktu (Akumulasi)';
  }
};

export const AttendanceTimeEvaluator = {
  parseMinutes(str) {
    const m = String(str || '').trim().replace('.', ':').match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  },
  defaultCutoffForSession(sesi, permissions = {}) {
    const s = String(sesi || '').trim().toLowerCase();
    if (s === 'pagi') return permissions.batasTelatPagi || '05:30';
    if (s === 'sore') return permissions.batasTelatSore || '16:00';
    if (s === 'malam') return permissions.batasTelatMalam || '19:30';
    return permissions.batasTelatEvent || '08:00';
  },
  evaluateScanTiming(scanTime, cutoffTime, status) {
    if (status !== 'Hadir') return { waktuScan: scanTime, batasWaktu: cutoffTime, terlambat: false, menitTelat: 0 };
    const scanMin = this.parseMinutes(scanTime);
    const cutMin = this.parseMinutes(cutoffTime);
    if (scanMin == null || cutMin == null) return { waktuScan: scanTime, batasWaktu: cutoffTime, terlambat: false, menitTelat: 0 };
    const diff = scanMin - cutMin;
    return { waktuScan: scanTime, batasWaktu: cutoffTime, terlambat: diff > 0, menitTelat: Math.max(0, diff) };
  }
};

export const JuknisRuleEngine = {
  getActiveAcuan(docs = []) {
    return docs.find((d) => d.isAcuanAturan) ||
      docs.find((d) => /peraturan|juknis/i.test(d.kategori || '')) ||
      {
        id: 'JUK-DEFAULT-RULE',
        judul: 'Juknis Tata Tertib & Kehadiran MMQA Al-Rifai',
        batasAlphaSp1: 3,
        batasAlphaSp2: 5,
        batasAlphaSp3: 8,
        batasIzinPeringatan: 4,
        konsekuensiSp1: "Teguran lisan Mu'allim & pembinaan adab harian",
        konsekuensiSp2: 'Surat Peringatan (SP-1) & pemanggilan wali santri',
        konsekuensiSp3: 'Sidang Dewan Harian & takzir khusus / skorsing',
        konsekuensiIzin: 'Klarifikasi wali santri & pembatasan izin keluar'
      };
  },
  evaluateSantri(santri, counts, acuan, firqohName = '') {
    const sp1 = Math.max(1, Number(acuan.batasAlphaSp1) || 3);
    const sp2 = Math.max(sp1 + 1, Number(acuan.batasAlphaSp2) || 5);
    const sp3 = Math.max(sp2 + 1, Number(acuan.batasAlphaSp3) || 8);
    const maxIzin = Math.max(1, Number(acuan.batasIzinPeringatan) || 4);
    const { hadir = 0, izin = 0, sakit = 0, alpha = 0 } = counts;
    const reasons = [];
    const actions = [];
    let severity = -1;
    let badge = '';

    if (alpha >= sp3) { severity = 3; badge = `TINGKAT BERAT (A≥${sp3})`; reasons.push(`Alpha ${alpha}x (≥${sp3})`); actions.push(acuan.konsekuensiSp3); }
    else if (alpha >= sp2) { severity = 2; badge = `PERINGATAN 2 (A≥${sp2})`; reasons.push(`Alpha ${alpha}x (≥${sp2})`); actions.push(acuan.konsekuensiSp2); }
    else if (alpha >= sp1) { severity = 1; badge = `PERINGATAN 1 (A≥${sp1})`; reasons.push(`Alpha ${alpha}x (≥${sp1})`); actions.push(acuan.konsekuensiSp1); }

    if (izin >= maxIzin) {
      if (severity < 0) { severity = 0; badge = `BATAS IZIN (I≥${maxIzin})`; }
      reasons.push(`Izin ${izin}x (≥${maxIzin})`);
      actions.push(acuan.konsekuensiIzin);
    }
    if (severity < 0) return null;
    const uniqueActions = [...new Set(actions.filter(Boolean))];
    return {
      santri, firqohName, hadir, izin, sakit, alpha,
      severityRank: severity,
      levelBadge: badge,
      pelanggaranSummary: reasons.join(' • '),
      konsekuensi: uniqueActions.join(' + '),
      acuanJudul: acuan.judul
    };
  }
};

export const MmqaBarcodeEngine = {
  normalizeUid(raw) {
    return String(raw || '').replace(/[:\-\s]/g, '').toUpperCase();
  },
  codeFor(tipe, targetId, customId = '') {
    const custom = String(customId || '').trim();
    if (custom) return custom;
    const p = tipe === 'santri' ? 'SNT' : tipe === 'muallim' ? 'MLM' : 'DWH';
    return `MMQA|${p}|${targetId}`;
  },
  resolveScannedCode(db, rawCode) {
    const clean = String(rawCode || '').trim();
    if (!clean) return null;
    const normUid = this.normalizeUid(clean);

    // 1. Standard MMQA|TYPE|ID
    const parts = clean.split('|');
    if (parts.length === 3 && parts[0].toUpperCase() === 'MMQA') {
      const p = parts[1].toUpperCase();
      const id = parts[2];
      if (p === 'SNT') {
        const s = db.santri.find((x) => x.id === id);
        if (s) return { tipe: 'santri', targetId: s.id, nama: s.nama, firqohId: s.firqohId, codeValue: clean };
      } else if (p === 'MLM') {
        const m = db.muallim.find((x) => x.id === id);
        if (m) return { tipe: 'muallim', targetId: m.id, nama: m.nama, firqohId: m.firqohId, codeValue: clean };
      } else if (p === 'DWH') {
        const d = db.dewanHarian.find((x) => x.id === id);
        if (d) return { tipe: 'dewan_harian', targetId: d.id, nama: d.nama, firqohId: '', codeValue: clean };
      }
    }

    // 2. Match custom idSantri, NIS/NIY/Kode, or NFC UID across Santri, Muallim, Dewan Harian
    const sMatch = db.santri.find((s) =>
      (s.idSantri && s.idSantri.toLowerCase() === clean.toLowerCase()) ||
      (s.uidNfc && this.normalizeUid(s.uidNfc) === normUid) ||
      (s.nis && s.nis.toLowerCase() === clean.toLowerCase())
    );
    if (sMatch) return { tipe: 'santri', targetId: sMatch.id, nama: sMatch.nama, firqohId: sMatch.firqohId, codeValue: clean };

    const mMatch = db.muallim.find((m) =>
      (m.idSantri && m.idSantri.toLowerCase() === clean.toLowerCase()) ||
      (m.uidNfc && this.normalizeUid(m.uidNfc) === normUid) ||
      (m.niy && m.niy.toLowerCase() === clean.toLowerCase())
    );
    if (mMatch) return { tipe: 'muallim', targetId: mMatch.id, nama: mMatch.nama, firqohId: mMatch.firqohId, codeValue: clean };

    const dMatch = db.dewanHarian.find((d) =>
      (d.idSantri && d.idSantri.toLowerCase() === clean.toLowerCase()) ||
      (d.uidNfc && this.normalizeUid(d.uidNfc) === normUid) ||
      (d.kode && d.kode.toLowerCase() === clean.toLowerCase())
    );
    if (dMatch) return { tipe: 'dewan_harian', targetId: dMatch.id, nama: dMatch.nama, firqohId: '', codeValue: clean };

    return null;
  }
};

export const MmqaDefaults = {
  defaultAnakSub() {
    return [
      { id: 'dashboard_santri_rekap_view', menuId: 'dashboard', submenuId: 'rekapan', label: 'Tampilkan Rekapan Absensi Santri & Firqoh di Dashboard', roles: 'all', enabled: true },
      { id: 'dashboard_muallim_rekap_view', menuId: 'dashboard', submenuId: 'rekapan', label: "Tampilkan Rekapan Absensi Mu'allim di Dashboard", roles: 'pengurus', enabled: true },
      { id: 'dashboard_dewan_rekap_view', menuId: 'dashboard', submenuId: 'rekapan', label: 'Tampilkan Rekapan Absensi Dewan Harian di Dashboard', roles: 'pengurus', enabled: true },
      { id: 'dashboard_bermasalah_view', menuId: 'dashboard', submenuId: 'rekapan', label: 'Tampilkan Rekap Santri Bermasalah (Juknis) di Dashboard', roles: 'pengurus', enabled: true },
      { id: 'dashboard_wa_controlling', menuId: 'dashboard', submenuId: 'rekapan', label: 'Tampilkan Panel Kontrol WA Otomatis di Dashboard', roles: 'pengurus', enabled: true },
      { id: 'dashboard_keuangan_view', menuId: 'dashboard', submenuId: 'keuangan', label: 'Tampilkan Kartu & Rekap Keuangan di Dashboard', roles: 'dewan_harian', enabled: true },
      { id: 'absensi_santri_edit', menuId: 'absensi', submenuId: 'santri', label: 'Input & Ubah Status Presensi Santri', roles: 'pengurus', enabled: true },
      { id: 'absensi_santri_mark_all', menuId: 'absensi', submenuId: 'santri', label: 'Tombol Semua Hadir Santri', roles: 'pengurus', enabled: true },
      { id: 'absensi_barcode_scan', menuId: 'absensi', submenuId: 'santri', label: 'Scan Barcode/NFC & Cetak Kartu Absensi', roles: 'pengurus', enabled: true },
      { id: 'absensi_pengurus_edit', menuId: 'absensi', submenuId: 'muallim', label: "Input Presensi Mu'allim & Dewan Harian", roles: 'dewan_harian', enabled: true },
      { id: 'materi_manage', menuId: 'materi', submenuId: 'utama', label: 'Tambah & Edit Materi Perfirqoh', roles: 'all', enabled: true },
      { id: 'materi_delete', menuId: 'materi', submenuId: 'utama', label: 'Hapus Materi Perfirqoh', roles: 'dewan_harian', enabled: true },
      { id: 'ujian_peserta_toggle', menuId: 'ujian', submenuId: 'peserta', label: 'Ubah Status Peserta Ujian Santri', roles: 'all', enabled: true },
      { id: 'ujian_input_nilai', menuId: 'ujian', submenuId: 'rekapan', label: 'Input & Edit Nilai Rubrik Ujian', roles: 'all', enabled: true },
      { id: 'ujian_export_csv', menuId: 'ujian', submenuId: 'rekapan', label: 'Ekspor CSV Rekapan Ujian', roles: 'all', enabled: true },
      { id: 'ujian_share_chat', menuId: 'ujian', submenuId: 'rekapan', label: 'Kirim Ringkasan Ujian ke Grup Chat', roles: 'all', enabled: true },
      { id: 'ujian_materi_manage', menuId: 'ujian', submenuId: 'materi_ujian', label: 'Tambah/Edit/Hapus Materi Ujian', roles: 'dewan_harian', enabled: true },
      { id: 'ujian_rubrik_manage', menuId: 'ujian', submenuId: 'format', label: 'Tambah/Edit/Hapus Format & Bobot Rubrik', roles: 'dewan_harian', enabled: true },
      { id: 'keuangan_kas_tambah', menuId: 'keuangan', submenuId: 'kas', label: 'Catat Transaksi Kas Baru', roles: 'dewan_harian', enabled: true },
      { id: 'keuangan_kas_hapus', menuId: 'keuangan', submenuId: 'kas', label: 'Hapus Riwayat Transaksi Kas', roles: 'dewan_harian', enabled: true },
      { id: 'keuangan_export_share', menuId: 'keuangan', submenuId: 'kas', label: 'Ekspor CSV & Kirim Laporan Kas', roles: 'all', enabled: true },
      { id: 'keuangan_syahriah_toggle', menuId: 'keuangan', submenuId: 'syahriah', label: 'Tandai Lunas / Batalkan Syahriah Santri', roles: 'dewan_harian', enabled: true },
      { id: 'surat_terbitkan', menuId: 'surat', submenuId: 'buat', label: 'Terbitkan & Arsipkan Surat Resmi', roles: 'dewan_harian', enabled: true },
      { id: 'surat_cetak_pdf', menuId: 'surat', submenuId: 'buat', label: 'Cetak & Simpan PDF Surat', roles: 'all', enabled: true },
      { id: 'surat_arsip_hapus', menuId: 'surat', submenuId: 'arsip', label: 'Hapus Dokumen Arsip Surat', roles: 'dewan_harian', enabled: true },
      { id: 'surat_template_kelola', menuId: 'surat', submenuId: 'template', label: 'Tambah & Edit Template Surat', roles: 'dewan_harian', enabled: true },
      { id: 'inventaris_kelola', menuId: 'inventaris', submenuId: 'utama', label: 'Tambah & Edit Aset Inventaris', roles: 'dewan_harian', enabled: true },
      { id: 'inventaris_hapus', menuId: 'inventaris', submenuId: 'utama', label: 'Hapus Aset Inventaris', roles: 'dewan_harian', enabled: true },
      { id: 'inventaris_export', menuId: 'inventaris', submenuId: 'utama', label: 'Ekspor CSV Inventaris', roles: 'all', enabled: true },
      { id: 'induk_kelola', menuId: 'induk', submenuId: 'santri', label: 'Tambah & Edit Data Induk', roles: 'dewan_harian', enabled: true },
      { id: 'induk_hapus', menuId: 'induk', submenuId: 'santri', label: 'Hapus Record Data Induk', roles: 'dewan_harian', enabled: true },
      { id: 'jadwal_manage', menuId: 'jadwal', submenuId: 'utama', label: 'Tambah & Edit Jadwal Kegiatan', roles: 'dewan_harian', enabled: true },
      { id: 'jadwal_delete', menuId: 'jadwal', submenuId: 'utama', label: 'Hapus Jadwal Kegiatan', roles: 'dewan_harian', enabled: true },
      { id: 'juknis_upload', menuId: 'juknis', submenuId: 'utama', label: 'Upload, Edit & Atur Acuan Juknis', roles: 'dewan_harian', enabled: true },
      { id: 'juknis_delete', menuId: 'juknis', submenuId: 'utama', label: 'Hapus Dokumen Juknis', roles: 'dewan_harian', enabled: true },
      { id: 'personalia_manage', menuId: 'personalia', submenuId: 'utama', label: 'Tambah & Edit Struktur Personalia', roles: 'dewan_harian', enabled: true },
      { id: 'personalia_delete', menuId: 'personalia', submenuId: 'utama', label: 'Hapus Pengurus Personalia', roles: 'dewan_harian', enabled: true },
      { id: 'chat_send', menuId: 'chat', submenuId: 'pesan', label: 'Kirim Pesan Teks di Grup Chat', roles: 'all', enabled: true },
      { id: 'chat_attach', menuId: 'chat', submenuId: 'pesan', label: 'Kirim Lampiran PDF, Dokumen & Foto', roles: 'all', enabled: true },
      { id: 'chat_add_channel', menuId: 'chat', submenuId: 'channel', label: 'Buat Channel Diskusi Baru', roles: 'dewan_harian', enabled: true },
      { id: 'chat_pin', menuId: 'chat', submenuId: 'pesan', label: 'Sematkan (Pin) Pesan Penting', roles: 'dewan_harian', enabled: true },
      { id: 'chat_delete', menuId: 'chat', submenuId: 'pesan', label: 'Hapus Pesan Chat', roles: 'all', enabled: true }
    ];
  },
  defaultAdminConfig() {
    return {
      menus: [
        { id: 'dashboard', label: 'Dashboard Kehadiran', icon: '📊', roles: 'all', enabled: true, order: 1 },
        { id: 'absensi', label: 'Absensi Bertingkat', icon: '📝', roles: 'all', enabled: true, order: 2 },
        { id: 'jadwal', label: 'Jadwal Kegiatan', icon: '🗓️', roles: 'all', enabled: true, order: 3 },
        { id: 'juknis', label: 'Juknis & Rapat PDF', icon: '📘', roles: 'all', enabled: true, order: 4 },
        { id: 'materi', label: 'Materi Perfirqoh', icon: '📚', roles: 'all', enabled: true, order: 5 },
        { id: 'ujian', label: 'Ujian & Penilaian', icon: '🎓', roles: 'all', enabled: true, order: 6 },
        { id: 'keuangan', label: 'Keuangan & Syahriah', icon: '💰', roles: 'all', enabled: true, order: 7 },
        { id: 'surat', label: 'Surat Menyurat', icon: '✉️', roles: 'all', enabled: true, order: 8 },
        { id: 'inventaris', label: 'Inventaris Modern', icon: '🏛️', roles: 'all', enabled: true, order: 9 },
        { id: 'induk', label: 'Data Induk', icon: '🗂️', roles: 'all', enabled: true, order: 10 },
        { id: 'personalia', label: 'Struktur Personalia', icon: '🧑‍💼', roles: 'all', enabled: true, order: 11 },
        { id: 'chat', label: 'Grup Chat Majelis', icon: '💬', roles: 'all', enabled: true, order: 12 },
        { id: 'admin', label: 'Kontrol Admin', icon: '🛡️', roles: 'dewan_harian', enabled: true, order: 13 }
      ],
      submenus: {
        absensi: [
          { id: 'santri', label: 'Absensi Santri Perfirqoh', enabled: true, roles: 'all' },
          { id: 'muallim', label: "Absensi Mu'allim", enabled: true, roles: 'pengurus' },
          { id: 'dewan_harian', label: 'Absensi Dewan Harian', enabled: true, roles: 'pengurus' }
        ],
        ujian: [
          { id: 'peserta', label: '1. Peserta Ujian', enabled: true, roles: 'all' },
          { id: 'rekapan', label: '2. Rekapan & Input Nilai', enabled: true, roles: 'all' },
          { id: 'materi_ujian', label: '3. Materi Ujian', enabled: true, roles: 'all' },
          { id: 'format', label: '4. Format & Bobot', enabled: true, roles: 'all' }
        ],
        keuangan: [
          { id: 'kas', label: 'Buku Kas & Transaksi', enabled: true, roles: 'all' },
          { id: 'syahriah', label: 'Kontrol Syahriah Santri', enabled: true, roles: 'all' }
        ],
        surat: [
          { id: 'buat', label: 'Buat Surat Baru', enabled: true, roles: 'all' },
          { id: 'arsip', label: 'Arsip Surat (Kode A/B/C)', enabled: true, roles: 'all' },
          { id: 'template', label: 'Template & Format', enabled: true, roles: 'all' }
        ],
        induk: [
          { id: 'santri', label: 'Data Santri', enabled: true, roles: 'all' },
          { id: 'muallim', label: "Data Mu'allim", enabled: true, roles: 'all' },
          { id: 'dewan', label: 'Data Dewan Harian', enabled: true, roles: 'all' },
          { id: 'firqoh', label: 'Data Firqoh', enabled: true, roles: 'all' }
        ]
      },
      anakSub: this.defaultAnakSub(),
      permissions: {
        muallimCanManageMateri: true,
        muallimCanManageUjianMateri: false,
        muallimCanManageRubrik: false,
        muallimCanInputKeuangan: false,
        muallimCanManageSurat: false,
        muallimCanManageInventaris: false,
        muallimCanManageDataInduk: false,
        allowDeleteRecords: true,
        syahriahNominal: 150000,
        batasTelatPagi: '05:30',
        batasTelatSore: '16:00',
        batasTelatMalam: '19:30',
        batasTelatEvent: '08:00',
        appUpdateVersionUrl: '',
        appThemeId: 'emerald',
        customAppLogoBase64: '',
        customKopLogoBase64: '',
        customBackgroundBase64: '',
        backgroundPreset: 'default',
        backgroundOverlayAlpha: 0.86
      },
      passwordRule: {
        minLength: 3,
        requireUppercase: false,
        requireNumber: false,
        requireSpecial: false,
        maxLoginAttempts: 5,
        expireDays: 0
      }
    };
  },
  createDefaultDatabase() {
    const today = MmqaConstants.todayStr();
    return {
      gasUrl: MmqaConstants.DEFAULT_GAS_WEBAPP_URL,
      sheetId: MmqaConstants.GOOGLE_SHEET_ID,
      lastSync: null,
      pendingSync: false,
      users: [
        { id: 'USR-01', username: 'admin', password: '123', name: 'Ust. H. Ahmad Fauzi, M.Pd', role: 'dewan_harian', jabatan: 'Ketua Dewan Harian MMQA', firqohId: '', failedAttempts: 0, lockedUntil: null, passwordUpdatedAt: today, avatarBase64: '', deniedMenus: [], deniedSubmenus: [], deniedAnakSub: [], santriId: '' },
        { id: 'USR-02', username: 'sekretaris', password: '123', name: 'Ust. Muhammad Ridwan', role: 'dewan_harian', jabatan: 'Sekretaris Dewan Harian', firqohId: '', failedAttempts: 0, lockedUntil: null, passwordUpdatedAt: today, avatarBase64: '', deniedMenus: [], deniedSubmenus: [], deniedAnakSub: [], santriId: '' },
        { id: 'USR-03', username: 'bendahara', password: '123', name: 'Ust. Abdul Karim', role: 'dewan_harian', jabatan: 'Bendahara Dewan Harian', firqohId: '', failedAttempts: 0, lockedUntil: null, passwordUpdatedAt: today, avatarBase64: '', deniedMenus: [], deniedSubmenus: [], deniedAnakSub: [], santriId: '' },
        { id: 'USR-04', username: 'muallim1', password: '123', name: 'Ust. Zulkifli Hasan', role: 'muallim', jabatan: "Mu'allim Firqoh 1 (I'dadi)", firqohId: 'FRQ-1', failedAttempts: 0, lockedUntil: null, passwordUpdatedAt: today, avatarBase64: '', deniedMenus: [], deniedSubmenus: [], deniedAnakSub: [], santriId: '' },
        { id: 'USR-05', username: 'muallim2', password: '123', name: 'Ust. Syamsul Arifin', role: 'muallim', jabatan: "Mu'allim Firqoh 2 (Ula)", firqohId: 'FRQ-2', failedAttempts: 0, lockedUntil: null, passwordUpdatedAt: today, avatarBase64: '', deniedMenus: [], deniedSubmenus: [], deniedAnakSub: [], santriId: '' }
      ],
      firqoh: [
        { id: 'FRQ-1', kode: 'F-01', nama: "Firqoh 1 — I'dadiyah", tingkat: 'Dasar / Pemula', jadwal: 'Ba’da Subuh & Ba’da Maghrib', ruangan: 'Serambi Masjid Utama', jenisKelamin: '' },
        { id: 'FRQ-2', kode: 'F-02', nama: 'Firqoh 2 — Ula (Tajwid & Jurumiyah)', tingkat: 'Menengah Awal', jadwal: 'Ba’da Subuh & Ba’da Isya', ruangan: 'Aula Al-Rifai Lt. 1', jenisKelamin: '' },
        { id: 'FRQ-3', kode: 'F-03', nama: 'Firqoh 3 — Wustho (Fathul Qorib)', tingkat: 'Menengah Lanjut', jadwal: 'Ba’da Ashar & Ba’da Isya', ruangan: 'Aula Al-Rifai Lt. 2', jenisKelamin: '' },
        { id: 'FRQ-4', kode: 'F-04', nama: 'Firqoh 4 — Ulya (Alfiyah & Tafsir)', tingkat: 'Tinggi / Takhassus', jadwal: 'Ba’da Subuh & Ba’da Isya', ruangan: 'Majelis Utama Al-Rifai', jenisKelamin: '' }
      ],
      santri: [
        { id: 'SNT-01', nis: '2026001', nama: 'Ahmad Zaki Mubarok', firqohId: 'FRQ-1', angkatan: '2026', wali: 'Bpk. H. Sulaiman', hpWali: '081234567801', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-02', nis: '2026002', nama: 'Muhammad Farhan Al-Hafidz', firqohId: 'FRQ-1', angkatan: '2026', wali: 'Bpk. Drs. Rahmat', hpWali: '081234567802', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-03', nis: '2026003', nama: 'Fathur Rahman Hakim', firqohId: 'FRQ-1', angkatan: '2026', wali: 'Bpk. Nurdin', hpWali: '081234567803', statusSyahriah: 'Belum Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-04', nis: '2025004', nama: 'Abdullah Azzam', firqohId: 'FRQ-2', angkatan: '2025', wali: 'Bpk. H. Mansur', hpWali: '081234567804', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-05', nis: '2025005', nama: 'Luqmanul Hakim', firqohId: 'FRQ-2', angkatan: '2025', wali: 'Bpk. Wahyudi', hpWali: '081234567805', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-06', nis: '2025006', nama: 'Salman Al-Farisi', firqohId: 'FRQ-2', angkatan: '2025', wali: 'Bpk. Hendra', hpWali: '081234567806', statusSyahriah: 'Belum Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-07', nis: '2024007', nama: 'Ibrahim Khalilullah', firqohId: 'FRQ-3', angkatan: '2024', wali: 'Bpk. H. Mahfudz', hpWali: '081234567807', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-08', nis: '2024008', nama: 'Yusuf Maulana', firqohId: 'FRQ-3', angkatan: '2024', wali: 'Bpk. Bambang', hpWali: '081234567808', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-09', nis: '2024009', nama: 'Hamzah Asadullah', firqohId: 'FRQ-3', angkatan: '2024', wali: 'Bpk. Kusnadi', hpWali: '081234567809', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-10', nis: '2023010', nama: 'Umar Mukhtar', firqohId: 'FRQ-4', angkatan: '2023', wali: 'Bpk. KH. Syafi’i', hpWali: '081234567810', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-11', nis: '2023011', nama: 'Zaid Bin Tsabit', firqohId: 'FRQ-4', angkatan: '2023', wali: 'Bpk. H. Burhan', hpWali: '081234567811', statusSyahriah: 'Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'SNT-12', nis: '2023012', nama: 'Bilal Bin Rabah', firqohId: 'FRQ-4', angkatan: '2023', wali: 'Bpk. Supriyadi', hpWali: '081234567812', statusSyahriah: 'Belum Lunas', pesertaUjian: true, idSantri: '', uidNfc: '', jenisKelamin: 'Putra' }
      ],
      muallim: [
        { id: 'MLM-01', niy: 'M-202101', nama: 'Ust. Zulkifli Hasan', firqohId: 'FRQ-1', bidang: 'Tahsin & Mabadi Fiqih', hp: '085211002201', idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'MLM-02', niy: 'M-202102', nama: 'Ust. Syamsul Arifin', firqohId: 'FRQ-2', bidang: 'Nahwu Shorof Dasar', hp: '085211002202', idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'MLM-03', niy: 'M-202003', nama: 'Ust. Miftahul Huda', firqohId: 'FRQ-3', bidang: 'Fiqih Syafi’iyah', hp: '085211002203', idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'MLM-04', niy: 'M-201904', nama: 'Ust. Badruddin Al-Hafidz', firqohId: 'FRQ-4', bidang: 'Tafsir & Ushul Fiqih', hp: '085211002204', idSantri: '', uidNfc: '', jenisKelamin: 'Putra' }
      ],
      dewanHarian: [
        { id: 'DWH-01', kode: 'DH-01', nama: 'Ust. H. Ahmad Fauzi, M.Pd', jabatan: 'Ketua Dewan Harian MMQA', hp: '081122334401', idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'DWH-02', kode: 'DH-02', nama: 'Ust. Muhammad Ridwan', jabatan: 'Sekretaris Umum', hp: '081122334402', idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'DWH-03', kode: 'DH-03', nama: 'Ust. Abdul Karim', jabatan: 'Bendahara Majelis', hp: '081122334403', idSantri: '', uidNfc: '', jenisKelamin: 'Putra' },
        { id: 'DWH-04', kode: 'DH-04', nama: 'Ust. Khoirul Anam', jabatan: 'Koordinator Kurikulum & Ujian', hp: '081122334404', idSantri: '', uidNfc: '', jenisKelamin: 'Putra' }
      ],
      absensi: [
        { id: 'ABS-01', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-01', firqohId: 'FRQ-1', status: 'Hadir', catatan: '' },
        { id: 'ABS-02', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-02', firqohId: 'FRQ-1', status: 'Hadir', catatan: '' },
        { id: 'ABS-03', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-03', firqohId: 'FRQ-1', status: 'Izin', catatan: 'Izin acara keluarga' },
        { id: 'ABS-04', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-04', firqohId: 'FRQ-2', status: 'Hadir', catatan: '' },
        { id: 'ABS-05', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-05', firqohId: 'FRQ-2', status: 'Hadir', catatan: '' },
        { id: 'ABS-06', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-06', firqohId: 'FRQ-2', status: 'Sakit', catatan: 'Istirahat di asrama' },
        { id: 'ABS-07', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-07', firqohId: 'FRQ-3', status: 'Hadir', catatan: '' },
        { id: 'ABS-08', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-08', firqohId: 'FRQ-3', status: 'Hadir', catatan: '' },
        { id: 'ABS-09', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-09', firqohId: 'FRQ-3', status: 'Hadir', catatan: '' },
        { id: 'ABS-10', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-10', firqohId: 'FRQ-4', status: 'Hadir', catatan: '' },
        { id: 'ABS-11', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-11', firqohId: 'FRQ-4', status: 'Hadir', catatan: '' },
        { id: 'ABS-12', tanggal: today, sesi: 'Pagi', tipe: 'santri', targetId: 'SNT-12', firqohId: 'FRQ-4', status: 'Alpha', catatan: '' },
        { id: 'ABS-13', tanggal: today, sesi: 'Pagi', tipe: 'muallim', targetId: 'MLM-01', firqohId: 'FRQ-1', status: 'Hadir', catatan: 'Tepat waktu' },
        { id: 'ABS-14', tanggal: today, sesi: 'Pagi', tipe: 'muallim', targetId: 'MLM-02', firqohId: 'FRQ-2', status: 'Hadir', catatan: '' },
        { id: 'ABS-15', tanggal: today, sesi: 'Pagi', tipe: 'muallim', targetId: 'MLM-03', firqohId: 'FRQ-3', status: 'Hadir', catatan: '' },
        { id: 'ABS-16', tanggal: today, sesi: 'Pagi', tipe: 'muallim', targetId: 'MLM-04', firqohId: 'FRQ-4', status: 'Izin', catatan: 'Tugas luar pesantren' },
        { id: 'ABS-17', tanggal: today, sesi: 'Pagi', tipe: 'dewan_harian', targetId: 'DWH-01', firqohId: '', status: 'Hadir', catatan: 'Piket Harian' },
        { id: 'ABS-18', tanggal: today, sesi: 'Pagi', tipe: 'dewan_harian', targetId: 'DWH-02', firqohId: '', status: 'Hadir', catatan: '' },
        { id: 'ABS-19', tanggal: today, sesi: 'Pagi', tipe: 'dewan_harian', targetId: 'DWH-03', firqohId: '', status: 'Hadir', catatan: '' },
        { id: 'ABS-20', tanggal: today, sesi: 'Pagi', tipe: 'dewan_harian', targetId: 'DWH-04', firqohId: '', status: 'Hadir', catatan: '' }
      ],
      materi: [
        { id: 'MTR-01', firqohId: 'FRQ-1', kitab: 'Tuhfatul Athfal & Safinatun Najah', bab: 'Bab Hukum Nun Mati & Thaharah', target: 'Hafal 30 bait nadhom & praktik wudhu', progress: 80, pengatur: 'Dewan Harian' },
        { id: 'MTR-02', firqohId: 'FRQ-2', kitab: 'Matan Al-Ajurumiyah & Amtsilah Tashrifiyah', bab: 'Bab Kalam, I’rab & Tashrif Istilahi', target: 'Mampu meng-i’rab kalimat sederhana', progress: 70, pengatur: 'Dewan Harian' },
        { id: 'MTR-03', firqohId: 'FRQ-3', kitab: 'Fathul Qorib Al-Mujib', bab: 'Kitab Sholat & Zakat', target: 'Membaca kitab gundul & memahami syarah', progress: 65, pengatur: 'Dewan Harian' },
        { id: 'MTR-04', firqohId: 'FRQ-4', kitab: 'Alfiyah Ibnu Malik & Tafsir Jalalain', bab: 'Bab Mubtada Khobar & Juz Amma', target: 'Hafal 250 bait Alfiyah & murad tafsir', progress: 75, pengatur: 'Dewan Harian' }
      ],
      ujianMateri: [
        { id: 'UJM-01', firqohId: 'FRQ-1', namaUjian: 'Ujian Muhafadzoh Tuhfatul Athfal', kitab: 'Tuhfatul Athfal & Safinah', kkm: 75, keterangan: 'Setoran hafalan & tanya jawab thaharah' },
        { id: 'UJM-02', firqohId: 'FRQ-2', namaUjian: 'Ujian Qira’atul Kutub Al-Ajurumiyah', kitab: 'Matan Al-Ajurumiyah', kkm: 75, keterangan: 'Baca teks tanpa harakat & i’rab' },
        { id: 'UJM-03', firqohId: 'FRQ-3', namaUjian: 'Ujian Fathul Qorib Bab Ibadah', kitab: 'Fathul Qorib', kkm: 78, keterangan: 'Membaca, menerjemah & istinbath hukum' },
        { id: 'UJM-04', firqohId: 'FRQ-4', namaUjian: 'Ujian Munaqosyah Alfiyah & Tafsir', kitab: 'Alfiyah Ibnu Malik', kkm: 80, keterangan: 'Ujian lisan di hadapan Dewan Penguji' }
      ],
      ujianFormat: [
        { id: 'FMT-01', aspek: 'Kelancaran Membaca Kitab / Hafalan', bobot: 35, deskripsi: 'Fashohah, kelancaran bacaan, dan harakat akhir' },
        { id: 'FMT-02', aspek: 'Kaidah Nahwu, Shorof & Tajwid', bobot: 25, deskripsi: 'Ketepatan tarkib, i’rab, dan hukum tajwid' },
        { id: 'FMT-03', aspek: 'Pemahaman Makna & Murad Kitab', bobot: 25, deskripsi: 'Kemampuan menjelaskan maksud ibarah dan dalil' },
        { id: 'FMT-04', aspek: 'Adab Majelis & Kedisiplinan', bobot: 15, deskripsi: 'Sikap tawadhu, kerapian, dan kehadiran' }
      ],
      nilaiUjian: [
        { id: 'NIL-01', santriId: 'SNT-01', firqohId: 'FRQ-1', skorAspek: { 'FMT-01': 92, 'FMT-02': 88, 'FMT-03': 90, 'FMT-04': 95 }, nilaiAkhir: 91.0, predikat: 'Mumtaz', catatan: 'Sangat lancar dan fashih' },
        { id: 'NIL-02', santriId: 'SNT-04', firqohId: 'FRQ-2', skorAspek: { 'FMT-01': 85, 'FMT-02': 82, 'FMT-03': 84, 'FMT-04': 90 }, nilaiAkhir: 84.8, predikat: 'Jayyid Jiddan', catatan: 'Penguasaan i’rab baik' },
        { id: 'NIL-03', santriId: 'SNT-07', firqohId: 'FRQ-3', skorAspek: { 'FMT-01': 88, 'FMT-02': 85, 'FMT-03': 86, 'FMT-04': 92 }, nilaiAkhir: 87.3, predikat: 'Jayyid Jiddan', catatan: 'Mampu menjelaskan syarah runtut' }
      ],
      keuangan: [
        { id: 'KEU-01', tanggal: today, jenis: 'pemasukan', kategori: 'Syahriah Santri', nominal: 1350000, keterangan: 'Rekap Syahriah 9 Santri Lunas Bulan Ini', pencatat: 'Ust. Abdul Karim' },
        { id: 'KEU-02', tanggal: today, jenis: 'pemasukan', kategori: 'Infaq & Donatur', nominal: 2500000, keterangan: 'Infaq Wali Santri untuk Pengadaan Kitab & ATK Ujian', pencatat: 'Ust. Abdul Karim' },
        { id: 'KEU-03', tanggal: today, jenis: 'pengeluaran', kategori: 'Operasional Ujian', nominal: 650000, keterangan: 'Cetak Lembar Soal, Kartu Peserta & Konsumsi Penguji', pencatat: 'Ust. Abdul Karim' },
        { id: 'KEU-04', tanggal: today, jenis: 'pengeluaran', kategori: 'Sarana & Kitab', nominal: 450000, keterangan: 'Pembelian Spidol Papan Tulis, Penghapus & Kertas HVS', pencatat: 'Ust. Muhammad Ridwan' }
      ],
      suratTemplates: [
        {
          id: 'TPL-A1', kodeSurat: 'A', nama: 'Template Undangan Rapat Dewan & Mu’allim',
          perihalDefault: 'Undangan Rapat Koordinasi Evaluasi KBM & Persiapan Ujian',
          isiDefault: "Assalamu’alaikum Warahmatullahi Wabarakatuh.\nDengan memohon rahmat dan ridho Allah SWT, mengharap dengan hormat kehadiran Bapak/Ustadz pada:\nHari / Tanggal : Ahad, 29 November 2026\nWaktu : Pukul 20.00 WIB (Ba’da Isya)\nTempat : Majelis Utama MMQA Al-Rifai\nAcara : Koordinasi Evaluasi Kehadiran & Teknis Ujian Perfirqoh\nDemikian undangan ini kami sampaikan. Jazakumullahu Khairan Katsiran.\nWassalamu’alaikum Warahmatullahi Wabarakatuh.",
          kopBaris1: "MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI",
          kopBaris2: 'MMQA AL-RIFAI (AR2)',
          kopBaris3: 'Sekretariat Dewan Harian Majelis • Sistem Administrasi Terpadu',
          kotaDefault: 'Malang', lampiranDefault: '1 Lembar',
          tujuanDefault: 'Yth. Seluruh Mu’allim Firqoh & Dewan Harian MMQA Al-Rifai',
          penandatanganDefault: 'Ust. H. Ahmad Fauzi, M.Pd', jabatanDefault: 'Ketua Dewan Harian MMQA',
          sekretarisDefault: 'Ust. Muhammad Ridwan', jabatanSekretarisDefault: 'Sekretaris Umum MMQA',
          tampilkanSekretaris: true
        },
        {
          id: 'TPL-B1', kodeSurat: 'B', nama: 'Template Pemberitahuan Wali Santri',
          perihalDefault: 'Pemberitahuan Pelaksanaan Ujian Semester & Administrasi Syahriah',
          isiDefault: "Assalamu’alaikum Warahmatullahi Wabarakatuh.\nBersama surat ini kami memberitahukan bahwa pelaksanaan Ujian Akhir Semester MMQA Al-Rifai akan dilaksanakan mulai pekan depan.\nDimohon Bapak/Ibu untuk memotivasi putra-putrinya dalam muraja’ah materi perfirqoh.\nWassalamu’alaikum Warahmatullahi Wabarakatuh.",
          kopBaris1: "MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI",
          kopBaris2: 'MMQA AL-RIFAI (AR2)',
          kopBaris3: 'Sekretariat Dewan Harian Majelis • Sistem Administrasi Terpadu',
          kotaDefault: 'Malang', lampiranDefault: '-',
          tujuanDefault: 'Yth. Bapak/Ibu Wali Santri MMQA Al-Rifai',
          penandatanganDefault: 'Ust. H. Ahmad Fauzi, M.Pd', jabatanDefault: 'Ketua Dewan Harian MMQA',
          sekretarisDefault: 'Ust. Muhammad Ridwan', jabatanSekretarisDefault: 'Sekretaris Umum MMQA',
          tampilkanSekretaris: true
        },
        {
          id: 'TPL-C1', kodeSurat: 'C', nama: 'Template Instruksi Harian Majelis',
          perihalDefault: 'Instruksi Penertiban Absensi Harian & Input Nilai Ujian',
          isiDefault: "Assalamu’alaikum Warahmatullahi Wabarakatuh.\nBerdasarkan musyawarah Dewan Harian MMQA Al-Rifai, diinstruksikan kepada seluruh Mu’allim Firqoh untuk:\n1. Mengisi presensi santri setiap sesi melalui aplikasi MMQA Al-Rifai.\n2. Menyelesaikan input nilai rubrik ujian paling lambat H+3.\nWassalamu’alaikum Warahmatullahi Wabarakatuh.",
          kopBaris1: "MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI",
          kopBaris2: 'MMQA AL-RIFAI (AR2)',
          kopBaris3: 'Sekretariat Dewan Harian Majelis • Sistem Administrasi Terpadu',
          kotaDefault: 'Malang', lampiranDefault: '-',
          tujuanDefault: 'Yth. Seluruh Mu’allim & Pengurus Firqoh MMQA Al-Rifai',
          penandatanganDefault: 'Ust. H. Ahmad Fauzi, M.Pd', jabatanDefault: 'Ketua Dewan Harian MMQA',
          sekretarisDefault: 'Ust. Muhammad Ridwan', jabatanSekretarisDefault: 'Sekretaris Umum MMQA',
          tampilkanSekretaris: true
        }
      ],
      suratArsip: [
        {
          id: 'SRT-01', kodeSurat: 'A', nomorSurat: '001/A/MMQA-AR2/XI/2026', tanggal: today, lampiran: '1 Berkas',
          perihal: 'Undangan Rapat Koordinasi Dewan Harian & Mu’allim',
          tujuan: 'Seluruh Mu’allim Firqoh 1 - 4 MMQA Al-Rifai',
          isi: "Assalamu’alaikum Warahmatullahi Wabarakatuh.\nMengharap kehadiran seluruh Mu’allim Firqoh pada rapat evaluasi pembelajaran dan persiapan ujian perfirqoh di Majelis Utama MMQA Al-Rifai.\nWassalamu’alaikum Warahmatullahi Wabarakatuh.",
          kopBaris1: "MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI", kopBaris2: 'MMQA AL-RIFAI (AR2)',
          kopBaris3: 'Sekretariat Dewan Harian Majelis • Sistem Administrasi Terpadu',
          kotaTanggal: 'Malang', penandatangan: 'Ust. H. Ahmad Fauzi, M.Pd', jabatanPenandatangan: 'Ketua Dewan Harian MMQA',
          sekretaris: 'Ust. Muhammad Ridwan', jabatanSekretaris: 'Sekretaris Umum MMQA', tampilkanSekretaris: true
        }
      ],
      inventaris: [
        { id: 'INV-01', kodeAset: 'INV-AR2-001', nama: 'Papan Tulis Whiteboard Besar (240x120)', kategori: 'Sarana Belajar', jumlah: 4, satuan: 'Unit', lokasi: 'Ruang Firqoh 1 - 4', kondisi: 'Baik', nilaiEstimasi: 3200000, pj: 'Ust. Muhammad Ridwan', keterangan: 'Terpasang permanen di ruang firqoh.' },
        { id: 'INV-02', kodeAset: 'INV-AR2-002', nama: 'Kitab Referensi Perpustakaan Majelis', kategori: 'Kitab & Literatur', jumlah: 85, satuan: 'Eksemplar', lokasi: 'Lemari Utama Majelis', kondisi: 'Baik', nilaiEstimasi: 6500000, pj: 'Ust. Khoirul Anam', keterangan: 'Fathul Qorib, Alfiyah, Tafsir Jalalain.' },
        { id: 'INV-03', kodeAset: 'INV-AR2-003', nama: 'Sound System & Wireless Mic Majelis', kategori: 'Elektronik', jumlah: 2, satuan: 'Set', lokasi: 'Aula Al-Rifai Lt. 1', kondisi: 'Perlu Perawatan', nilaiEstimasi: 4800000, pj: 'Ust. Abdul Karim', keterangan: 'Satu unit mic perlu ganti baterai.' }
      ],
      personalia: [
        { id: 'PRS-01', kode: 'STR-01', nama: 'Ust. H. Ahmad Fauzi, M.Pd', jabatan: 'Ketua Dewan Harian MMQA', divisi: 'Pimpinan & Dewan Harian', periode: '2026 - 2027', kontak: '081122334401', urutan: 1, jenisKelamin: 'Putra' },
        { id: 'PRS-02', kode: 'STR-02', nama: 'Ust. Muhammad Ridwan', jabatan: 'Sekretaris Umum', divisi: 'Kesekretariatan & Administrasi', periode: '2026 - 2027', kontak: '081122334402', urutan: 2, jenisKelamin: 'Putra' },
        { id: 'PRS-03', kode: 'STR-03', nama: 'Ust. Abdul Karim', jabatan: 'Bendahara Majelis', divisi: 'Keuangan & Syahriah', periode: '2026 - 2027', kontak: '081122334403', urutan: 3, jenisKelamin: 'Putra' },
        { id: 'PRS-04', kode: 'STR-04', nama: 'Ust. Khoirul Anam', jabatan: 'Koordinator Kurikulum & Ujian', divisi: 'Kurikulum & Pendidikan', periode: '2026 - 2027', kontak: '081122334404', urutan: 4, jenisKelamin: 'Putra' },
        { id: 'PRS-05', kode: 'STR-05', nama: 'Ust. Zulkifli Hasan', jabatan: "Koordinator Mu'allim Firqoh", divisi: 'Koordinator Firqoh', periode: '2026 - 2027', kontak: '085211002201', urutan: 5, jenisKelamin: 'Putra' }
      ],
      juknisDocs: [
        {
          id: 'JUK-01', judul: 'Juknis Tata Tertib Kehadiran & Konsekuensi Pelanggaran MMQA Al-Rifai',
          kategori: 'Peraturan & Tata Tertib', nomorDokumen: '001/JUKNIS/MMQA-AR2/XI/2026', tanggal: today,
          deskripsi: 'Pedoman resmi batas maksimal Alpha dan Izin santri MMQA Al-Rifai beserta tahapan pembinaan, SP, dan takzir edukatif.',
          pdfName: '', pdfDataUrl: '', isPublicOnLogin: true, uploadedBy: 'Ust. H. Ahmad Fauzi, M.Pd',
          isAcuanAturan: true, batasAlphaSp1: 3, batasAlphaSp2: 5, batasAlphaSp3: 8, batasIzinPeringatan: 4,
          konsekuensiSp1: "Teguran lisan Mu'allim & setoran hafalan tambahan",
          konsekuensiSp2: 'Surat Peringatan (SP-1) & pemanggilan wali santri',
          konsekuensiSp3: 'Sidang Dewan Harian & takzir khusus / pembinaan intensif',
          konsekuensiIzin: 'Klarifikasi wali santri & pembatasan izin keluar pondok'
        },
        {
          id: 'JUK-02', judul: 'Notulen & Materi Rapat Koordinasi Persiapan Ujian Semester',
          kategori: 'Materi Rapat', nomorDokumen: '002/RAPAT/MMQA-AR2/XI/2026', tanggal: today,
          deskripsi: 'Hasil rapat Dewan Harian dan Mu\'allim mengenai teknis presensi barcode, jadwal ujian, serta standar penilaian rubrik.',
          pdfName: '', pdfDataUrl: '', isPublicOnLogin: true, uploadedBy: 'Ust. Muhammad Ridwan', isAcuanAturan: false
        }
      ],
      jadwal: [
        { id: 'JDW-01', judul: "KBM Majelis Pagi (Ba'da Subuh)", kategori: 'MMQA Harian', hari: 'Senin - Sabtu', tanggal: today, jamMulai: '05:15', jamSelesai: '06:30', tempat: 'Ruang Firqoh Masing-Masing', firqohId: 'ALL', penanggungJawab: "Seluruh Mu'allim Firqoh", keterangan: 'Sorogan kitab & setoran hafalan.', isPublicOnLogin: true },
        { id: 'JDW-02', judul: 'Presensi Barcode & Apel Kedisiplinan', kategori: 'Absensi', hari: 'Setiap Hari Aktif', tanggal: today, jamMulai: '19:45', jamSelesai: '20:05', tempat: 'Serambi Masjid Utama', firqohId: 'ALL', penanggungJawab: 'Dewan Harian Piket', keterangan: 'Wajib membawa kartu barcode/NFC sebelum masuk kelas malam.', isPublicOnLogin: true },
        { id: 'JDW-03', judul: "Ujian Qira'atul Kutub & Muhafadzoh Perfirqoh", kategori: 'Ujian', hari: 'Ahad - Kamis', tanggal: today, jamMulai: '20:00', jamSelesai: '21:45', tempat: 'Aula Al-Rifai Lt. 1 & 2', firqohId: 'ALL', penanggungJawab: 'Ust. Khoirul Anam', keterangan: 'Penilaian rubrik berbobot perfirqoh.', isPublicOnLogin: true },
        { id: 'JDW-04', judul: "Rapat Evaluasi Bulanan Dewan Harian & Mu'allim", kategori: 'Event Khusus', hari: 'Ahad', tanggal: today, jamMulai: '20:00', jamSelesai: '22:00', tempat: 'Majelis Utama MMQA Al-Rifai', firqohId: 'ALL', penanggungJawab: 'Ust. H. Ahmad Fauzi, M.Pd', keterangan: 'Evaluasi kehadiran & sinkronisasi juknis.', isPublicOnLogin: true }
      ],
      chatChannels: [
        { id: 'CHN-UMUM', name: 'Majelis Umum MMQA Al-Rifai', desc: 'Koordinasi seluruh Dewan Harian & Mu’allim' },
        { id: 'CHN-MUALLIM', name: 'Koordinasi Mu’allim Firqoh', desc: 'Diskusi kurikulum, absensi & perkembangan santri' },
        { id: 'CHN-DEWAN', name: 'Dewan Harian & Kesekretariatan', desc: 'Rapat internal, surat menyurat & keuangan' }
      ],
      chatMessages: [
        { id: 'MSG-01', channelId: 'CHN-UMUM', senderId: 'USR-01', senderName: 'Ust. H. Ahmad Fauzi, M.Pd', senderRole: 'Dewan Harian MMQA', text: 'Assalamu’alaikum Warahmatullahi Wabarakatuh. Selamat datang di ruang koordinasi resmi MMQA Al-Rifai. Mohon seluruh Mu’allim memastikan presensi harian terinput tepat waktu.', time: '07:30', replyTo: null, reactions: { '🤲': 3, '✅': 4 }, pinned: true, attachmentName: '', attachmentMime: '', attachmentSize: 0, attachmentDataUrl: '' },
        { id: 'MSG-02', channelId: 'CHN-UMUM', senderId: 'USR-04', senderName: 'Ust. Zulkifli Hasan', senderRole: "Mu'allim Firqoh 1", text: 'Wa’alaikumussalam Wr. Wb. Siap Ustadz, presensi Firqoh 1 sesi pagi sudah kami input ke sistem.', time: '07:42', replyTo: { id: 'MSG-01', senderName: 'Ust. H. Ahmad Fauzi, M.Pd', text: 'Selamat datang di ruang koordinasi resmi MMQA Al-Rifai...' }, reactions: { '👍': 2 }, pinned: false, attachmentName: '', attachmentMime: '', attachmentSize: 0, attachmentDataUrl: '' }
      ],
      adminConfig: this.defaultAdminConfig()
    };
  }
};
