// PaToMa - Paito Toto Macau (data asli dari KV)
// Jadwal update ditulis dalam WIB (JADWAL). Cron cukup: 0-5,30-35 * * * *
const JAM = ["00", "13", "16", "19", "22", "23"];
const JADWAL = ["00:30", "09:00", "13:30", "16:30", "19:30", "21:30", "22:30", "23:30"]; // WIB
const HARI = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const JUMLAH_HARI = 30;

const SUMBER = { "00": 4107, "13": 4108, "16": 4109, "19": 4110, "22": 4111 };
const URL_ENGINE4D = "https://engine2.engine4d.com/wap/lastnumber/";
const URL_ANGKANET = "https://w36.angkanet.cyou/paito-warna-macau-p5/";
const HARI_MS = 86400e3;
const geser = (tgl, n) => new Date(Date.parse(tgl) + n * HARI_MS).toISOString().slice(0, 10);

function parseEngine4D(html) {
  const teks = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ");
  const pola = /Tgl\.?\s*(\d{4}-\d{2}-\d{2})[\s\S]*?Result\s*:\s*(\d{4})/gi;
  const unik = new Map();
  let m;
  while ((m = pola.exec(teks))) unik.set(m[1], m[2]);
  return [...unik];
}

// Tanggal sumber bisa bergeser, jadi disambung lewat angka.
// Harus tepat satu geseran yang cocok (min. 5 angka, tanpa beda).
function sambungEngine4D(hasil, records) {
  const akhir = Object.keys(hasil).sort().pop();
  const kandidat = new Map();
  for (const n of [0, 1, -1, 2, -2, 3, -3]) {
    let cocok = 0, beda = 0;
    const baru = [];
    for (const [tgl, angka] of records) {
      const t = geser(tgl, n);
      if (hasil[t]) hasil[t] === angka ? cocok++ : beda++;
      else if (t > akhir) baru.push([t, angka]);
    }
    if (cocok >= 5 && !beda) kandidat.set(JSON.stringify(baru), baru);
  }
  if (kandidat.size !== 1) throw new Error("Sumber tidak cocok dengan histori; data lama dipertahankan");
  return [...kandidat.values()][0];
}

// Angkanet: tabel mingguan tanpa tanggal. Ambil deretan angka berurutan.
function parseAngkanet(html) {
  html = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, "");
  const baris = html.split(/<tr\b/i).slice(1).map(tr =>
    [...tr.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)(?=<\/?(?:t[dhr]|table)\b|$)/gi)]
      .map(m => m[1].replace(/<[^>]*>|&nbsp;|\s/g, "")));
  const deret = [];
  let posisi = null;
  for (const sel of baris) {
    const digit = sel.map((t, i) => (/^(\d|x)$/i.test(t) ? i : -1)).filter(i => i >= 0);
    if (digit.length >= 25 && digit.length % 5 === 0) posisi = digit;
    if (!posisi) continue;
    for (let g = 0; g < posisi.length; g += 5) {
      const a = posisi.slice(g, g + 4).map(i => sel[i] || "").join("");
      if (/^\d{4}$/.test(a)) deret.push(a);
    }
  }
  return deret;
}

// Angka setelah 5 hasil terakhir histori = hasil baru (hari berurutan)
function sambungAngkanet(hasil, deret) {
  const tgl = Object.keys(hasil).sort();
  const ekor = tgl.slice(-5).map(t => hasil[t]).join();
  for (let i = deret.length - 5; i >= 0; i--) {
    if (deret.slice(i, i + 5).join() !== ekor) continue;
    return deret.slice(i + 5).map((a, k) => [geser(tgl[tgl.length - 1], k + 1), a]);
  }
  throw new Error("Data Angkanet tidak cocok dengan histori; data lama dipertahankan");
}

async function ambil(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, cf: { cacheTtl: 0 } });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.text();
}

// Pengaman: hanya menambah tanggal baru, data lama tidak pernah ditimpa
async function updateSatu(env, jam) {
  const data = await env.PATOMA.get("data:" + jam, "json");
  if (!data) throw new Error("Histori KV kosong");
  const baru = SUMBER[jam]
    ? sambungEngine4D(data.hasil, parseEngine4D(await ambil(URL_ENGINE4D + SUMBER[jam] + ".html")))
    : sambungAngkanet(data.hasil, parseAngkanet(await ambil(URL_ANGKANET)));
  const besok = geser(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), 1);
  const sah = baru.filter(([t]) => t < besok);
  if (!sah.length) return "tidak ada hasil baru";
  for (const [t, a] of sah) data.hasil[t] = a;
  data.waktu = Date.now();
  await env.PATOMA.put("data:" + jam, JSON.stringify(data));
  return "diperbarui " + sah.length;
}

// Satu pasaran per menit, supaya ringan di CPU
async function updateJadwal(env, jam) {
  let pesan;
  try { pesan = await updateSatu(env, jam); }
  catch (e) { pesan = "gagal: " + e.message; }
  await env.PATOMA.put("status:" + jam, JSON.stringify({ pesan, waktu: new Date().toISOString() }));
}

async function bacaData(env, sekarang) {
  const semua = await Promise.all(JAM.map(j => env.PATOMA.get("data:" + j, "json")));
  const hariIni = new Date(sekarang + 7 * 3600e3).toISOString().slice(0, 10);
  const baris = [];
  for (let i = JUMLAH_HARI - 1; i >= 0; i--) {
    const tgl = geser(hariIni, -i);
    const [y, m, d] = tgl.split("-");
    baris.push({ hari: HARI[new Date(tgl).getUTCDay()], tanggal: `${d}-${m}-${y}`, hasil: semua.map(s => (s && s.hasil[tgl]) || "") });
  }
  return { baris, waktu: Math.max(0, ...semua.map(s => (s && s.waktu) || 0)) };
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

// Tiga digit dengan frekuensi kemunculan tertinggi pada bagian akhir hasil.
function hotNumber(baris, panjang) {
  const frekuensi = Array(10).fill(0);
  for (const b of baris) {
    for (const hasil of b.hasil) {
      if (!/^\d{4}$/.test(hasil)) continue;
      for (const digit of hasil.slice(-panjang)) frekuensi[Number(digit)]++;
    }
  }
  return frekuensi
    .map((jumlah, digit) => ({ digit, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.digit - b.digit)
    .slice(0, 3)
    .map(x => x.digit)
    .join("");
}

// Waktu data terakhir disimpan (pasaran mana pun), WIB
function lastUpdate(waktu) {
  if (!waktu) return "-";
  const p = {};
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", weekday: "long", day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(waktu)).forEach(x => (p[x.type] = x.value));
  return `${p.weekday}, ${p.day} ${p.month} ${p.year} \u2022 ${p.hour}:${p.minute}`;
}

function halaman(baris, waktu) {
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
  h1 { margin: 0 0 12px; text-align: center; font: 700 22px Raleway, Arial, sans-serif; color: #333; }
  h1 span { display: inline-block; animation: ombak 2.4s ease-in-out infinite; }
  @keyframes ombak { 0%, 60%, 100% { transform: translateY(0); } 30% { transform: translateY(-5px); } }
  .hari { font-family: Raleway, Arial, sans-serif; font-weight: 700; }
  thead tr:first-child th.tgl { border-bottom: 0; }
  thead tr:nth-child(2) th.tgl { border-top: 0; }
  .palette { flex: none; width: 292px; box-sizing: border-box; margin: 0 auto 10px; display: flex; align-items: center; justify-content: space-between; gap: 4px; }
  #reset { flex: 0 0 auto; height: 25px; padding: 0 7px; font: 700 11.7px Raleway, Arial, sans-serif; background: #fff; color: #222; border: 2px solid #333; border-radius: 6px; cursor: pointer; }
  .swatch { flex: 1 1 0; min-width: 0; height: 25px; padding: 0; border: 1px solid #555; border-radius: 5px; cursor: pointer; }
  .swatch.aktif { box-shadow: 0 0 0 2px #222; }
  tbody td:not(.tgl) { cursor: pointer; user-select: none; -webkit-user-select: none; }
  .c0 { background: #00bcd4 !important; color: #000 !important; }
  .c1 { background: #fff59d !important; color: #000 !important; }
  .c2 { background: #43a047 !important; color: #fff !important; }
  .c3 { background: #ff80ab !important; color: #000 !important; }
  .c4 { background: #1e63d6 !important; color: #fff !important; }
  .c5 { background: #8e24aa !important; color: #fff !important; }
  .c6 { background: #e53935 !important; color: #fff !important; }
  .box { flex: 1; min-height: 0; overflow: auto; touch-action: pan-x pan-y; }
  #kanvas { min-width: max-content; }
  table { border-collapse: separate; border-spacing: 0; margin: 0 auto; table-layout: fixed; }
  th, td { box-sizing: border-box; padding: 0; border: solid #c8c8c8; border-width: 0 1px 1px 0; }
  th { position: sticky; top: 0; z-index: 1; height: 32px; background: #1f5a96; color: #fff; border: 1px solid #a2a2a2; font: 700 16px Raleway, Arial, sans-serif; font-variant-numeric: lining-nums; text-align: center; }
  thead tr:nth-child(2) th { top: 32px; }
  td { height: 32px; text-align: center; font-family: Lato, Arial, sans-serif; }
  td:first-child { border-left-width: 1px; }
  th.tgl, td.tgl { text-align: left; padding-left: 6px; }
  td.tgl { font-size: 13px; font-weight: 400; color: #777; line-height: 1.1; white-space: nowrap; }
  td.num { font-size: 17px; font-weight: 900; }
  td.sep { font-size: 13px; color: #a2a2a2; }
  tbody tr:not(.ruang-kosong):nth-last-child(5n+2) td { background: #ececec; }
  .ruang-kosong td { height: 32px; background: #fff !important; border: 0 !important; }
  footer { flex: none; padding: 8px 0 calc(8px + env(safe-area-inset-bottom, 0px)); text-align: center; line-height: 1.6; font-family: Raleway, Arial, sans-serif; font-weight: 700; font-variant-numeric: lining-nums tabular-nums; }
  .hot { font-size: 13px; color: #000; white-space: nowrap; }
  .hot span { color: #1e63d6; font-weight: 700; }
  .hak { font-size: 12px; color: #444; }
  .update { font-size: 10px; color: #1e63d6; }
</style>
</head>
<body>
<div class="wrap">
  <h1 aria-label="Paito Toto Macau">${judul}</h1>
  <div class="palette" id="palette"><button type="button" id="reset">Reset</button></div>
  <div class="box">
    <div id="kanvas">
    <table id="tabel">
      <colgroup><col style="width:84px">${'<col style="width:23px">'.repeat(30)}</colgroup>
      <thead>
        <tr><th class="tgl">Day</th><th colspan="30">Result</th></tr>
        <tr><th class="tgl">Date</th>${jam}</tr>
      </thead>
      <tbody>${isi}<tr class="ruang-kosong">${'<td></td>'.repeat(31)}</tr></tbody>
    </table>
    </div>
  </div>
  <footer>
    <div class="hot">Hot 🔥 Number : 2D = <span>${hotNumber(baris, 2)}</span> • 3D = <span>${hotNumber(baris, 3)}</span> • 4D = <span>${hotNumber(baris, 4)}</span></div>
    <div class="hak">&copy; AngMa . All Rights Reserved</div>
    <div class="update">\u26A0\uFE0F Last Update : ${lastUpdate(waktu)} \u26A0\uFE0F</div>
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

  // ===== Warna penanda per kelompok hasil (5 sel), disimpan per tanggal =====
  const NAMA_WARNA = ["Tosca", "Kuning Muda", "Hijau", "Pink", "Biru", "Ungu", "Merah"];
  const palet = document.getElementById("palette");
  let warnaAktif = -1, TANDA = {};
  try { TANDA = JSON.parse(localStorage.getItem("patomaTanda")) || {}; } catch (e) { TANDA = {}; }
  const simpan = () => { try { localStorage.setItem("patomaTanda", JSON.stringify(TANDA)); } catch (e) {} };
  const awalKelompok = td => Math.floor((td.cellIndex - 1) / 5) * 5 + 1;
  const kunci = td => td.parentNode.cells[0].lastChild.textContent + "|" + awalKelompok(td);
  const sel = () => tabel.querySelectorAll("tbody tr:not(.ruang-kosong) td:not(.tgl)");
  const anggota = td => {
    const awal = awalKelompok(td);
    return [...td.parentNode.cells].slice(awal, awal + 5);
  };
  const bersihkan = td => NAMA_WARNA.forEach((n, i) => td.classList.remove("c" + i));
  const warnaiKelompok = (td, warna) => anggota(td).forEach(sel => {
    bersihkan(sel);
    if (warna !== undefined) sel.classList.add("c" + warna);
  });

  // Normalisasi penanda lama yang sebelumnya tersimpan per sel menjadi per kelompok.
  const tandaLama = TANDA;
  TANDA = {};
  Object.entries(tandaLama).forEach(([k, w]) => {
    const pisah = k.lastIndexOf("|");
    if (pisah < 0) return;
    const tanggal = k.slice(0, pisah), kolom = Number(k.slice(pisah + 1));
    if (!Number.isInteger(kolom) || kolom < 1 || kolom > 30 || !Number.isInteger(w) || w < 0 || w > 6) return;
    const awal = Math.floor((kolom - 1) / 5) * 5 + 1;
    TANDA[tanggal + "|" + awal] = w;
  });
  simpan();

  [1, 0, 2, 3, 4, 5, 6].forEach(i => { // Kuning dulu, lalu Tosca
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch c" + i;
    b.title = NAMA_WARNA[i];
    b.setAttribute("aria-label", NAMA_WARNA[i]);
    b.addEventListener("click", () => {
      warnaAktif = i;
      palet.querySelectorAll(".swatch").forEach(x => x.classList.toggle("aktif", x === b));
    });
    palet.appendChild(b);
  });
  sel().forEach(td => {
    const w = TANDA[kunci(td)];
    if (w !== undefined) warnaiKelompok(td, w);
  });

  tabel.tBodies[0].addEventListener("click", e => {
    const td = e.target.closest("td");
    if (!td || td.classList.contains("tgl") || td.parentNode.classList.contains("ruang-kosong") || warnaAktif < 0) return;
    const k = kunci(td), matikan = TANDA[k] === warnaAktif;
    warnaiKelompok(td, matikan ? undefined : warnaAktif);
    if (matikan) delete TANDA[k];
    else TANDA[k] = warnaAktif;
    simpan();
  });
  document.getElementById("reset").addEventListener("click", () => {
    TANDA = {};
    warnaAktif = -1;
    simpan();
    sel().forEach(bersihkan);
    palet.querySelectorAll(".swatch").forEach(x => x.classList.remove("aktif"));
  });
</script>
</body>
</html>`;
}

export default {
  async scheduled(event, env, ctx) {
    const wib = new Date(event.scheduledTime + 7 * 3600e3);
    const menit = wib.getUTCHours() * 60 + wib.getUTCMinutes();
    for (const j of JADWAL) {
      const [h, m] = j.split(":").map(Number);
      const jam = JAM[menit - (h * 60 + m)]; // menit ke-0..5 = pasaran 00..23
      if (jam) ctx.waitUntil(updateJadwal(env, jam));
    }
  },
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/status") {
      const status = {};
      for (const j of JAM) status[j] = await env.PATOMA.get("status:" + j, "json");
      return new Response(JSON.stringify(status, null, 1), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
    }
    const { baris, waktu } = await bacaData(env, Date.now());
    return new Response(halaman(baris, waktu), {
      headers: { "content-type": "text/html;charset=UTF-8", "cache-control": "no-store" }
    });
  }
};
