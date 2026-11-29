// Zero-blank-line PDF engine (100% mirror of PdfHtmlSanitizer), CSV export, WA launcher & Barcode Card sheet

import { MmqaConstants } from './models.js';

export const PdfHtmlSanitizer = {
  esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },
  sanitizeCellText(raw) {
    const cleaned = String(raw ?? '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .join(' • ');
    return cleaned || '-';
  },
  sanitizeTableRows(rows) {
    return (rows || [])
      .filter((row) => Array.isArray(row) && row.some((c) => String(c ?? '').trim().length > 0))
      .map((row) => row.map((c) => this.sanitizeCellText(c)));
  },
  sanitizeDocumentLinesToParagraphHtml(raw) {
    const lines = String(raw ?? '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);
    if (!lines.length) return '';
    return lines.map((line) => `<p class="doc-line">${this.esc(line)}</p>`).join('\n');
  },
  sanitizeFinalHtml(html) {
    return String(html || '')
      .replace(/<tr[^>]*>\s*(<td[^>]*>\s*(&nbsp;)?\s*<\/td>\s*)+<\/tr>/gi, '')
      .replace(/<p[^>]*>\s*(&nbsp;|<br\s*\/?>)*\s*<\/p>/gi, '')
      .replace(/(<br\s*\/?>\s*){2,}/gi, '<br/>')
      .split('\n')
      .filter((l) => l.trim().length > 0)
      .join('\n');
  }
};

export function resolveActiveKopLogoSrc(db) {
  const perm = db?.adminConfig?.permissions || {};
  const custom = (perm.customKopLogoBase64 || perm.customAppLogoBase64 || '').trim();
  if (custom.startsWith('data:image/')) return custom;
  if (custom.length > 20) {
    const mime = custom.startsWith('iVBOR') ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${custom}`;
  }
  return new URL('./icons/mmqa-logo.png', window.location.href).href;
}

export function resolveActiveAppLogoSrc(db) {
  const perm = db?.adminConfig?.permissions || {};
  const custom = (perm.customAppLogoBase64 || '').trim();
  if (custom.startsWith('data:image/')) return custom;
  if (custom.length > 20) {
    const mime = custom.startsWith('iVBOR') ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${custom}`;
  }
  return './icons/mmqa-logo.png';
}

export function buildReportPdfHtml({ db, title, subtitle = '', metaLine = '', headers = [], rows = [], summaryBanner = '' }) {
  const esc = PdfHtmlSanitizer.esc;
  const cleanRows = PdfHtmlSanitizer.sanitizeTableRows(rows);
  const logoSrc = resolveActiveKopLogoSrc(db);
  const headerHtml = headers.map((h) => `<th>${esc(h)}</th>`).join('');
  const bodyHtml = cleanRows.length === 0
    ? `<tr><td colspan="${Math.max(1, headers.length)}" style="text-align:center;color:#64748b;padding:12px;">Belum ada data pada filter ini.</td></tr>`
    : cleanRows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('\n');

  const raw = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${esc(title)} — MMQA Al-Rifai</title>
<style>
  @page { size: A4; margin: 10mm 11mm; }
  html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 9.6pt; line-height: 1.35; }
  .kop { display: flex; align-items: center; justify-content: center; gap: 12px; border-bottom: 3px double #064e3b; padding-bottom: 8px; margin-bottom: 10px; break-inside: avoid; }
  .kop-logo { width: 52px; height: 52px; object-fit: contain; border-radius: 8px; flex-shrink: 0; }
  .kop-text { text-align: center; flex: 1; }
  .kop .org { font-size: 9.2pt; font-weight: bold; color: #047857; letter-spacing: 0.4px; }
  .kop h1 { margin: 2px 0; font-size: 13.5pt; color: #0f172a; }
  .kop .sub { font-size: 8.6pt; color: #475569; }
  .doc-title { font-size: 11.8pt; font-weight: bold; color: #064e3b; margin: 0 0 2px 0; }
  .doc-meta { font-size: 8.8pt; color: #475569; margin: 0 0 8px 0; }
  .summary { background: #ecfdf5; border: 1px solid #a7f3d0; color: #064e3b; padding: 6px 10px; border-radius: 6px; font-weight: bold; font-size: 9pt; margin-bottom: 8px; break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; margin: 4px 0 0 0; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th { background: #064e3b; color: #ffffff; text-align: left; padding: 5px 7px; font-size: 8.8pt; border: 1px solid #064e3b; }
  td { padding: 5px 7px; border: 1px solid #cbd5e1; font-size: 8.8pt; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  .footer { margin-top: 10px; font-size: 8pt; color: #64748b; text-align: right; break-inside: avoid; }
  body > *:last-child { margin-bottom: 0 !important; }
</style>
</head>
<body>
  <div class="kop">
    <img class="kop-logo" src="${logoSrc}" alt="Logo Kop" />
    <div class="kop-text">
      <div class="org">MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI</div>
      <h1>MMQA AL-RIFAI (AR2)</h1>
      <div class="sub">${esc(subtitle || 'Sistem Manajemen Terpadu Madrasah Murottil Al-Qur\'an Al-Rifai')}</div>
    </div>
  </div>
  <div class="doc-title">${esc(title)}</div>
  ${metaLine ? `<div class="doc-meta">${esc(metaLine)}</div>` : ''}
  ${summaryBanner ? `<div class="summary">${esc(summaryBanner)}</div>` : ''}
  <table>
    <thead><tr>${headerHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
  <div class="footer">Dicetak via MMQA Al-Rifai PWA • ${esc(MmqaConstants.todayStr())} ${esc(MmqaConstants.nowTimeHm())}</div>
</body>
</html>`;
  return PdfHtmlSanitizer.sanitizeFinalHtml(raw);
}

export function buildSuratPdfHtml(db, s) {
  const esc = PdfHtmlSanitizer.esc;
  const logoSrc = resolveActiveKopLogoSrc(db);
  const bodyParagraphs = PdfHtmlSanitizer.sanitizeDocumentLinesToParagraphHtml(s.isi || '');
  const raw = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Surat ${esc(s.nomorSurat || s.perihal)}</title>
<style>
  @page { size: A4; margin: 16mm 18mm; }
  html, body { margin: 0; padding: 0; font-family: "Times New Roman", Georgia, serif; color: #0f172a; font-size: 11.5pt; line-height: 1.48; }
  .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #0f172a; padding-bottom: 8px; margin-bottom: 12px; break-inside: avoid; }
  .kop-logo { width: 64px; height: 64px; object-fit: contain; border-radius: 6px; flex-shrink: 0; }
  .kop-text { flex: 1; text-align: center; }
  .kop-1 { font-size: 12pt; font-weight: bold; letter-spacing: 0.5px; }
  .kop-2 { font-size: 14pt; font-weight: bold; margin: 1px 0; }
  .kop-3 { font-size: 9.5pt; color: #334155; }
  .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11pt; }
  .meta-table td { padding: 1.5px 4px; vertical-align: top; }
  .tujuan { margin: 8px 0 10px; font-weight: bold; }
  .doc-line { margin: 0 0 6px 0; text-align: justify; orphans: 3; widows: 3; }
  .ttd-wrap { display: flex; justify-content: space-between; gap: 24px; margin-top: 22px; break-inside: avoid; }
  .ttd-box { flex: 1; text-align: center; }
  .ttd-space { height: 56px; }
  .ttd-name { font-weight: bold; text-decoration: underline; }
  body > *:last-child { margin-bottom: 0 !important; }
</style>
</head>
<body>
  <div class="kop">
    <img class="kop-logo" src="${logoSrc}" alt="Logo Kop Surat" />
    <div class="kop-text">
      <div class="kop-1">${esc(s.kopBaris1 || "MADRASAH MUROTTIL AL-QUR'AN AL-RIFAI")}</div>
      <div class="kop-2">${esc(s.kopBaris2 || 'MMQA AL-RIFAI (AR2)')}</div>
      <div class="kop-3">${esc(s.kopBaris3 || 'Sekretariat Dewan Harian Majelis')}</div>
    </div>
  </div>
  <table class="meta-table">
    <tr><td style="width:92px;">Nomor</td><td style="width:12px;">:</td><td>${esc(s.nomorSurat || '-')}</td><td style="text-align:right;">${esc(s.kotaTanggal || 'Malang')}, ${esc(s.tanggal || MmqaConstants.todayStr())}</td></tr>
    <tr><td>Lampiran</td><td>:</td><td colspan="2">${esc(s.lampiran || '-')}</td></tr>
    <tr><td>Perihal</td><td>:</td><td colspan="2"><strong>${esc(s.perihal || '-')}</strong></td></tr>
  </table>
  <div class="tujuan">Kepada Yth.<br/>${esc(s.tujuan || '-')}</div>
  <div class="isi-surat">${bodyParagraphs}</div>
  <div class="ttd-wrap">
    ${s.tampilkanSekretaris ? `<div class="ttd-box"><div>${esc(s.jabatanSekretaris || 'Sekretaris Umum MMQA')}</div><div class="ttd-space"></div><div class="ttd-name">${esc(s.sekretaris || '-')}</div></div>` : '<div class="ttd-box"></div>'}
    <div class="ttd-box"><div>${esc(s.jabatanPenandatangan || 'Ketua Dewan Harian MMQA')}</div><div class="ttd-space"></div><div class="ttd-name">${esc(s.penandatangan || '-')}</div></div>
  </div>
</body>
</html>`;
  return PdfHtmlSanitizer.sanitizeFinalHtml(raw);
}

// Deterministic visual SVG barcode (Code-style bars) for printable ID cards
export function generateSimpleBarcodeSvg(code) {
  const str = String(code || 'MMQA');
  let bits = '1010';
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    bits += ((c >> 6) & 1) ? '110' : '10';
    bits += ((c >> 4) & 1) ? '101' : '01';
    bits += ((c >> 2) & 1) ? '110' : '100';
    bits += (c & 1) ? '101' : '011';
  }
  bits += '1011';
  const w = bits.length * 2;
  let rects = '';
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === '1') rects += `<rect x="${i * 2}" y="0" width="2" height="44" fill="#0f172a"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 44" style="width:100%;max-width:200px;height:44px;display:block;margin:6px auto;">${rects}</svg>`;
}

export function buildBarcodeCardsPdfHtml(db, title, cards) {
  const esc = PdfHtmlSanitizer.esc;
  const logoSrc = resolveActiveKopLogoSrc(db);
  const grid = cards.map((c) => `
    <div class="bcard">
      <div class="bhead">
        <img src="${logoSrc}" alt="Logo" />
        <div><div class="borg">MMQA AL-RIFAI</div><div class="bsub">${esc(c.badge)}</div></div>
      </div>
      <div class="bname">${esc(c.nama)}</div>
      <div class="bmeta">${esc(c.detail)}</div>
      ${generateSimpleBarcodeSvg(c.code)}
      <div class="bcode">${esc(c.code)}${c.uidNfc ? ` • NFC: ${esc(c.uidNfc)}` : ''}</div>
    </div>`).join('\n');

  return PdfHtmlSanitizer.sanitizeFinalHtml(`<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"/><title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 10mm; }
  body { margin: 0; font-family: Arial, sans-serif; color: #0f172a; }
  h2 { margin: 0 0 8px; font-size: 12pt; color: #064e3b; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .bcard { border: 1.5px solid #064e3b; border-radius: 10px; padding: 10px; break-inside: avoid; page-break-inside: avoid; }
  .bhead { display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; margin-bottom: 6px; }
  .bhead img { width: 28px; height: 28px; border-radius: 6px; object-fit: contain; }
  .borg { font-size: 9pt; font-weight: 800; color: #064e3b; }
  .bsub { font-size: 7.5pt; color: #475569; }
  .bname { font-size: 10.5pt; font-weight: 800; }
  .bmeta { font-size: 8.5pt; color: #475569; margin-bottom: 4px; }
  .bcode { font-size: 8pt; font-family: monospace; text-align: center; color: #334155; }
</style></head><body><h2>${esc(title)} — MMQA Al-Rifai</h2><div class="grid">${grid}</div></body></html>`);
}

export function printHtmlAsPdf(html) {
  const clean = PdfHtmlSanitizer.sanitizeFinalHtml(html);
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(clean);
  doc.close();
  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(() => iframe.remove(), 2500);
    }
  }, 350);
}

export function downloadCsv(filename, headers, rows) {
  const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

export function openWhatsApp(text, phone = '') {
  const cleanPhone = MmqaConstants.normalizeIndoPhoneForWa(phone);
  const url = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
