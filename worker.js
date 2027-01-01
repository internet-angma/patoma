// PaToMa - Paito Toto Macau (tahap 1: tampilan, DATA CONTOH)
const JAM = ["00", "13", "16", "19", "22", "23"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const JUMLAH_HARI = 30;

// Sementara: angka contoh, BUKAN hasil asli. Nanti diganti data dari KV.
function dataContoh(sekarang) {
  const wib = new Date(sekarang + 7 * 3600e3);
  const hariIni = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate());
  const baris = [];
  for (let i = JUMLAH_HARI - 1; i >= 0; i--) {
    const t = new Date(hariIni - i * 86400e3);
    const hasil = JAM.map((jam, k) => {
      if (i === 0 && wib.getUTCHours() < Number(jam)) return "";
      const n = (Math.floor(t.getTime() / 86400e3) * 7919 + k * 3571) % 10000;
      return String(n).padStart(4, "0");
    });
    const dd = String(t.getUTCDate()).padStart(2, "0");
    const mm = String(t.getUTCMonth() + 1).padStart(2, "0");
    baris.push({ hari: HARI[t.getUTCDay()], tanggal: `${dd}-${mm}-${t.getUTCFullYear()}`, hasil });
  }
  return baris;
}

// Kolom ke-5: jumlah 2 digit terakhir sampai jadi 1 angka
function kolom5(angka) {
  const s = Number(angka[2]) + Number(angka[3]);
  return s === 0 ? 0 : 1 + ((s - 1) % 9);
}

function kotak(angka) {
  const isi = angka ? [...angka, kolom5(angka)] : ["", "", "", "", ""];
  return isi.map((d, i) => `<td class="${i === 4 ? "sep" : "num"}">${d}</td>`).join("");
}

function halaman(baris) {
  const jam = JAM.map(j => `<th colspan="5">${j}</th>`).join("");
  const isi = baris.map(b =>
    `<tr><td class="tgl">${b.hari}<br>${b.tanggal}</td>${b.hasil.map(kotak).join("")}</tr>`
  ).join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Paito Toto Macau</title>
<link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;900&family=Raleway:wght@700&display=swap" rel="stylesheet">
<style>
  html, body { height: 100%; margin: 0; overflow: hidden; background: #fff; color: #222; }
  .wrap { height: 100%; display: flex; flex-direction: column; padding-top: 14px; box-sizing: border-box; }
  h1 { margin: 0 0 12px; text-align: center; font: 700 20px Raleway, Arial, sans-serif; color: #333; }
  .box { flex: 1; min-height: 0; overflow: auto; }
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
  footer { padding: 8px 0; text-align: center; font: 700 9px Raleway, Arial, sans-serif; color: #444; }
  footer b { color: #e53935; }
</style>
</head>
<body>
<div class="wrap">
  <h1>Paito Toto Macau</h1>
  <div class="box">
    <table id="tabel">
      <colgroup><col style="width:84px">${'<col style="width:23px">'.repeat(30)}</colgroup>
      <thead>
        <tr><th class="tgl">Day</th><th colspan="30">Result</th></tr>
        <tr><th class="tgl">Date</th>${jam}</tr>
      </thead>
      <tbody>${isi}</tbody>
    </table>
  </div>
  <footer><b>DATA CONTOH - bukan hasil asli</b><br>&copy; AngMa . All Rights Reserved</footer>
</div>
<script>
  const tabel = document.getElementById("tabel"), box = document.querySelector(".box");
  // Lebar tabel 774px, dikecilkan agar pas di layar
  function pas() { tabel.style.width = "774px"; tabel.style.zoom = Math.min(1, box.clientWidth / 776); }
  pas();
  addEventListener("resize", pas);
  box.scrollTop = box.scrollHeight; // hasil terbaru ada di bawah
</script>
</body>
</html>`;
}

export default {
  async fetch() {
    return new Response(halaman(dataContoh(Date.now())), {
      headers: { "content-type": "text/html;charset=UTF-8", "cache-control": "no-store" }
    });
  }
};
