// Cetak / simpan PDF berkop Pemerintah Kabupaten Gorontalo Utara lewat dialog cetak peramban.

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function cetak(judul: string, isiHtml: string) {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Jendela cetak diblokir peramban. Izinkan pop-up untuk situs ini lalu coba lagi.");
    return;
  }
  const logo = `${location.origin}/sites/kskk/logo.png`;
  w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title><style>
    body{font:12pt/1.45 Arial,Helvetica,sans-serif;color:#111;margin:18mm}
    .kop{display:flex;gap:16px;align-items:center;border-bottom:3px double #000;padding-bottom:10px;margin-bottom:18px}
    .kop img{width:70px;height:auto}.kop div{flex:1;text-align:center}
    .kop b{display:block;font-size:14pt}.kop span{display:block;font-size:12pt;font-weight:700}
    h1{font-size:14pt;text-align:center;margin:0 0 14px}
    table{width:100%;border-collapse:collapse;font-size:10pt;margin:8px 0}
    th,td{border:1px solid #444;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eee}
    td.n{text-align:right}.mut{color:#555;font-size:10pt}
    @page{size:A4;margin:0}
  </style></head><body>
    <div class="kop"><img src="${logo}" alt=""><div><b>PEMERINTAH KABUPATEN GORONTALO UTARA</b>
    <span>TIM PENGENDALI KEBIJAKAN STRATEGI KECEPATAN DAN KETEPATAN (KSKK)</span></div></div>
    <h1>${esc(judul)}</h1>${isiHtml}
    <script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>
  </body></html>`);
  w.document.close();
}
