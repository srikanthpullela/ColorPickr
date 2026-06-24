// make-icons.js — ColorPickr toolbar icons.
// Rasterizes a real open-source eyedropper outline (Phosphor Icons "eyedropper-fill",
// MIT License — https://github.com/phosphor-icons/core) filled with a 10-color
// rainbow along its diagonal axis, plus a thin dark outline so it stays crisp on
// light AND dark backgrounds. Pure Node (no external deps): self-contained SVG path
// parser (handles arcs + beziers) + scanline fill + custom PNG encoder.
const fs = require('fs');
const zlib = require('zlib');

// Phosphor eyedropper-fill path (viewBox 0 0 256 256).
const D = 'M224,67.3a35.79,35.79,0,0,0-11.26-25.66c-14-13.28-36.72-12.78-50.62,1.13L138.8,66.2a24,24,0,0,0-33.14.77l-5,5a16,16,0,0,0,0,22.64l2,2.06-51,51a39.75,39.75,0,0,0-10.53,38l-8,18.41A13.68,13.68,0,0,0,36,219.3a15.92,15.92,0,0,0,17.71,3.35L71.23,215a39.89,39.89,0,0,0,37.06-10.75l51-51,2.06,2.06a16,16,0,0,0,22.62,0l5-5a24,24,0,0,0,.74-33.18l23.75-23.87A35.75,35.75,0,0,0,224,67.3ZM97,193a24,24,0,0,1-24,6,8,8,0,0,0-5.55.31l-18.1,7.91L57,189.41a8,8,0,0,0,.25-5.75A23.88,23.88,0,0,1,63,159l51-51,33.94,34Z';
const VB = 256;

// ---- minimal SVG path parser -> subpaths of points ----
function tokenize(d) {
  const out = []; const re = /([a-zA-Z])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi; let m;
  while ((m = re.exec(d))) out.push(m[1] || parseFloat(m[2]));
  return out;
}
function arcToPoints(x0, y0, rx, ry, phiDeg, large, sweep, x, y, push) {
  if (rx === 0 || ry === 0) { push(x, y); return; }
  const phi = phiDeg * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
  const dx = (x0 - x) / 2, dy = (y0 - y) / 2;
  const x1 = cp * dx + sp * dy, y1 = -sp * dx + cp * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  let lam = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  let sign = large !== sweep ? 1 : -1;
  let num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  let den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  let co = sign * Math.sqrt(Math.max(0, num / den));
  const cx1 = co * rx * y1 / ry, cy1 = -co * ry * x1 / rx;
  const cx = cp * cx1 - sp * cy1 + (x0 + x) / 2, cy = sp * cx1 + cp * cy1 + (y0 + y) / 2;
  function ang(ux, uy, vx, vy) { const d = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy)); let c = (ux * vx + uy * vy) / d; c = Math.max(-1, Math.min(1, c)); const a = Math.acos(c); return (ux * vy - uy * vx < 0 ? -1 : 1) * a; }
  const t1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI; else if (sweep && dt < 0) dt += 2 * Math.PI;
  const N = Math.max(6, Math.ceil(Math.abs(dt) / (Math.PI / 16)));
  for (let i = 1; i <= N; i++) {
    const t = t1 + dt * (i / N), ct = Math.cos(t), st = Math.sin(t);
    push(cp * rx * ct - sp * ry * st + cx, sp * rx * ct + cp * ry * st + cy);
  }
}
function flatten(d) {
  const t = tokenize(d), subs = []; let i = 0, cmd = '';
  let cx = 0, cy = 0, sx = 0, sy = 0, cur = null;
  const num = () => t[i++];
  function move(x, y) { if (cur && cur.length) subs.push(cur); cur = [[x, y]]; sx = x; sy = y; cx = x; cy = y; }
  function line(x, y) { cur.push([x, y]); cx = x; cy = y; }
  function cubic(x1, y1, x2, y2, x, y) { const N = 24, x0 = cx, y0 = cy; for (let k = 1; k <= N; k++) { const u = k / N, mu = 1 - u; const a = mu * mu * mu, b = 3 * mu * mu * u, c = 3 * mu * u * u, e = u * u * u; cur.push([a * x0 + b * x1 + c * x2 + e * x, a * y0 + b * y1 + c * y2 + e * y]); } cx = x; cy = y; }
  while (i < t.length) {
    if (typeof t[i] === 'string') cmd = t[i++];
    const rel = cmd >= 'a';
    const C = cmd.toUpperCase();
    if (C === 'M') { let x = num(), y = num(); if (rel) { x += cx; y += cy; } move(x, y); cmd = rel ? 'l' : 'L'; }
    else if (C === 'L') { let x = num(), y = num(); if (rel) { x += cx; y += cy; } line(x, y); }
    else if (C === 'H') { let x = num(); if (rel) x += cx; line(x, cy); }
    else if (C === 'V') { let y = num(); if (rel) y += cy; line(cx, y); }
    else if (C === 'C') { let x1 = num(), y1 = num(), x2 = num(), y2 = num(), x = num(), y = num(); if (rel) { x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy; } cubic(x1, y1, x2, y2, x, y); }
    else if (C === 'S') { let x2 = num(), y2 = num(), x = num(), y = num(); if (rel) { x2 += cx; y2 += cy; x += cx; y += cy; } cubic(cx, cy, x2, y2, x, y); }
    else if (C === 'Q') { let x1 = num(), y1 = num(), x = num(), y = num(); if (rel) { x1 += cx; y1 += cy; x += cx; y += cy; } cubic(cx + 2 / 3 * (x1 - cx), cy + 2 / 3 * (y1 - cy), x + 2 / 3 * (x1 - x), y + 2 / 3 * (y1 - y), x, y); }
    else if (C === 'A') { let rx = num(), ry = num(), rot = num(), large = num(), sweep = num(), x = num(), y = num(); if (rel) { x += cx; y += cy; } arcToPoints(cx, cy, rx, ry, rot, large, sweep, x, y, (px, py) => cur.push([px, py])); cx = x; cy = y; }
    else if (C === 'Z') { cur.push([sx, sy]); cx = sx; cy = sy; }
    else { i++; }
  }
  if (cur && cur.length) subs.push(cur);
  return subs;
}
const SUBS = flatten(D);

// actual glyph bounding box so we can scale it to fill the tile
let BB_MINX = Infinity, BB_MINY = Infinity, BB_MAXX = -Infinity, BB_MAXY = -Infinity;
for (const poly of SUBS) for (const p of poly) {
  if (p[0] < BB_MINX) BB_MINX = p[0]; if (p[0] > BB_MAXX) BB_MAXX = p[0];
  if (p[1] < BB_MINY) BB_MINY = p[1]; if (p[1] > BB_MAXY) BB_MAXY = p[1];
}
const BB_W = BB_MAXX - BB_MINX, BB_H = BB_MAXY - BB_MINY;

function inside(x, y) {
  let w = 0;
  for (const poly of SUBS) for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
    const yi = poly[a][1], yj = poly[b][1], xi = poly[a][0], xj = poly[b][0];
    if ((yi > y) !== (yj > y)) { const xc = xi + (y - yi) / (yj - yi) * (xj - xi); if (x < xc) w ^= 1; }
  }
  return w === 1;
}

const STOPS = [
  [255, 59, 48], [255, 149, 0], [255, 204, 0], [52, 199, 89], [0, 199, 190],
  [50, 173, 230], [0, 122, 255], [88, 86, 214], [175, 82, 222], [255, 45, 85],
];
function grad(t) { t = Math.max(0, Math.min(1, t)); const f = t * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(f)), k = f - i, a = STOPS[i], b = STOPS[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
const AX = 210, AY = 46, BX = 44, BY = 212, ABx = BX - AX, ABy = BY - AY, AB2 = ABx * ABx + ABy * ABy;
function axisT(x, y) { return ((x - AX) * ABx + (y - AY) * ABy) / AB2; }

function crc32(b) { let c, crc = 0xffffffff; for (let n = 0; n < b.length; n++) { c = (crc ^ b[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0); const t = Buffer.from(type, 'ascii'); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0); return Buffer.concat([len, t, data, crc]); }
function encodePng(size, raw) { const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); }

const OUTLINE = [20, 20, 24];
function render(size, file, bg) {
  const ss = 4, pad = size * 0.02;
  const scale = (size - pad * 2) / Math.max(BB_W, BB_H);
  const offX = (size - BB_W * scale) / 2, offY = (size - BB_H * scale) / 2;
  const ow = 2.0 / scale;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let py = 0; py < size; py++) {
    const row = py * (size * 4 + 1); raw[row] = 0;
    for (let px = 0; px < size; px++) {
      const off = row + 1 + px * 4; let cov = 0, ocov = 0, gr = 0, gg = 0, gb = 0;
      for (let sx = 0; sx < ss; sx++) for (let sy = 0; sy < ss; sy++) {
        const ux = ((px + (sx + 0.5) / ss) - offX) / scale + BB_MINX, uy = ((py + (sy + 0.5) / ss) - offY) / scale + BB_MINY;
        if (inside(ux, uy)) { cov++; const g = grad(axisT(ux, uy)); gr += g[0]; gg += g[1]; gb += g[2]; }
        else { let near = false; for (let a = 0; a < 8 && !near; a++) { const an = a / 8 * Math.PI * 2; if (inside(ux + Math.cos(an) * ow, uy + Math.sin(an) * ow)) near = true; } if (near) ocov++; }
      }
      const tot = ss * ss;
      if (!cov && !ocov) { if (bg) { raw[off] = bg[0]; raw[off + 1] = bg[1]; raw[off + 2] = bg[2]; raw[off + 3] = 255; } else raw[off + 3] = 0; continue; }
      const sA = cov / tot, oA = ocov / tot, a = sA + oA;
      const sr = cov ? gr / cov : 0, sg = cov ? gg / cov : 0, sb = cov ? gb / cov : 0;
      const r = (sr * sA + OUTLINE[0] * oA) / a, g = (sg * sA + OUTLINE[1] * oA) / a, b = (sb * sA + OUTLINE[2] * oA) / a;
      if (bg) { raw[off] = Math.round(r * a + bg[0] * (1 - a)); raw[off + 1] = Math.round(g * a + bg[1] * (1 - a)); raw[off + 2] = Math.round(b * a + bg[2] * (1 - a)); raw[off + 3] = 255; }
      else { raw[off] = Math.round(r); raw[off + 1] = Math.round(g); raw[off + 2] = Math.round(b); raw[off + 3] = Math.round(a * 255); }
    }
  }
  fs.writeFileSync(file, encodePng(size, raw));
  console.log('wrote', file);
}

[16, 32, 48, 128].forEach((s) => render(s, 'icons/icon' + s + '.png'));
