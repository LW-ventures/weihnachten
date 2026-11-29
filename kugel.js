// Schneekugel als echte 3D-Punktwolke aus Textzeichen (gleiche Technik wie der Baum in index.html):
// jeder Punkt hat Position + Normale, wird gedreht, perspektivisch projiziert und per Z-Buffer
// in eine Zeichenzelle geschrieben; die Helligkeit bestimmt das Zeichen.
// Inhalt: Glaskugel (nur Umriss + Glanzlichter), Dorf mit Kirche, Häusern, Tannen, Schneemann,
// Laternen, ein kleiner Christbaum in der Mitte, Sockel mit umlaufender Gravur, Schnee in der Kugel.
// Wird von index.html geladen (?motiv=kugel). Tippen = schütteln, F / Doppelklick = Vollbild.
(() => {
'use strict';
const CFG = window.KUGEL || {};
const NAME = CFG.name || '', FROM = CFG.from || '', STYLE = CFG.style || 'zucker', PLURAL = !!CFG.plural, TV = !!CFG.tv;
// fein=1: Zeichen auf 2/3 verkleinert, dafür 2,25-mal so viele Punkte (mehr Details, mehr Rechenarbeit)
const FEIN = !!CFG.fein, PD = FEIN ? 2.25 : 1;
const SUBTITLE = FROM ? `${PLURAL ? 'wünschen' : 'wünscht'} ${FROM}` : '';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const FONT = '"Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace';
const TITLE_FONT = px => `900 ${px}px "Arial Black", "Segoe UI Black", Impact, "Helvetica Neue", system-ui, sans-serif`;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

let seed = 24122026;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

// ---------- Farbpaletten (je 10 Helligkeitsstufen, wie beim Baum) ----------
const LEVELS = 10;
const COLORS = [];
const hsl = (h, s, l) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(1)}%)`;
function pal(fn) { const id = COLORS.length / LEVELS; for (let i = 0; i < LEVELS; i++) COLORS.push(fn(i / (LEVELS - 1))); return id; }
const P_GREEN  = pal(b => hsl(138 - b * 18, 50 + b * 20, 15 + b * 40));
const P_TRUNK  = pal(b => hsl(25, 45, 12 + b * 28));
const P_RED    = pal(b => hsl(355, 82, 22 + b * 44));
const P_GOLD   = pal(b => hsl(43, 92, 26 + b * 50));
const P_BLUE   = pal(b => hsl(212, 85, 28 + b * 44));
const P_WARM   = pal(b => hsl(40, 100, 38 + b * 47));
const P_SNOW   = pal(b => hsl(215, 30, 28 + b * 62));
const P_FLASH  = pal(b => hsl(52, 100, 70 + b * 30));
const P_WHITE  = pal(b => hsl(210, 25, 55 + b * 43));
const P_CANDY  = pal(b => hsl(354, 92, 34 + b * 28));
const P_ICE    = pal(b => hsl(200, 90, 70 + b * 26));
const P_GLASS  = pal(b => hsl(200, 45, 30 + b * 55));
const P_WALL1  = pal(b => hsl(36, 38, 22 + b * 44));     // Fachwerk/hell
const P_WALL2  = pal(b => hsl(8, 52, 20 + b * 32));      // Backstein
const P_WALL3  = pal(b => hsl(200, 22, 24 + b * 40));    // blaugrau
const P_STONE  = pal(b => hsl(220, 8, 26 + b * 46));
const P_WOOD   = pal(b => hsl(16, 48, 10 + b * 26));
const P_ROOF   = pal(b => hsl(4, 55, 18 + b * 30));
const P_SMOKE  = pal(b => hsl(220, 8, 24 + b * 36));
const P_ORANGE = pal(b => hsl(25, 95, 35 + b * 30));

// ---------- Punktwolke ----------
const T_GLASS = 0, T_GROUND = 1, T_WALLSNOW = 2, T_BASE = 3, T_GOLDR = 4, T_LETTER = 5, T_WALL = 6, T_ROOF = 7,
      T_ROOFEDGE = 8, T_WIN = 9, T_FRAME = 10, T_DOOR = 11, T_FOL = 12, T_TRUNK = 13, T_TLIGHT = 14, T_STAR = 15,
      T_SNOWMAN = 16, T_COAL = 17, T_NOSE = 18, T_POST = 19, T_LAMP = 20, T_CHIM = 21;
const NTYPES = 22;
// undurchsichtige Flächen: Rückseiten werden weggelassen (sonst schimmern sie an Kanten durch)
const CULL = new Uint8Array(NTYPES);
[T_WALLSNOW, T_BASE, T_GOLDR, T_LETTER, T_WALL, T_ROOF, T_ROOFEDGE, T_WIN, T_FRAME, T_DOOR, T_CHIM].forEach(t => CULL[t] = 1);

const aX = [], aY = [], aZ = [], aNX = [], aNY = [], aNZ = [], aB = [], aT = [], aP = [], aPH = [], aW = [];
function add(x, y, z, nx, ny, nz, birth, type, p, w = 0) {
  const l = Math.hypot(nx, ny, nz) || 1;
  aX.push(x); aY.push(y); aZ.push(z); aNX.push(nx / l); aNY.push(ny / l); aNZ.push(nz / l);
  aB.push(birth); aT.push(type); aP.push(p); aPH.push(rnd()); aW.push(w);
}

// Maße (Kugelmitte im Ursprung, Radius 1)
const Y_CUT = -0.60;                                   // hier sitzt die Kugel im Sockel
const gy = (x, z) => -0.33 + 0.09 * (1 - (x * x + z * z) / 0.81) + 0.015 * Math.sin(x * 7 + 1) * Math.cos(z * 6);
function gNormal(x, z) {
  const e = 0.01, dx = (gy(x + e, z) - gy(x - e, z)) / (2 * e), dz = (gy(x, z + e) - gy(x, z - e)) / (2 * e);
  return [-dx, 1, -dz];
}
const DENS = 15000 * PD;                                    // Punkte pro Flächeneinheit für Häuser

// --- Glaskugel ---
for (let n = 0; n < 28000 * PD; n++) {
  const y = rnd() * 2 - 1; if (y < Y_CUT) continue;
  const th = rnd() * TAU, r = Math.sqrt(1 - y * y);
  add(r * Math.cos(th), y, r * Math.sin(th), r * Math.cos(th), y, r * Math.sin(th), 0.3 + (y - Y_CUT) / (1 - Y_CUT) * 1.1, T_GLASS, P_GLASS);
}
// --- Schneeboden (leichter Hügel) ---
for (let n = 0; n < 16000 * PD; n++) {
  const r = 0.93 * Math.sqrt(rnd()), th = rnd() * TAU, x = r * Math.cos(th), z = r * Math.sin(th), y = gy(x, z);
  if (r * r + y * y > 0.965 * 0.965) continue;
  const [nx, ny, nz] = gNormal(x, z);
  add(x, y, z, nx, ny, nz, 0.7 + r * 0.6, T_GROUND, P_SNOW);
}
// --- Schnee am Glas unterhalb der Bodenlinie (Schnitt durch die Schneedecke) ---
for (let n = 0; n < 7000 * PD; n++) {
  const y = Y_CUT + rnd() * 0.34, th = rnd() * TAU, r = Math.sqrt(0.975 * 0.975 - y * y);
  const x = r * Math.cos(th), z = r * Math.sin(th);
  if (y > gy(x, z)) continue;
  add(x, y, z, x, y * 0.3, z, 0.6, T_WALLSNOW, P_SNOW, gy(x, z) - y);
}

// --- Sockel ---
// Gravur: Text in eine Maske zeichnen, dann um den Sockel wickeln
const ENGRAVE = 'FROHE WEIHNACHTEN  *  FROHE WEIHNACHTEN  *  ';
const MW = 2400, MH = 100;
const maskData = (() => {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH;
  const x = c.getContext('2d');
  x.font = TITLE_FONT(112); const w = x.measureText(ENGRAVE).width;           // Großbuchstaben füllen das Band fast ganz
  x.setTransform(MW / w, 0, 0, 1, 0, 0); x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
  x.fillText(ENGRAVE, 0, MH * 0.5 + 112 * 0.36);
  return x.getImageData(0, 0, MW, MH).data;
})();
const letterAt = (u, v) => maskData[((clamp((v * MH) | 0, 0, MH - 1)) * MW + clamp((u * MW) | 0, 0, MW - 1)) * 4 + 3] > 110;
// goldener Kragen (leicht gewölbt)
for (let n = 0; n < 7000 * PD; n++) {
  const th = rnd() * TAU, f = rnd(), y = -0.68 + f * 0.10;
  const r = 0.80 + 0.028 * Math.sin(Math.PI * f), drdy = 0.028 * Math.PI / 0.10 * Math.cos(Math.PI * f);
  add(r * Math.cos(th), y, r * Math.sin(th), Math.cos(th), -drdy * 0.25, Math.sin(th), 0.2 + f * 0.2, T_GOLDR, P_GOLD);
}
// Holzkörper (nach unten breiter) mit Gravurband
const BODY_TOP = -0.68, BODY_BOT = -0.94, BAND_TOP = -0.70, BAND_BOT = -0.92;
for (let n = 0; n < 34000 * PD; n++) {
  const th = rnd() * TAU, y = BODY_BOT + rnd() * (BODY_TOP - BODY_BOT);
  const r = 0.82 + (BODY_TOP - y) / (BODY_TOP - BODY_BOT) * 0.11;
  const x = r * Math.cos(th), z = r * Math.sin(th), b = 0.05 + (BODY_TOP - y) * 0.4;
  let type = T_BASE, p = P_WOOD, w = 0;
  if (y > BAND_TOP - 0.006 || y < BAND_BOT + 0.006) { type = T_GOLDR; p = P_GOLD; }
  else if (y < BAND_TOP && y > BAND_BOT) {
    const u = 1 - th / TAU, v = (BAND_TOP - y) / (BAND_TOP - BAND_BOT);   // u läuft so, dass vorne von links nach rechts gelesen wird
    if (letterAt(u, v)) { type = T_LETTER; p = P_GOLD; w = u; }
  }
  add(x, y, z, Math.cos(th), 0.42, Math.sin(th), b, type, p, w);
}
// Fußleiste
for (let n = 0; n < 5000 * PD; n++) {
  const th = rnd() * TAU, y = -0.99 + rnd() * 0.05, r = 0.95;
  add(r * Math.cos(th), y, r * Math.sin(th), Math.cos(th), 0, Math.sin(th), 0.15, T_GOLDR, P_GOLD);
}

// --- Bausteine fürs Dorf ---
// lokales Koordinatensystem: x = Breite, z = Tiefe (vorne +z), y = Höhe über dem Boden
function placer(cx, cz, phi, y0) {
  const c = Math.cos(phi), s = Math.sin(phi);
  const f = (lx, ly, lz, nx, ny, nz, birth, type, p, w) =>
    add(cx + lx * c - lz * s, y0 + ly, cz + lx * s + lz * c, nx * c - nz * s, ny, nx * s + nz * c, birth, type, p, w);
  f.world = (lx, ly, lz) => [cx + lx * c - lz * s, y0 + ly, cz + lx * s + lz * c];
  return f;
}
// Wandpunkt: Fenster (leuchtend, mit Sprossen), Tür oder Wand
function wallPt(A, lx, ly, lz, nx, nz, h, rects, wph, wpal, birth) {
  for (let j = 0; j < rects.length; j++) {
    const q = rects[j];
    if (h < q.x0 || h > q.x1 || ly < q.y0 || ly > q.y1) continue;
    const fw = 0.0075, edge = h - q.x0 < fw || q.x1 - h < fw || ly - q.y0 < fw || q.y1 - ly < fw;
    if (q.door) { A(lx, ly, lz, nx, 0, nz, birth, edge ? T_FRAME : T_DOOR, P_WOOD); return; }
    const mull = !q.round && (Math.abs(h - (q.x0 + q.x1) / 2) < 0.0045 || Math.abs(ly - (q.y0 + q.y1) / 2) < 0.0045);
    A(lx, ly, lz, nx, 0, nz, birth, edge || mull ? T_FRAME : T_WIN, edge || mull ? P_WOOD : P_WARM, wph + j * 0.137);
    return;
  }
  A(lx, ly, lz, nx, 0, nz, birth, T_WALL, wpal);
}
function box(A, x0, x1, y0, y1, z0, z1, type, p, birth, faces = 'xXzZy') {
  const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
  const face = (area, fn) => { const n = Math.max(6, Math.round(area * DENS)); for (let k = 0; k < n; k++) fn(rnd(), rnd()); };
  if (faces.includes('x')) face(sy * sz, (a, b) => A(x0, y0 + a * sy, z0 + b * sz, -1, 0, 0, birth, type, p));
  if (faces.includes('X')) face(sy * sz, (a, b) => A(x1, y0 + a * sy, z0 + b * sz, 1, 0, 0, birth, type, p));
  if (faces.includes('z')) face(sy * sx, (a, b) => A(x0 + b * sx, y0 + a * sy, z0, 0, 0, -1, birth, type, p));
  if (faces.includes('Z')) face(sy * sx, (a, b) => A(x0 + b * sx, y0 + a * sy, z1, 0, 0, 1, birth, type, p));
  if (faces.includes('y')) face(sx * sz, (a, b) => A(x0 + a * sx, y1, z0 + b * sz, 0, 1, 0, birth, type, p));
}
const emitters = [];
function house(cx, cz, phi, o) {
  const y0 = gy(cx, cz) - 0.02, A = placer(cx, cz, phi, y0);
  const { w, d, hw, hr } = o, oh = 0.022, L = d / 2 + oh, b0 = o.birth, wph = rnd();
  const bt = ly => b0 + clamp(ly / (hw + hr), 0, 1) * 0.55 + rnd() * 0.12;
  const fwin = o.front || [
    { x0: -w * 0.41, x1: -w * 0.16, y0: hw * 0.38, y1: hw * 0.86 }, { x0: w * 0.16, x1: w * 0.41, y0: hw * 0.38, y1: hw * 0.86 },
    { x0: -w * 0.085, x1: w * 0.085, y0: 0, y1: hw * 0.66, door: true }];
  const bwin = o.back || fwin.filter(q => !q.door);
  const swin = [{ x0: -d * 0.17, x1: d * 0.17, y0: hw * 0.38, y1: hw * 0.86 },
                { x0: -0.017, x1: 0.017, y0: hw + hr * 0.22, y1: hw + hr * 0.22 + 0.032, round: true }];
  for (const sz of [1, -1]) {
    const n = Math.round(w * hw * DENS);
    for (let k = 0; k < n; k++) { const lx = (rnd() - 0.5) * w, ly = rnd() * hw; wallPt(A, lx, ly, sz * d / 2, 0, sz, lx, sz > 0 ? fwin : bwin, wph, o.pal, bt(ly)); }
  }
  for (const sx of [1, -1]) {
    const n = Math.round(d * (hw + hr) * DENS);
    for (let k = 0; k < n; k++) {
      const lz = (rnd() - 0.5) * d, ly = rnd() * (hw + hr);
      if (ly > hw + hr * (1 - Math.abs(lz) / (d / 2))) continue;
      wallPt(A, sx * w / 2, ly, lz, sx, 0, lz, swin, wph + 0.5, o.pal, bt(ly));
    }
  }
  // Satteldach mit Schnee; Traufkante und Giebelränder bleiben rot
  const nl = Math.hypot(1, hr / L), rw = w + 2 * oh;
  for (const sz of [1, -1]) {
    const n = Math.round(rw * Math.hypot(L, hr) * DENS);
    for (let k = 0; k < n; k++) {
      const lx = (rnd() - 0.5) * rw, tt = rnd(), lz = sz * tt * L, ly = hw + hr * (1 - tt) + 0.004;
      const edge = tt > 0.86 || Math.abs(lx) > rw / 2 - 0.009 || rnd() < 0.06;
      A(lx, ly, lz, 0, 1 / nl, sz * (hr / L) / nl, bt(ly) + 0.1, edge ? T_ROOFEDGE : T_ROOF, edge ? P_ROOF : P_WHITE);
    }
  }
  if (o.chimney !== false) {
    const chx = w * 0.24, chz = -L * 0.42, base = hw + hr * (1 - 0.42) - 0.01, top = hw + hr + 0.04, hs = 0.019;
    box(A, chx - hs, chx + hs, base, top, chz - hs, chz + hs, T_CHIM, P_WALL2, b0 + 0.5);
    emitters.push({ p: A.world(chx, top + 0.01, chz), acc: rnd() });
  }
  return A;
}
function pyramid(A, cx, cz, hs, y0, h, birth) {
  const apex = [cx, y0 + h, cz], C = [[cx - hs, cz - hs], [cx + hs, cz - hs], [cx + hs, cz + hs], [cx - hs, cz + hs]];
  for (let f = 0; f < 4; f++) {
    const a = C[f], b = C[(f + 1) % 4];
    const ax = a[0], az = a[1], bx = b[0], bz = b[1];
    const mx = (ax + bx) / 2 - cx, mz = (az + bz) / 2 - cz, ml = Math.hypot(mx, mz);
    const nx = mx / ml * h, nz = mz / ml * h, ny = hs;                 // Flächennormale (nach außen, schräg oben)
    const n = Math.round(hs * 2 * Math.hypot(h, hs) * 0.5 * DENS);
    for (let k = 0; k < n; k++) {
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const x = ax + u * (bx - ax) + v * (apex[0] - ax), z = az + u * (bz - az) + v * (apex[2] - az), y = y0 + v * h;
      const snow = rnd() < 0.35;
      A(x, y, z, nx, ny, nz, birth + v * 0.3, snow ? T_ROOF : T_ROOFEDGE, snow ? P_WHITE : P_ROOF);
    }
  }
}
function fir(cx, cz, h, r, n, birth, lights) {
  n = Math.round(n * PD);
  const y0 = gy(cx, cz) - 0.01, th0 = h * 0.12, tiers = h > 0.3 ? 5 : 3;
  const rAt = u => { const f = (u * tiers) % 1; return r * (1 - u) * (0.6 + 0.4 * (1 - f)) + 0.003; };
  for (let k = 0; k < n;) {
    const u = rnd(); if (rnd() > (1 - u) * 0.9 + 0.1) continue; k++;
    const th = rnd() * TAU, rr = rAt(u) * (0.78 + 0.22 * Math.sqrt(rnd()));
    add(cx + rr * Math.cos(th), y0 + th0 + u * (h - th0), cz + rr * Math.sin(th), Math.cos(th), 0.45, Math.sin(th), birth + u * 0.5, T_FOL, P_GREEN);
  }
  for (let k = 0; k < Math.max(20, n * 0.04); k++) {
    const th = rnd() * TAU, v = rnd(), tr = r * 0.13;
    add(cx + tr * Math.cos(th), y0 + v * th0 * 1.3, cz + tr * Math.sin(th), Math.cos(th), 0, Math.sin(th), birth, T_TRUNK, P_TRUNK);
  }
  if (lights) {
    const pals = [P_WARM, P_RED, P_WARM, P_BLUE, P_WARM];
    for (let i = 0; i < lights; i++) {
      const u = 0.04 + (i / lights) * 0.88, th = u * 5 * TAU, rr = rAt(u) + 0.006;
      add(cx + rr * Math.cos(th), y0 + th0 + u * (h - th0), cz + rr * Math.sin(th), Math.cos(th), 0.3, Math.sin(th), birth + 0.6 + u * 0.6, T_TLIGHT, pals[i % 5]);
    }
    for (let k = 0; k < 14; k++) {
      const a = rnd() * TAU, q = rnd() * 0.012;
      add(cx + q * Math.cos(a), y0 + h + 0.012 + (rnd() - 0.5) * 0.02, cz + q * Math.sin(a), 0, 0, 1, birth + 1.3, T_STAR, P_GOLD);
    }
  }
}
function sphere(x, y, z, r, type, p, birth, dens = 32000 * PD) {
  const n = Math.round(4 * Math.PI * r * r * dens);
  for (let k = 0; k < n; k++) {
    const v = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - v * v);
    add(x + q * Math.cos(a) * r, y + v * r, z + q * Math.sin(a) * r, q * Math.cos(a), v, q * Math.sin(a), birth, type, p);
  }
}
function snowman(cx, cz, phi, birth) {
  const A = placer(cx, cz, phi, gy(cx, cz) - 0.006);
  const parts = [[0.058, 0.050], [0.042, 0.050 + 0.058 + 0.028], [0.030, 0.050 + 0.058 + 0.028 + 0.042 + 0.020]];
  const P0 = A.world(0, 0, 0);
  parts.forEach(([r, y], i) => sphere(P0[0], P0[1] + y, P0[2], r, T_SNOWMAN, P_WHITE, birth + i * 0.15));
  const hy = parts[2][1], hr = parts[2][0];
  for (let k = 0; k < 40; k++) { const t = rnd(); A((rnd() - 0.5) * 0.004, hy + (rnd() - 0.5) * 0.004, hr + t * 0.032, 0, 0, 1, birth + 0.5, T_NOSE, P_ORANGE); }
  for (const ex of [-0.011, 0.011]) for (let k = 0; k < 10; k++) A(ex + (rnd() - 0.5) * 0.003, hy + 0.008 + (rnd() - 0.5) * 0.003, hr * 0.93, 0, 0, 1, birth + 0.5, T_COAL, P_STONE);
  for (const by of [-0.012, 0.004, 0.02]) for (let k = 0; k < 10; k++) A((rnd() - 0.5) * 0.004, parts[1][1] + by, parts[1][0] * Math.sqrt(1 - (by / parts[1][0]) ** 2) + 0.001, 0, 0, 1, birth + 0.5, T_COAL, P_STONE);
  // Hut
  const hb = hy + hr * 0.75;
  for (let k = 0; k < 260; k++) {
    const a = rnd() * TAU, top = rnd() < 0.3, rr = top ? 0.021 * Math.sqrt(rnd()) : 0.021, yy = top ? 0.038 : rnd() * 0.038;
    A(rr * Math.cos(a), hb + yy, rr * Math.sin(a), top ? 0 : Math.cos(a), top ? 1 : 0, top ? 0 : Math.sin(a), birth + 0.6, T_COAL, P_STONE);
  }
}
function lamp(cx, cz, birth) {
  const y0 = gy(cx, cz) - 0.01, h = 0.2;
  for (let k = 0; k < 140; k++) { const a = rnd() * TAU, v = rnd(); add(cx + 0.0045 * Math.cos(a), y0 + v * h, cz + 0.0045 * Math.sin(a), Math.cos(a), 0, Math.sin(a), birth + v * 0.3, T_POST, P_STONE); }
  sphere(cx, y0 + h + 0.012, cz, 0.012, T_LAMP, P_WARM, birth + 0.4, 60000);
  for (let k = 0; k < 60; k++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * 0.018; add(cx + q * Math.cos(a), y0 + h + 0.026, cz + q * Math.sin(a), 0, 1, 0, birth + 0.4, T_ROOF, P_WHITE); }
}

// --- Dorf: fünf Gebäude im Kreis, Front nach außen ---
const RING = 0.55, A0 = 0.35;
const ringPos = i => { const a = A0 + i * TAU / 5; return [RING * Math.cos(a), RING * Math.sin(a), a - Math.PI / 2]; };
{
  const kinds = [
    { w: 0.31, d: 0.23, hw: 0.18, hr: 0.14, pal: P_WALL1 },
    { w: 0.26, d: 0.22, hw: 0.20, hr: 0.12, pal: P_WALL2 },
    null,                                                     // Kirche
    { w: 0.33, d: 0.22, hw: 0.16, hr: 0.13, pal: P_WALL3 },
    { w: 0.25, d: 0.23, hw: 0.19, hr: 0.155, pal: P_WALL1 },
  ];
  kinds.forEach((k, i) => {
    const [x, z, phi] = ringPos(i), birth = 1.5 + i * 0.3;
    if (k) { house(x, z, phi, { ...k, birth }); return; }
    // Kirche: Schiff + Turm mit Spitzdach und Kreuz
    const w = 0.36, d = 0.24, hw = 0.20, hr = 0.13;
    const tall = [{ x0: -w * 0.42, x1: -w * 0.28, y0: hw * 0.28, y1: hw * 0.86 }, { x0: w * 0.28, x1: w * 0.42, y0: hw * 0.28, y1: hw * 0.86 }];
    const A = house(x, z, phi, { w, d, hw, hr, pal: P_STONE, birth, chimney: false, front: tall, back: tall });
    const tx = 0.066, tz0 = d / 2 - 0.01, tz1 = d / 2 + 0.13, th = 0.38, tb = birth + 0.4;
    const tw = [{ x0: -0.028, x1: 0.028, y0: 0, y1: 0.12, door: true }, { x0: -0.022, x1: 0.022, y0: 0.27, y1: 0.34 }];
    const tside = [{ x0: -0.022, x1: 0.022, y0: 0.27, y1: 0.34 }];
    const tc = (tz0 + tz1) / 2;
    for (let k = 0; k < Math.round(0.132 * th * DENS); k++) { const lx = (rnd() - 0.5) * 2 * tx, ly = rnd() * th; wallPt(A, lx, ly, tz1, 0, 1, lx, tw, 0.7, P_STONE, tb + ly); }
    for (const sx of [1, -1]) for (let k = 0; k < Math.round(0.14 * th * DENS); k++) {
      const lz = tz0 + rnd() * (tz1 - tz0), ly = rnd() * th; wallPt(A, sx * tx, ly, lz, sx, 0, lz - tc, tside, 0.9, P_STONE, tb + ly);
    }
    pyramid(A, 0, tc, tx + 0.008, th, 0.19, tb + 0.4);
    for (let k = 0; k < 40; k++) A(0, th + 0.19 + rnd() * 0.055, tc, 0, 0, 1, tb + 0.9, T_STAR, P_GOLD);
    for (let k = 0; k < 20; k++) A((rnd() - 0.5) * 0.03, th + 0.19 + 0.036, tc, 0, 0, 1, tb + 0.9, T_STAR, P_GOLD);
  });
}
// Christbaum in der Mitte, Tannen am Rand, Schneemann und Laternen dazwischen
fir(0, 0, 0.56, 0.19, 9000, 2.9, 70);
for (let i = 0; i < 5; i++) {
  const a = A0 + (i + 0.5) * TAU / 5;
  fir(0.79 * Math.cos(a), 0.79 * Math.sin(a), 0.23 + 0.06 * ((i * 7) % 3) / 2, 0.075, 1100, 2.3 + i * 0.1, 0);
  fir(0.70 * Math.cos(a + 0.22), 0.70 * Math.sin(a + 0.22), 0.16, 0.052, 550, 2.4 + i * 0.1, 0);
}
{
  const a1 = A0 + 0.5 * TAU / 5, a2 = A0 + 2.5 * TAU / 5, a3 = A0 + 3.5 * TAU / 5, a4 = A0 + 1.5 * TAU / 5;
  snowman(0.31 * Math.cos(a1), 0.31 * Math.sin(a1), a1 - Math.PI / 2, 3.2);
  lamp(0.32 * Math.cos(a2), 0.32 * Math.sin(a2), 3.0);
  lamp(0.32 * Math.cos(a3), 0.32 * Math.sin(a3), 3.1);
  fir(0.32 * Math.cos(a4), 0.32 * Math.sin(a4), 0.15, 0.05, 500, 2.7, 0);
}

const N = aX.length;
const X = Float32Array.from(aX), Y = Float32Array.from(aY), Z = Float32Array.from(aZ);
const NX = Float32Array.from(aNX), NY = Float32Array.from(aNY), NZ = Float32Array.from(aNZ);
const BIRTH = Float32Array.from(aB), TYPE = Uint8Array.from(aT), PAL = Uint8Array.from(aP), PH = Float32Array.from(aPH), WV = Float32Array.from(aW);

// ---------- Schnee in der Kugel ----------
const NS = 750;
const SX = new Float32Array(NS), SY = new Float32Array(NS), SZ = new Float32Array(NS);
const SVX = new Float32Array(NS), SVY = new Float32Array(NS), SVZ = new Float32Array(NS);
const SF = new Float32Array(NS), SPH = new Float32Array(NS), SK = new Uint8Array(NS);
function spawnSnow(i, anywhere) {
  const r = 0.86 * Math.sqrt(rnd()), a = rnd() * TAU, x = r * Math.cos(a), z = r * Math.sin(a);
  const top = Math.sqrt(Math.max(0, 0.93 * 0.93 - r * r)), g = gy(x, z);
  SX[i] = x; SZ[i] = z; SY[i] = anywhere ? g + rnd() * (top - g) : top - rnd() * 0.12;
  SVX[i] = SVZ[i] = 0; SVY[i] = -SF[i];
}
for (let i = 0; i < NS; i++) {
  const b = rnd(); SK[i] = b > 0.86 ? 2 : b > 0.55 ? 1 : 0;
  SF[i] = 0.055 + rnd() * 0.06 + SK[i] * 0.012; SPH[i] = rnd() * TAU;
  spawnSnow(i, true);
}
let smoke = [];

// ---------- Zeichen ----------
const code = s => [...s].map(c => c.charCodeAt(0));
const CH = []; for (let i = 0; i < 128; i++) CH.push(String.fromCharCode(i));
const C_STAR = 42, C_PLUS = 43, C_AT = 64, C_HASH = 35, C_DOT = 46, C_COLON = 58, C_DASH = 45, C_BAR = 124, C_SL = 47, C_BS = 92,
      C_EQ = 61, C_COMMA = 44, C_o = 111, C_O = 79;
const R_FOL = code('.,:;=+*#%@'), R_TRUNK = code(':|#H'), R_WALL = code('.:=+#%'), R_WOOD = code('.:;=+#%'), R_GOLD = code(':-=+*#'),
      R_SNOWM = code('.:oO0@'), TEXT_RAMP = code('#@%&$8B');

// Licht von links oben vorne (wie beim Baum)
const LL = Math.hypot(-0.5, 0.6, 0.65), LX = -0.5 / LL, LY = 0.6 / LL, LZ = 0.65 / LL;
const HL = Math.hypot(LX, LY, LZ + 1), HX = LX / HL, HY = LY / HL, HZ = (LZ + 1) / HL;
const TILT = 0.2, D = 5.5, SPIN = 0.18;                 // ruhige Drehung: eine Runde in etwa 35 Sekunden

// ---------- Layout ----------
let W, H, dpr, s, cx, cy, fs, cw, chH, cols, rows, zbuf, cellChar, cellCol, bg, gridFont, ready = false;
let nameCells = [], tcw, tch, tfs, titleFont, titleY, titleH, subY, subSize, bgStars = [];
const T_NAME = 3.9, NAME_DUR = 1.1, T_SUB = T_NAME + (NAME ? NAME_DUR + 0.3 : 0), SUB_DT = 0.05;

function layout() {
  if (innerWidth < 20 || innerHeight < 20) { ready = false; return; }
  ready = true;
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Name unter der Kugel (als Zeichenschrift wie beim Baum), darunter der Absender
  ctx.font = TITLE_FONT(100);
  const full = NAME ? NAME + '!' : '';
  const nSize = NAME ? Math.min(W * 0.86 / (ctx.measureText(full).width / 100), H * 0.085) : 0;
  titleH = NAME ? nSize * 1.05 : 0;
  subSize = SUBTITLE ? Math.max(12, Math.min(22, W / (Math.max(10, SUBTITLE.length) * 0.6) * 0.8)) : 0;
  const block = titleH + (SUBTITLE ? subSize * 2 : 0);
  const margin = H * 0.03, gap = block ? H * 0.02 : 0, hint = TV ? 0 : 26;
  const EXT = 2.42;                                      // Höhe der Szene in Kugelradien (Kugel + Sockel, mit Perspektive)
  s = Math.min((H - 2 * margin - hint - block - gap) / EXT, W / 2.4);
  const content = EXT * s + gap + block;
  const top = Math.max(margin, (H - hint - content) / 2);
  cx = W / 2; cy = top + 1.04 * s;
  titleY = top + EXT * s + gap; subY = titleY + titleH + subSize * 0.5;

  // deutlich feineres Raster als vorher: viele kleine Zeichen = mehr Details
  fs = Math.max(4, clamp(s / 38, 5, 10.5) * (FEIN ? 2 / 3 : 1));
  gridFont = `${fs}px ${FONT}`;
  ctx.font = gridFont; cw = ctx.measureText('M').width; chH = fs;
  cols = Math.ceil(W / cw); rows = Math.ceil(H / chH);
  zbuf = new Float32Array(cols * rows); cellChar = new Uint8Array(cols * rows); cellCol = new Uint16Array(cols * rows);

  // Namen als Maske zeichnen und in Zeichenzellen abtasten
  nameCells = [];
  tfs = Math.max(5, fs * 0.9); tcw = cw * 0.9; tch = tfs * 0.85; titleFont = `${tfs}px ${FONT}`;
  if (NAME) {
    const mc = document.createElement('canvas'); mc.width = Math.ceil(W); mc.height = Math.ceil(titleH);
    const mx = mc.getContext('2d');
    mx.textAlign = 'center'; mx.textBaseline = 'middle'; mx.fillStyle = '#fff'; mx.font = TITLE_FONT(nSize);
    mx.fillText(full, W / 2, titleH / 2);
    const md = mx.getImageData(0, 0, mc.width, mc.height).data;
    const tcols = Math.floor(W / tcw), trows = Math.floor(titleH / tch), xOff = (W - tcols * tcw) / 2;
    let tr = 7;
    for (let r = 0; r < trows; r++) for (let c = 0; c < tcols; c++) {
      const px = Math.floor(xOff + (c + 0.5) * tcw), py = Math.floor((r + 0.5) * tch);
      if (md[(py * mc.width + px) * 4 + 3] <= 85) continue;
      tr = (Math.imul(tr, 1664525) + 1013904223) >>> 0;
      const ph = tr / 4294967296;
      nameCells.push({ x: xOff + c * tcw, y: titleY + r * tch, c, r, ph, birth: T_NAME + (c / tcols) * NAME_DUR * 0.8 + ph * NAME_DUR * 0.2 });
    }
  }

  bg = ctx.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.35, Math.max(W, H) * 0.8);
  bg.addColorStop(0, '#0d1630'); bg.addColorStop(0.55, '#070b1a'); bg.addColorStop(1, '#03040a');

  // ein paar ferne Sterne außerhalb der Kugel
  bgStars = [];
  const nst = Math.round(cols * rows / 170);
  for (let i = 0; i < nst; i++) {
    const c = (Math.random() * cols) | 0, r = (Math.random() * rows) | 0;
    const px = (c + 0.5) * cw, py = (r + 0.5) * chH;
    if (Math.hypot(px - cx, py - cy) < s * 1.12) continue;                         // Kugel
    if (Math.abs(px - cx) < s * 1.1 && py > cy && py < cy + s * 1.35) continue;    // Sockel
    if (NAME && py > titleY - chH && py < titleY + titleH + chH) continue;
    bgStars.push({ k: r * cols + c, ph: Math.random() * TAU, big: Math.random() < 0.12 });
  }
}
addEventListener('resize', layout);
layout();

// ---------- Animation ----------
let t0 = 0, last = 0, lastDraw = 0, shake = 0, spinExtra = 0, spinBoost = 0;
const tOffset = reduceMotion ? 6 : 0;

function doShake() {
  shake = 1; spinBoost = Math.min(1.6, spinBoost + 0.9);
  for (let i = 0; i < NS; i++) {
    SVX[i] += (rnd() - 0.5) * 1.1; SVZ[i] += (rnd() - 0.5) * 1.1; SVY[i] += 0.35 + rnd() * 0.9;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) { layout(); if (!ready) return; }
  if (!t0) { t0 = now; last = now; }
  if (now - lastDraw < 30) return;                      // ~30 Bilder/s reichen für die ruhige Szene
  lastDraw = now;
  const dt = Math.min(0.06, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000 + tOffset;

  shake = Math.max(0, shake - dt * 1.2);
  spinExtra += spinBoost * dt; spinBoost *= Math.exp(-dt * 1.3);
  const ang = 0.9 + t * SPIN * (reduceMotion ? 0.4 : 1) + spinExtra;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const tilt = TILT + 0.035 * shake * Math.sin(t * 13);
  const CT = Math.cos(tilt), ST = Math.sin(tilt);
  zbuf.fill(0); cellChar.fill(0);
  const sc = s;

  // 1) Punktwolke drehen, projizieren, Z-Buffer
  for (let i = 0; i < N; i++) {
    const age = t - BIRTH[i]; if (age < 0) continue;
    const x = X[i], y = Y[i], z = Z[i];
    const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
    const y2 = y * CT - z1 * ST, z2 = y * ST + z1 * CT;
    const p = D / (D - z2);
    const col = ((cx + x1 * sc * p) / cw) | 0, row = ((cy - y2 * sc * p) / chH) | 0;
    if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
    const k = row * cols + col;
    const ty = TYPE[i];
    // Blickrichtung zur Kamera (sitzt bei z = D)
    const vx = -x1, vy = -y2, vz = D - z2, vInv = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz);

    if (ty === T_GLASS) {
      // Glas: nur der Umriss (Silhouette) und die Glanzlichter, sonst durchsichtig.
      // Kugel um den Ursprung mit Radius 1 → die gedrehte Normale ist die gedrehte Position.
      const nx1 = x1, ny2 = y2, nz2 = z2, fc = (nx1 * vx + ny2 * vy + nz2 * vz) * vInv;
      let ch, ci, zz;
      const af = fc < 0 ? -fc : fc;
      if (af < 0.09) {
        const lit = Math.max(0, nx1 * LX + ny2 * LY + nz2 * LZ);
        const ax = nx1 < 0 ? -nx1 : nx1, ay = ny2 < 0 ? -ny2 : ny2;
        ch = ay > 2.4 * ax ? C_DASH : ax > 2.4 * ay ? C_BAR : (nx1 * ny2 > 0 ? C_BS : C_SL);
        ci = P_GLASS * LEVELS + clamp((2.5 + lit * 7) | 0, 0, 9); zz = p + 2;
      } else if (fc > 0) {
        const sp = nx1 * HX + ny2 * HY + nz2 * HZ;
        if (sp > 0.9992) { ch = C_AT; ci = P_WHITE * LEVELS + 9; zz = p + 2; }
        else if (sp > 0.997) { ch = C_STAR; ci = P_ICE * LEVELS + 7; zz = p + 2; }
        else if (sp > 0.985 && PH[i] > 0.75) { ch = C_DOT; ci = P_ICE * LEVELS + 4; zz = 1e-4; }
        else if (af < 0.22 && PH[i] > 0.82) { ch = C_DOT; ci = P_GLASS * LEVELS + 2; zz = 1e-4; }
        else continue;
      } else continue;
      if (age < 0.3) { ch = C_STAR; ci = P_FLASH * LEVELS + clamp((9 - age * 30) | 0, 0, 9); zz = p + 2; }
      if (zz <= zbuf[k]) continue;
      zbuf[k] = zz; cellChar[k] = ch; cellCol[k] = ci; continue;
    }
    if (p <= zbuf[k]) continue;                        // verdeckt: Normale gar nicht erst rechnen
    const nx = NX[i], ny = NY[i], nz = NZ[i];
    const nx1 = nx * ca + nz * sa, nz1 = -nx * sa + nz * ca;
    const ny2 = ny * CT - nz1 * ST, nz2 = ny * ST + nz1 * CT;
    if (CULL[ty] && (nx1 * vx + ny2 * vy + nz2 * vz) * vInv < -0.04) continue;
    zbuf[k] = p;

    if (age < 0.3 && ty !== T_GROUND && ty !== T_WALLSNOW) {
      cellChar[k] = C_STAR; cellCol[k] = P_FLASH * LEVELS + clamp((9 - age * 30) | 0, 0, 9); continue;
    }
    const dif = Math.max(0, nx1 * LX + ny2 * LY + nz2 * LZ);
    const ph = PH[i];
    let ch, lv, pl = PAL[i];
    switch (ty) {
      case T_GROUND: case T_WALLSNOW: {
        const tw = ph > 0.965 ? 0.5 + 0.5 * Math.sin(t * 3 + ph * 50) : 0;
        lv = clamp((1.5 + dif * 4.5 + ph * 2 + tw * 4 - (ty === T_WALLSNOW ? 1.5 + WV[i] * 8 : 0)) | 0, 0, 9);
        ch = tw > 0.7 ? C_STAR : ph > 0.88 ? C_STAR : ph > 0.45 ? C_COLON : C_DOT;
        if (ty === T_WALLSNOW && ch === C_STAR && tw < 0.7) ch = C_COLON;
        break;
      }
      case T_BASE: { const b = clamp((0.15 + 0.85 * dif) * (0.7 + 0.4 * ph), 0, 0.999); lv = clamp((1 + b * 4) | 0, 0, 9); ch = R_WOOD[(b * 4) | 0]; break; }
      case T_GOLDR: {
        const spec = Math.pow(Math.max(0, nx1 * HX + ny2 * HY + nz2 * HZ), 30);
        if (spec > 0.75 && ph > 0.5) { ch = C_STAR; pl = P_FLASH; lv = 8; }
        else { const b = clamp(0.15 + 0.85 * dif, 0, 0.999); lv = clamp((2 + b * 7) | 0, 0, 9); ch = R_GOLD[(b * R_GOLD.length) | 0]; }
        break;
      }
      case T_LETTER: {
        const sh = Math.sin(WV[i] * TAU * 4 - t * 1.4);             // Schimmer wandert um den Sockel
        if (sh > 0.993 && ph > 0.55) { ch = C_STAR; pl = P_FLASH; lv = 9; }
        else { lv = clamp((6 + dif * 3.5 + sh * 0.6) | 0, 0, 9); ch = C_HASH; }
        break;
      }
      case T_WALL: case T_CHIM: { const b = clamp((0.18 + 0.82 * dif) * (0.82 + 0.3 * ph), 0, 0.999); lv = (b * 10) | 0; ch = R_WALL[(b * R_WALL.length) | 0]; break; }
      case T_ROOF: { lv = clamp((3 + dif * 6 + ph * 1.2) | 0, 0, 9); ch = lv > 7 ? C_HASH : lv > 5 ? C_STAR : C_COLON; break; }
      case T_ROOFEDGE: { const b = clamp(0.2 + 0.8 * dif, 0, 0.999); lv = (b * 10) | 0; ch = R_WALL[(b * R_WALL.length) | 0]; break; }
      case T_WIN: {
        // warmes Licht, flackert leicht; ab und zu geht in einem Fenster das Licht für eine Weile aus
        const w = WV[i], on = Math.sin(t * (0.025 + (w % 1) * 0.03) + w * 40) > -0.82;
        if (on) { lv = clamp((7.2 + 1.2 * Math.sin(t * 0.7 + w * 23) + ph * 1.2) | 0, 0, 9); ch = lv > 8 ? C_AT : C_HASH; }
        else { lv = 1; ch = C_EQ; }
        break;
      }
      case T_FRAME: lv = clamp((2 + dif * 4) | 0, 0, 9); ch = C_PLUS; break;
      case T_DOOR: lv = clamp((1 + dif * 3) | 0, 0, 9); ch = C_HASH; break;
      case T_FOL: {
        if (dif > 0.2 && (i * 0.6180339887) % 1 < 0.22) { ch = ph > 0.7 ? C_STAR : ph > 0.35 ? C_COLON : C_DOT; pl = P_WHITE; lv = clamp((3 + dif * 6) | 0, 0, 9); break; }
        const b = clamp((0.28 + 0.72 * dif) * (0.75 + 0.45 * ph), 0, 0.999); lv = (b * 10) | 0; ch = R_FOL[lv]; break;
      }
      case T_TRUNK: { const b = clamp(0.2 + 0.8 * dif, 0, 0.999); lv = (b * 10) | 0; ch = R_TRUNK[(b * 4) | 0]; break; }
      case T_TLIGHT: { const tw = 0.5 + 0.5 * Math.sin(t * (1.5 + ph * 2) + ph * 20); lv = clamp((5 + tw * 4) | 0, 0, 9); ch = tw > 0.45 ? C_STAR : C_PLUS; break; }
      case T_STAR: lv = clamp((8 + Math.sin(t * 2 + ph * 9)) | 0, 0, 9); ch = ph > 0.6 ? C_AT : C_STAR; break;
      case T_SNOWMAN: { const b = clamp(0.2 + 0.8 * dif, 0, 0.999); lv = clamp((3 + b * 7) | 0, 0, 9); ch = R_SNOWM[(b * R_SNOWM.length) | 0]; break; }
      case T_COAL: lv = 2; ch = C_HASH; break;
      case T_NOSE: lv = 8; ch = C_STAR; break;
      case T_POST: lv = clamp((2 + dif * 5) | 0, 0, 9); ch = C_BAR; break;
      case T_LAMP: lv = clamp((8 + 1.2 * Math.sin(t * 5 + ph * 7)) | 0, 0, 9); ch = ph > 0.5 ? C_AT : C_O; break;
      default: lv = 5; ch = C_DOT;
    }
    cellChar[k] = ch; cellCol[k] = pl * LEVELS + lv;
  }

  // 2) Rauch aus den Schornsteinen
  for (const e of emitters) {
    e.acc += dt;
    if (e.acc > 0.75 && t > 3) { e.acc = 0; smoke.push({ x: e.p[0], y: e.p[1], z: e.p[2], age: 0, ph: Math.random() * TAU }); }
  }
  for (let i = smoke.length - 1; i >= 0; i--) {
    const q = smoke[i];
    q.age += dt; q.y += 0.045 * dt; q.x += Math.sin(q.age * 0.8 + q.ph) * 0.012 * dt; q.z += Math.cos(q.age * 0.6 + q.ph) * 0.012 * dt;
    if (q.age > 7 || q.x * q.x + q.y * q.y + q.z * q.z > 0.9 * 0.9) { smoke[i] = smoke[smoke.length - 1]; smoke.pop(); continue; }
    const ch = q.age < 1.6 ? C_O : q.age < 3.6 ? C_o : q.age < 5.5 ? C_DOT : C_COMMA;
    plot(q.x, q.y, q.z, ch, P_SMOKE * LEVELS + clamp((6.5 - q.age * 0.8) | 0, 0, 9));
  }

  // 3) Schnee in der Kugel
  const relax = 1 - Math.exp(-dt * 0.9), shown = reduceMotion ? NS : Math.round(NS * clamp((t - 1.2) / 2.5, 0, 1));
  for (let i = 0; i < NS; i++) {
    const ph = SPH[i];
    SVX[i] += (0.028 * Math.sin(t * 0.4 + ph * 6) - SVX[i]) * relax;
    SVZ[i] += (0.028 * Math.cos(t * 0.33 + ph * 5) - SVZ[i]) * relax;
    SVY[i] += (-SF[i] - SVY[i]) * relax;
    let x = SX[i] + SVX[i] * dt, y = SY[i] + SVY[i] * dt, z = SZ[i] + SVZ[i] * dt;
    const r2 = x * x + y * y + z * z;
    if (r2 > 0.94 * 0.94) {                              // am Glas abprallen
      const r = Math.sqrt(r2), ux = x / r, uy = y / r, uz = z / r, vn = SVX[i] * ux + SVY[i] * uy + SVZ[i] * uz;
      if (vn > 0) { SVX[i] -= 1.6 * vn * ux; SVY[i] -= 1.6 * vn * uy; SVZ[i] -= 1.6 * vn * uz; }
      x = ux * 0.94; y = uy * 0.94; z = uz * 0.94;
    }
    const g = gy(x, z);
    if (y < g) {
      if (SVY[i] < -0.3) { y = g + 0.003; SVY[i] = -SVY[i] * 0.35; }
      else { spawnSnow(i, false); x = SX[i]; y = SY[i]; z = SZ[i]; }
    }
    SX[i] = x; SY[i] = y; SZ[i] = z;
    if (i >= shown) continue;
    const kind = SK[i];
    const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, z2 = y * ST + z1 * CT, f = clamp((D / (D - z2) - 0.86) / 0.34, 0, 1);
    const ch = kind === 2 ? C_STAR : kind === 1 ? C_PLUS : C_DOT;
    plot(x, y, z, ch, P_SNOW * LEVELS + clamp((3 + f * 5 + kind) | 0, 0, 9));
  }

  function plot(x, y, z, ch, ci) {
    const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
    const y2 = y * CT - z1 * ST, z2 = y * ST + z1 * CT, p = D / (D - z2);
    const col = ((cx + x1 * sc * p) / cw) | 0, row = ((cy - y2 * sc * p) / chH) | 0;
    if (col < 0 || col >= cols || row < 0 || row >= rows) return;
    const k = row * cols + col;
    if (p <= zbuf[k]) return;
    zbuf[k] = p; cellChar[k] = ch; cellCol[k] = ci;
  }

  // 4) ferne Sterne (nur in leeren Zellen)
  for (const st of bgStars) {
    if (cellChar[st.k]) continue;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.9 + st.ph);
    cellChar[st.k] = st.big && tw > 0.7 ? C_PLUS : C_DOT; cellCol[st.k] = P_SNOW * LEVELS + clamp((1 + tw * 3) | 0, 0, 9);
  }

  // ---------- Zeichnen ----------
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.font = gridFont; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  let cur = -1;
  for (let k = 0; k < cellChar.length; k++) {
    const c = cellChar[k]; if (!c) continue;
    const ci = cellCol[k]; if (ci !== cur) { ctx.fillStyle = COLORS[ci]; cur = ci; }
    ctx.fillText(CH[c], (k % cols) * cw, ((k / cols) | 0) * chH);
  }
  drawName(t);
  drawTyped(t, SUBTITLE, subSize, subY, T_SUB, SUB_DT);
  drawHint(t);
}

function drawName(t) {
  if (!nameCells.length) return;
  ctx.font = titleFont; ctx.textBaseline = 'top';
  let cur = -1;
  for (const c of nameCells) {
    const age = t - c.birth; if (age < 0) continue;
    let ch, ci;
    if (age < 0.35) { ch = age < 0.15 ? C_AT : C_STAR; ci = P_FLASH * LEVELS + clamp((10 - age * 20) | 0, 0, 9); }
    else if (STYLE === 'rot') {
      const wave = Math.sin(t * 1.8 - c.x * 0.01 + c.ph * 2);
      if (Math.sin(t * 4 + c.ph * 97) > 0.985) { ch = C_STAR; ci = P_FLASH * LEVELS + 9; }
      else { ch = TEXT_RAMP[(c.ph * TEXT_RAMP.length) | 0]; ci = P_CANDY * LEVELS + clamp((7 + wave * 2) | 0, 0, 9); }
    } else if (STYLE === 'zucker') {
      const ph = ((c.c + c.r * 0.9) / 7 - t * 0.35) % 1, white = (ph + 1) % 1 < 0.58;
      ch = TEXT_RAMP[(c.ph * TEXT_RAMP.length) | 0];
      ci = (white ? P_WHITE : P_CANDY) * LEVELS + (white ? 8 : 9);
      if (Math.sin(t * 5 + c.ph * 97) > 0.99) { ch = C_STAR; ci = P_FLASH * LEVELS + 9; }
    } else {
      const wave = Math.sin(t * 1.8 - c.x * 0.01 + c.ph * 2);
      if (Math.sin(t * 4 + c.ph * 97) > 0.98) { ch = C_STAR; ci = P_ICE * LEVELS + 9; }
      else { ch = TEXT_RAMP[(c.ph * TEXT_RAMP.length) | 0]; ci = P_WHITE * LEVELS + clamp((7 + wave * 2) | 0, 0, 9); }
    }
    if (ci !== cur) { ctx.fillStyle = COLORS[ci]; cur = ci; }
    ctx.fillText(CH[ch], c.x, c.y);
  }
}

function drawTyped(t, str, size, y, tStart, step) {
  if (!str) return;
  const n = Math.floor((t - tStart) / step) + 1;
  if (n <= 0) return;
  ctx.font = `400 ${size}px ${FONT}`; ctx.textBaseline = 'top';
  const w = ctx.measureText('M').width, x0 = (W - w * str.length) / 2;
  ctx.shadowColor = 'rgba(140,170,255,0.45)'; ctx.shadowBlur = size * 0.45;
  const m = Math.min(n, str.length);
  for (let i = 0; i < m; i++) {
    ctx.fillStyle = t - (tStart + i * step) < 0.18 ? '#fffbe8' : '#c9d6f2';
    ctx.fillText(str[i], x0 + i * w, y);
  }
  ctx.shadowBlur = 0;
}

function drawHint(t) {
  if (TV) return;
  const a = clamp((t - 5) / 1.5, 0, 1) * clamp((16 - t) / 2, 0, 1);
  if (a <= 0) return;
  ctx.globalAlpha = a * 0.75;
  ctx.font = `${Math.max(12, Math.min(16, W / 34))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8390b5';
  ctx.fillText('Tippen zum Schütteln · F für Vollbild', W / 2, H - 16);
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}

// ---------- Steuerung ----------
cv.addEventListener('pointerdown', doShake);
cv.addEventListener('dblclick', toggleFull);
addEventListener('keydown', e => {
  if (e.key === 'f' || e.key === 'F') toggleFull();
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); doShake(); }
});
function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
}
// Bildschirm wach halten (Fernseher)
async function keepAwake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', keepAwake); keepAwake();

requestAnimationFrame(frame);
})();
