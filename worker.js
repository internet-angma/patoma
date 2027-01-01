// PaToMa - Paito Toto Macau (tahap 1: tampilan, isi masih "x")
const JAM = ["00", "13", "16", "19", "22", "23"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const JUMLAH_HARI = 30;

// Sementara: belum ada data, hasil diisi "x". Nanti diganti data dari KV.
function dataSementara(sekarang) {
  const wib = new Date(sekarang + 7 * 3600e3);
  const hariIni = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate());
  const baris = [];
  for (let i = JUMLAH_HARI - 1; i >= 0; i--) {
    const t = new Date(hariIni - i * 86400e3);
    const hasil = JAM.map(jam => {
      if (i === 0 && wib.getUTCHours() < Number(jam)) return "";
      return "xxxx";
    });
    const dd = String(t.getUTCDate()).padStart(2, "0");
    const mm = String(t.getUTCMonth() + 1).padStart(2, "0");
    baris.push({ hari: HARI[t.getUTCDay()], tanggal: `${dd}-${mm}-${t.getUTCFullYear()}`, hasil });
  }
  return baris;
}

// Kolom ke-5: jumlah 2 digit terakhir sampai jadi 1 angka
function kolom5(angka) {
  if (!/^\d{4}$/.test(angka)) return "x";
  const s = Number(angka[2]) + Number(angka[3]);
  return s === 0 ? 0 : 1 + ((s - 1) % 9);
}

function kotak(angka) {
  const isi = angka ? [...angka, kolom5(angka)] : ["", "", "", "", ""];
  return isi.map((d, i) => `<td class="${i === 4 ? "sep" : "num"}">${d}</td>`).join("");
}

// Waktu update terbaru dari pasaran mana pun.
// Sementara dihitung dari jam kolom terisi; nanti memakai waktu simpan data.
function lastUpdate(baris) {
  for (let i = baris.length - 1; i >= 0; i--) {
    for (let k = JAM.length - 1; k >= 0; k--) {
      if (!baris[i].hasil[k]) continue;
      const [d, m, y] = baris[i].tanggal.split("-").map(Number);
      const t = new Date(Date.UTC(y, m - 1, d));
      const f = opsi => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opsi }).format(t);
      return `${f({ weekday: "long" })}, ${f({ day: "2-digit" })} ${f({ month: "long" })} ${y} \u2022 ${JAM[k]}:00`;
    }
  }
  return "-";
}

function halaman(baris) {
  const judul = [..."Paito Toto Macau"].map((h, i) =>
    h === " " ? " " : `<span style="animation-delay:${(i * 0.12).toFixed(2)}s">${h}</span>`
  ).join("");
  const jam = JAM.map(j => `<th colspan="5">${j}</th>`).join("");
  const isi = baris.map(b =>
    `<tr><td class="tgl"><span class="hari">${b.hari}</span><br>${b.tanggal}</td>${b.hasil.map(kotak).join("")}</tr>`
  ).join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>Paito Toto Macau</title>
<link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;900&family=Raleway:wght@700&display=swap" rel="stylesheet">
<style>
  html, body { height: 100%; margin: 0; overflow: hidden; background: #fff; color: #222; touch-action: pan-x pan-y; }
  .wrap { height: 100%; display: flex; flex-direction: column; padding-top: 14px; box-sizing: border-box; }
  h1 { margin: 0 0 12px; text-align: center; font: 700 20px Raleway, Arial, sans-serif; color: #333; }
  h1 span { display: inline-block; animation: ombak 2.4s ease-in-out infinite; }
  @keyframes ombak { 0%, 60%, 100% { transform: translateY(0); } 30% { transform: translateY(-5px); } }
  .hari { font-family: Raleway, Arial, sans-serif; }
  .box { flex: 1; min-height: 0; overflow: auto; touch-action: pan-x pan-y; }
  #kanvas { min-width: max-content; }
  table { border-collapse: separate; border-spacing: 0; margin: 0 auto; table-layout: fixed; }
  th, td { box-sizing: border-box; padding: 0; border: solid #c8c8c8; border-width: 0 1px 1px 0; }
  th { position: sticky; top: 0; z-index: 1; height: 32px; background: #1f5a96; color: #fff; border: 1px solid #a2a2a2; font: 700 16px Raleway, Arial, sans-serif; font-variant-numeric: lining-nums; text-align: center; }
  thead tr:nth-child(2) th { top: 32px; }
  td { height: 30px; text-align: center; font-family: Lato, Arial, sans-serif; }
  td:first-child { border-left-width: 1px; }
  th.tgl, td.tgl { text-align: left; padding-left: 6px; }
  td.tgl { font-size: 13px; font-weight: 700; line-height: 1.1; white-space: nowrap; }
  td.num { font-size: 17px; font-weight: 900; }
  td.sep { font-size: 13px; color: #a2a2a2; }
  tbody tr:nth-last-child(5n+1) td { background: #ececec; }
  footer { flex: none; padding: 8px 0 calc(8px + env(safe-area-inset-bottom, 0px)); text-align: center; line-height: 1.6; font-family: Raleway, Arial, sans-serif; font-weight: 700; font-variant-numeric: lining-nums tabular-nums; }
  .hak { font-size: 12px; color: #444; }
  .update { font-size: 10px; color: #1e63d6; }
</style>
</head>
<body>
<div class="wrap">
  <h1 aria-label="Paito Toto Macau">${judul}</h1>
  <div class="box">
    <div id="kanvas">
    <table id="tabel">
      <colgroup><col style="width:84px">${'<col style="width:23px">'.repeat(30)}</colgroup>
      <thead>
        <tr><th class="tgl">Day</th><th colspan="30">Result</th></tr>
        <tr><th class="tgl">Date</th>${jam}</tr>
      </thead>
      <tbody>${isi}</tbody>
    </table>
    </div>
  </div>
  <footer>
    <div class="hak">&copy; AngMa . All Rights Reserved</div>
    <div class="update">\u26A0\uFE0F Last Update : ${lastUpdate(baris)} \u26A0\uFE0F</div>
  </footer>
</div>
<script>
  const tabel = document.getElementById("tabel"), box = document.querySelector(".box");
  const kanvas = document.getElementById("kanvas");
  // Zoom khusus tabel (seperti pai). Judul dan footer tetap diam.
  let skala = 1, cubit = null, lebarLayar = 0;
  tabel.style.width = "774px";
  function pas() {
    if (box.clientWidth === lebarLayar) return;
    lebarLayar = box.clientWidth;
    skala = Math.min(1, lebarLayar / 776);
    tabel.style.zoom = skala;
  }
  pas();
  addEventListener("resize", pas);
  box.scrollTop = box.scrollHeight; // hasil terbaru ada di bawah

  const jarak = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const tengah = t => {
    const r = box.getBoundingClientRect();
    return { x: (t[0].clientX + t[1].clientX) / 2 - r.left, y: (t[0].clientY + t[1].clientY) / 2 - r.top };
  };
  const kepala = () => document.querySelectorAll("thead th");
  box.addEventListener("touchstart", e => {
    if (e.touches.length !== 2) return;
    const c = tengah(e.touches);
    cubit = { d: jarak(e.touches), c0: c, c1: c, f: 1 };
    const b = box.getBoundingClientRect(), k = kanvas.getBoundingClientRect();
    kanvas.style.transformOrigin = (c.x + b.left - k.left) + "px " + (c.y + b.top - k.top) + "px";
  }, { passive: true });
  box.addEventListener("touchmove", e => {
    if (!cubit || e.touches.length !== 2) return;
    e.preventDefault();
    const min = Math.min(0.5, lebarLayar / 776);
    cubit.f = Math.min(2 / skala, Math.max(min / skala, jarak(e.touches) / cubit.d));
    cubit.c1 = tengah(e.touches);
    const dx = cubit.c1.x - cubit.c0.x, dy = cubit.c1.y - cubit.c0.y;
    kanvas.style.transform = "translate(" + dx + "px," + dy + "px) scale(" + cubit.f + ")";
    // Baris Day/Date ditahan tetap di atas
    const naik = (cubit.c0.y * (cubit.f - 1) - dy) / (cubit.f * skala);
    kepala().forEach(th => th.style.transform = "translateY(" + naik + "px)");
  }, { passive: false });
  function selesai(e) {
    if (!cubit || e.touches.length >= 2) return;
    const kiri = (box.scrollLeft + cubit.c0.x) * cubit.f - cubit.c1.x;
    const atas = (box.scrollTop + cubit.c0.y) * cubit.f - cubit.c1.y;
    skala *= cubit.f;
    cubit = null;
    kanvas.style.transform = "";
    kepala().forEach(th => th.style.transform = "");
    tabel.style.zoom = skala;
    box.scrollLeft = kiri;
    box.scrollTop = atas;
  }
  box.addEventListener("touchend", selesai);
  box.addEventListener("touchcancel", selesai);
</script>
</body>
</html>`;
}

export default {
  async fetch() {
    return new Response(halaman(dataSementara(Date.now())), {
      headers: { "content-type": "text/html;charset=UTF-8", "cache-control": "no-store" }
    });
  }
};
