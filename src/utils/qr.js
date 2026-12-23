// ════════════════════════════════════════════════════════════════════════════
// utils/qr.js — 🆕 QR ख़ुद बनाना (कोई पैकेज या बाहर की website नहीं)
// ════════════════════════════════════════════════════════════════════════════
// पहले bill का QR api.qrserver.com से आता था — net धीमा हो तो bill बिना QR के छप जाता था, और PDF में आता ही नहीं था.
// byte mode, error correction M, version 1–10 (213 अक्षर तक) — UPI link के लिए काफ़ी.
// ════════════════════════════════════════════════════════════════════════════
const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];     // M: हर block के ECC, कितने block
const raw = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const dataLen = v => Math.floor(raw(v) / 8) - ECC[v] * BLOCKS[v];
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };

function rs(data, deg) {
  const g = Array(deg - 1).fill(0).concat(1); let root = 1;
  for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { g[j] = mul(g[j], root); if (j + 1 < deg) g[j] ^= g[j + 1]; } root = mul(root, 2); }
  const out = Array(deg).fill(0);
  for (const b of data) { const f = b ^ out.shift(); out.push(0); g.forEach((c, i) => { out[i] ^= mul(c, f); }); }
  return out;
}

/** text → true/false का चौकोर जाल */
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1; while (v <= 10 && dataLen(v) * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v++;
  if (v > 10) throw new Error('QR में इतना लंबा नहीं आएगा');
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); }, cap = dataLen(v) * 8;
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8)); put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
  for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  // block बाँटो + ECC, फिर एक-एक करके मिलाओ
  const nb = BLOCKS[v], ec = ECC[v], total = Math.floor(raw(v) / 8), short = nb - total % nb, len = Math.floor(total / nb), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k += len - ec + (i < short ? 0 : 1)), e = rs(d, ec); if (i < short) d.push(null); blocks.push(d.concat(e)); }
  const all = []; for (let i = 0; i < blocks[0].length; i++) for (const b of blocks) if (b[i] !== null) all.push(b[i]);

  const n = v * 4 + 17, M = Array.from({ length: n }, () => Array(n).fill(false)), F = M.map(r => r.slice());
  const set = (x, y, on) => { M[y][x] = on; F[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4); }
  const al = []; if (v > 1) { const c = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (c * 2 - 2)) * 2; for (let i = 0, p = n - 7; i < c - 1; i++, p -= step) al.unshift(p); al.unshift(6); }
  al.forEach((x, i) => al.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const format = mask => {
    let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);             // M = 00
    const b = ((mask << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i)); set(8, n - 8, true);
  };
  format(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const on = ((b >>> i) & 1) === 1, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, on); set(c, a, on); } }
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert; if (!F[y][x] && k < all.length * 8) { M[y][x] = ((all[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; } } }

  // सबसे साफ़ पढ़ा जाने वाला mask
  const RULE = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];
  const flip = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && RULE[m](x, y) === 0) M[y][x] = !M[y][x]; };
  const score = () => {
    let s = 0, dark = 0;
    for (const at of [(i, j) => M[i][j], (i, j) => M[j][i]]) for (let i = 0; i < n; i++) { let run = 1, line = at(i, 0) ? '1' : '0'; for (let j = 1; j < n; j++) { line += at(i, j) ? '1' : '0'; if (at(i, j) === at(i, j - 1)) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } for (const p of ['10111010000', '00001011101']) for (let q = line.indexOf(p); q >= 0; q = line.indexOf(p, q + 1)) s += 40; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (M[y][x]) dark++; if (x < n - 1 && y < n - 1 && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) s += 3; }
    return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  };
  let best = 0, low = Infinity; for (let m = 0; m < 8; m++) { flip(m); format(m); const s = score(); if (s < low) { low = s; best = m; } flip(m); }
  flip(best); format(best);
  return M;
}

/** <img src> में लगाने लायक तस्वीर */
export function qrImage(text, px = 6) {
  const m = qrMatrix(text), n = m.length + 4, c = document.createElement('canvas'); c.width = c.height = n * px;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  m.forEach((r, y) => r.forEach((on, x) => { if (on) g.fillRect((x + 2) * px, (y + 2) * px, px, px); }));
  return c.toDataURL('image/png');
}
