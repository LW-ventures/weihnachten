// Winterfenster: Blick aus einem gemütlichen Zimmer in eine verschneite Winternacht, alles aus Textzeichen.
// Draußen: echte 3D-Punktwolke (Hügel, Wald, Dorf mit Kirche, Berge, Mond, Schneefall), die Kamera schwankt
// leicht wie ein Mensch am Fenster (Parallaxe). Etwa einmal pro Minute fliegt der Weihnachtsmann mit Schlitten
// und Rentier vorbei, hinter den Fensterstreben. Drinnen: Rahmen, Vorhänge, Lichterkette, Kerzen, Eisblumen.
// Wird von index.html geladen (?motiv=fenster). F / Doppelklick = Vollbild, Tippen = Schlitten sofort rufen.
(() => {
'use strict';
const CFG = window.KUGEL || {};
const NAME = CFG.name || '', FROM = CFG.from || '', STYLE = CFG.style || 'zucker', PLURAL = !!CFG.plural, TV = !!CFG.tv;
const FEIN = !!CFG.fein, PD = FEIN ? 2.25 : 1;          // fein: Zeichen auf 2/3, 2,25-mal so viele Punkte
const SUBTITLE = FROM ? `${PLURAL ? 'wünschen' : 'wünscht'} ${FROM}` : '';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const FONT = '"Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace';
const TITLE_FONT = px => `900 ${px}px "Arial Black", "Segoe UI Black", Impact, "Helvetica Neue", system-ui, sans-serif`;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let seed = 1224;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const hsh = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

// ---------- Farben (je 10 Helligkeitsstufen) ----------
const LEVELS = 10, COLORS = [];
const hsl = (h, s, l) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(1)}%)`;
function pal(fn) { const id = COLORS.length / LEVELS; for (let i = 0; i < LEVELS; i++) COLORS.push(fn(i / (LEVELS - 1))); return id; }
const P_GREEN  = pal(b => hsl(155 - b * 15, 42 + b * 16, 11 + b * 34));
const P_TRUNK  = pal(b => hsl(25, 40, 10 + b * 24));
const P_RED    = pal(b => hsl(355, 82, 22 + b * 44));
const P_GOLD   = pal(b => hsl(43, 92, 26 + b * 50));
const P_WARM   = pal(b => hsl(40, 100, 38 + b * 47));
const P_SNOW   = pal(b => hsl(212, 38, 30 + b * 64));
const P_FAR    = pal(b => hsl(222, 28, 18 + b * 44));
const P_FLASH  = pal(b => hsl(52, 100, 70 + b * 30));
const P_WHITE  = pal(b => hsl(210, 25, 55 + b * 43));
const P_CANDY  = pal(b => hsl(354, 92, 34 + b * 28));
const P_ICE    = pal(b => hsl(200, 70, 40 + b * 50));
const P_HOUSE  = pal(b => hsl(30, 25, 12 + b * 30));
const P_ROOF   = pal(b => hsl(4, 50, 16 + b * 28));
const P_STONE  = pal(b => hsl(220, 8, 22 + b * 40));
const P_SMOKE  = pal(b => hsl(220, 8, 20 + b * 34));
const P_MOON   = pal(b => hsl(44, 88, 36 + b * 52));
const P_STAR   = pal(b => hsl(220, 45, 32 + b * 60));
const P_WOOD   = pal(b => hsl(24, 45, 8 + b * 32));
const P_CURT   = pal(b => hsl(352, 60, 10 + b * 36));
const P_CANDLE = pal(b => hsl(42, 45, 38 + b * 52));
const P_WALLP  = pal(b => hsl(28, 25, 8 + b * 18));
const P_SKIN   = pal(b => hsl(24, 70, 40 + b * 40));
const P_DEER   = pal(b => hsl(24, 45, 18 + b * 34));
const P_ANTLER = pal(b => hsl(35, 30, 35 + b * 38));
const P_GARL   = pal(b => hsl(140, 35, 10 + b * 24));
const P_BLUE   = pal(b => hsl(212, 85, 28 + b * 44));

// ---------- Außenwelt als Punktwolke ----------
const G_GROUND = 0, G_ROCK = 1, G_MSNOW = 2, G_FOL = 3, G_TRUNK = 4, G_WALL = 5, G_ROOF = 6, G_ROOFEDGE = 7, G_WIN = 8,
      G_FRAME = 9, G_DOOR = 10, G_CROSS = 11, G_CHIM = 12, G_FSNOW = 13;
const aX = [], aY = [], aZ = [], aNX = [], aNY = [], aNZ = [], aT = [], aP = [], aPH = [], aW = [];
function add(x, y, z, nx, ny, nz, type, p, w = 0) {
  const l = Math.hypot(nx, ny, nz) || 1;
  aX.push(x); aY.push(y); aZ.push(z); aNX.push(nx / l); aNY.push(ny / l); aNZ.push(nz / l); aT.push(type); aP.push(p); aPH.push(rnd()); aW.push(w);
}
// Gelände: Kamera bei z = 0 schaut nach +z; hinten steigt das Land an
const terrain = (x, z) => 0.55 * Math.sin(x * 0.13 + 0.7) * Math.sin(z * 0.11 + 0.3) + 0.35 * Math.sin(x * 0.05 - z * 0.045 + 1.3) + Math.max(0, z - 26) * 0.06 - 0.2;
function tNormal(x, z) { const e = 0.05; return [-(terrain(x + e, z) - terrain(x - e, z)) / (2 * e), 1, -(terrain(x, z + e) - terrain(x, z - e)) / (2 * e)]; }
const XS = 0.95;                                         // halbe Sichtbreite pro Tiefeneinheit (mit Reserve fürs Schwanken)

// Grundmenge mit rnd (hält die Zufallsfolge und damit die Anordnung von Bäumen/Dorf stabil),
// zusätzliche Verdichtung der Schneedecke mit Math.random, damit sich nichts verschiebt
for (let n = 0; n < 48000 * PD; n++) {
  const R = n < 30000 * PD ? rnd : Math.random;
  const z = 2.5 * Math.pow(75 / 2.5, R()), x = (R() * 2 - 1) * z * XS + (R() - 0.5) * 1.5, y = terrain(x, z);
  const [nx, ny, nz] = tNormal(x, z);
  add(x, y, z, nx, ny, nz, G_GROUND, P_SNOW, z);
}
// Bergkette weit hinten
const ridge = x => 21 + 7 * Math.sin(x * 0.045 + 1) + 4 * Math.sin(x * 0.13 + 2) + 2 * Math.sin(x * 0.31);
for (let n = 0; n < 22000 * PD; n++) {
  const R = n < 14000 * PD ? rnd : Math.random;
  const x = (R() * 2 - 1) * 120, z = 104 + 10 * Math.sin(x * 0.05), base = terrain(x, z) - 1, top = ridge(x);
  const y = base + Math.sqrt(R()) * (top - base);
  const slope = (ridge(x + 0.3) - ridge(x - 0.3)) / 0.6;
  const snow = y > top - (top - base) * (0.75 + 0.1 * Math.sin(x * 0.7)) || Math.random() < 0.35;
  add(x, y, z, -slope * 1.4, 0.45, -1, snow ? G_MSNOW : G_ROCK, snow ? P_SNOW : P_FAR, z);
}
// Tannen
function fir(x, z, h, n) {
  const y0 = terrain(x, z) - 0.1, r = h * 0.34, th0 = h * 0.1, tiers = 5;
  const rAt = u => { const f = (u * tiers) % 1; return r * (1 - u) * (0.6 + 0.4 * (1 - f)) + 0.02; };
  n = Math.round(n * PD);
  for (let k = 0; k < n;) {
    const u = rnd(); if (rnd() > (1 - u) * 0.9 + 0.1) continue; k++;
    const a = rnd() * TAU, rr = rAt(u) * (0.78 + 0.22 * Math.sqrt(rnd())), f = (u * tiers) % 1;
    const snow = (f > 0.7 && Math.random() < 0.75) || u > 0.93 || Math.random() < 0.04;
    add(x + rr * Math.cos(a), y0 + th0 + u * (h - th0), z + rr * Math.sin(a), Math.cos(a), snow ? 1.2 : 0.45, Math.sin(a), snow ? G_FSNOW : G_FOL, snow ? P_WHITE : P_GREEN, z);
  }
  for (let k = 0; k < Math.max(8, n * 0.03); k++) {
    const a = rnd() * TAU, v = rnd(), tr = r * 0.12;
    add(x + tr * Math.cos(a), y0 + v * th0 * 1.4, z + tr * Math.sin(a), Math.cos(a), 0, Math.sin(a), G_TRUNK, P_TRUNK, z);
  }
}
const inVillage = (x, z) => Math.abs(x - 1) < 9 && z > 13 && z < 26;
fir(-3.2, 4.6, 5.2, 9000); fir(3.6, 5.2, 4.6, 8000);
for (let i = 0, tries = 0; i < 90 && tries < 2000; tries++) {
  const z = 6.5 + 52 * Math.pow(rnd(), 1.3), x = (rnd() * 2 - 1) * z * XS * 0.98;
  if (inVillage(x, z) || (z < 11 && Math.abs(x) < 2.6)) continue;
  const h = 2.6 + rnd() * 2.2;
  const n = clamp(Math.round(14000 * h * h / (z * z)), 60, 8000);
  // Bäume direkt vor der Kirche kleiner und nach rechts, damit die Kirche frei bleibt (gleiche Punktzahl → Anordnung bleibt)
  if (Math.abs(x - 1.3) < 3 && z > 9 && z < 20) fir(x + 3.2, z, h * 0.55, n); else fir(x, z, h, n);
  i++;
}
// Dorf
const DV = 75 * PD;                                       // Punkte pro Flächeneinheit
function placer(cx, cz, phi, y0) {
  const c = Math.cos(phi), s = Math.sin(phi);
  const f = (lx, ly, lz, nx, ny, nz, type, p, w) => add(cx + lx * c - lz * s, y0 + ly, cz + lx * s + lz * c, nx * c - nz * s, ny, nx * s + nz * c, type, p, w ?? cz);
  f.world = (lx, ly, lz) => [cx + lx * c - lz * s, y0 + ly, cz + lx * s + lz * c];
  return f;
}
function wallPt(A, lx, ly, lz, nx, nz, h, rects, wph, wpal) {
  for (let j = 0; j < rects.length; j++) {
    const q = rects[j];
    if (h < q.x0 || h > q.x1 || ly < q.y0 || ly > q.y1) continue;
    if (q.door) { A(lx, ly, lz, nx, 0, nz, G_DOOR, P_TRUNK); return; }
    const fw = 0.06, edge = h - q.x0 < fw || q.x1 - h < fw || ly - q.y0 < fw || q.y1 - ly < fw;
    A(lx, ly, lz, nx, 0, nz, edge ? G_FRAME : G_WIN, edge ? P_TRUNK : P_WARM, wph + j * 0.137);
    return;
  }
  A(lx, ly, lz, nx, 0, nz, G_WALL, wpal);
}
const emitters = [];
function house(cx, cz, phi, o) {
  const y0 = terrain(cx, cz) - 0.15, A = placer(cx, cz, phi, y0);
  const DV = (o.dens || 75) * PD, { w, d, hw, hr } = o, oh = 0.18, L = d / 2 + oh, wph = rnd();
  const fwin = o.front || [{ x0: -w * 0.4, x1: -w * 0.16, y0: hw * 0.4, y1: hw * 0.82 }, { x0: w * 0.16, x1: w * 0.4, y0: hw * 0.4, y1: hw * 0.82 },
                           { x0: -w * 0.09, x1: w * 0.09, y0: 0, y1: hw * 0.62, door: true }];
  const swin = [{ x0: -d * 0.17, x1: d * 0.17, y0: hw * 0.4, y1: hw * 0.82 }];
  for (const sz of [1, -1]) for (let k = 0; k < w * hw * DV; k++) { const lx = (rnd() - 0.5) * w, ly = rnd() * hw; wallPt(A, lx, ly, sz * d / 2, 0, sz, lx, sz > 0 ? fwin : fwin.filter(q => !q.door), wph, o.pal); }
  for (const sx of [1, -1]) for (let k = 0; k < d * (hw + hr) * DV; k++) {
    const lz = (rnd() - 0.5) * d, ly = rnd() * (hw + hr);
    if (ly > hw + hr * (1 - Math.abs(lz) / (d / 2))) continue;
    wallPt(A, sx * w / 2, ly, lz, sx, 0, lz, swin, wph + 0.5, o.pal);
  }
  const nl = Math.hypot(1, hr / L), rw = w + 2 * oh;
  for (const sz of [1, -1]) for (let k = 0; k < rw * Math.hypot(L, hr) * DV; k++) {
    const lx = (rnd() - 0.5) * rw, tt = rnd(), edge = tt > 0.93;
    A(lx, hw + hr * (1 - tt) + 0.03, sz * tt * L, 0, 1 / nl, sz * (hr / L) / nl, edge ? G_ROOFEDGE : G_ROOF, edge ? P_ROOF : P_WHITE);
  }
  if (o.chimney !== false) {
    const chx = w * 0.25, chz = -L * 0.4, base = hw + hr * 0.6 - 0.1, top = hw + hr + 0.35, hs = 0.17;
    for (let k = 0; k < 4 * hs * (top - base) * DV * 2; k++) {
      const side = (rnd() * 4) | 0, u = (rnd() - 0.5) * 2 * hs, y = base + rnd() * (top - base);
      const [lx, lz, nx, nz] = side === 0 ? [chx - hs, chz + u, -1, 0] : side === 1 ? [chx + hs, chz + u, 1, 0] : side === 2 ? [chx + u, chz - hs, 0, -1] : [chx + u, chz + hs, 0, 1];
      A(lx, y, lz, nx, 0, nz, G_CHIM, P_ROOF);
    }
    emitters.push({ p: A.world(chx, top + 0.1, chz), acc: rnd() * 2 });
  }
  return A;
}
{
  const B = Math.PI;                                       // Front zeigt zur Kamera
  house(-6.2, 19, B + 0.25, { w: 3.0, d: 2.4, hw: 1.8, hr: 1.3, pal: P_HOUSE });
  house(-3.0, 16.5, B - 0.15, { w: 2.6, d: 2.2, hw: 2.0, hr: 1.2, pal: P_HOUSE });
  house(4.0, 17, B + 0.2, { w: 3.2, d: 2.3, hw: 1.7, hr: 1.3, pal: P_HOUSE });
  house(7.2, 20.5, B - 0.3, { w: 2.7, d: 2.3, hw: 1.9, hr: 1.4, pal: P_HOUSE });
  house(-1.2, 22.5, B + 0.1, { w: 2.8, d: 2.2, hw: 1.7, hr: 1.2, pal: P_HOUSE });
  // Kirche mit Turm
  const cx = 1.3, cz = 20, w = 3.4, d = 2.8, hw = 2.2, hr = 1.5;
  const tall = [{ x0: -w * 0.42, x1: -w * 0.3, y0: hw * 0.3, y1: hw * 0.86 }, { x0: w * 0.3, x1: w * 0.42, y0: hw * 0.3, y1: hw * 0.86 }];
  const A = house(cx, cz, B, { w, d, hw, hr, pal: P_STONE, chimney: false, front: tall });
  const tx = 0.6, tz0 = d / 2 - 0.1, tz1 = d / 2 + 1.1, th = 4.4, tc = (tz0 + tz1) / 2;
  const tw = [{ x0: -0.26, x1: 0.26, y0: 0, y1: 1.1, door: true }, { x0: -0.2, x1: 0.2, y0: 3.2, y1: 3.9 }];
  for (let k = 0; k < 2 * tx * th * DV; k++) { const lx = (rnd() - 0.5) * 2 * tx, ly = rnd() * th; wallPt(A, lx, ly, tz1, 0, 1, lx, tw, 0.7, P_STONE); }
  for (const sx of [1, -1]) for (let k = 0; k < (tz1 - tz0) * th * DV; k++) {
    const lz = tz0 + rnd() * (tz1 - tz0), ly = rnd() * th; wallPt(A, sx * tx, ly, lz, sx, 0, lz - tc, [{ x0: -0.2, x1: 0.2, y0: 3.2, y1: 3.9 }], 0.9, P_STONE);
  }
  const sh = 2.4, hs = tx + 0.08;                          // Spitzdach
  for (let f = 0; f < 4; f++) {
    const C = [[-hs, tc - hs], [hs, tc - hs], [hs, tc + hs], [-hs, tc + hs]], a = C[f], b = C[(f + 1) % 4];
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2 - tc, ml = Math.hypot(mx, mz);
    for (let k = 0; k < hs * Math.hypot(sh, hs) * DV * 1.2; k++) {
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const x = a[0] + u * (b[0] - a[0]) - v * a[0], z = a[1] + u * (b[1] - a[1]) + v * (tc - a[1]);
      const snow = rnd() < 0.35;
      A(x, th + v * sh, z, mx / ml * sh, hs, mz / ml * sh, snow ? G_ROOF : G_ROOFEDGE, snow ? P_WHITE : P_ROOF);
    }
  }
  for (let k = 0; k < 30 * PD; k++) A(0, th + sh + rnd() * 0.6, tc, 0, 0, 1, G_CROSS, P_GOLD);
  for (let k = 0; k < 16 * PD; k++) A((rnd() - 0.5) * 0.36, th + sh + 0.42, tc, 0, 0, 1, G_CROSS, P_GOLD);
}
const N = aX.length;
const X = Float32Array.from(aX), Y = Float32Array.from(aY), Z = Float32Array.from(aZ);
const NX = Float32Array.from(aNX), NY = Float32Array.from(aNY), NZ = Float32Array.from(aNZ);
const TYPE = Uint8Array.from(aT), PAL = Uint8Array.from(aP), PH = Float32Array.from(aPH), WV = Float32Array.from(aW);

// Licht: Mondlicht von links oben hinten
const LL = Math.hypot(-0.45, 0.7, 0.55), LX = -0.45 / LL, LY = 0.7 / LL, LZ = 0.55 / LL;

// ---------- Schnee draußen ----------
const NS = Math.round(650 * Math.sqrt(PD));
const SX = new Float32Array(NS), SY = new Float32Array(NS), SZ = new Float32Array(NS), SV = new Float32Array(NS), SPH = new Float32Array(NS);

// ---------- Zeichen ----------
const code = s => [...s].map(c => c.charCodeAt(0));
const CH = []; for (let i = 0; i < 128; i++) CH.push(String.fromCharCode(i));
const cc = s => s.charCodeAt(0);
const C_STAR = 42, C_PLUS = 43, C_AT = 64, C_HASH = 35, C_DOT = 46, C_COLON = 58, C_COMMA = 44, C_o = 111, C_O = 79, C_EQ = 61, C_BAR = 124;
const R_FOL = code('.,:;=+*#%@'), R_WALL = code('.:=+#%'), R_CURT = code('.:;=+#%'), TEXT_RAMP = code('#@%&$8B');

// ---------- Layout ----------
let W, H, dpr, fs, cw, chH, cols, rows, gridFont, bg, ready = false;
let zbuf, cellChar, cellCol, GM, frameCv = null, flames = [], bulbs = [], stars = [];
let F, cxW, hy, camY0 = 1.7, win = {}, moon = {}, nameCells = [], tcw, tch, titleFont, titleY, titleH, subY, subSize;
const T_NAME = 2.5, NAME_DUR = 1.1, T_SUB = T_NAME + (NAME ? NAME_DUR + 0.3 : 0), SUB_DT = 0.05;

function layout() {
  if (innerWidth < 20 || innerHeight < 20) { ready = false; return; }
  ready = true;
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  fs = clamp(Math.min(W, H * 1.6) / 150, 5, 10.5);
  if (FEIN) fs = Math.max(4, fs * 2 / 3);
  gridFont = `${fs}px ${FONT}`; ctx.font = gridFont; cw = ctx.measureText('M').width; chH = fs;
  cols = Math.ceil(W / cw); rows = Math.ceil(H / chH);
  const NC = cols * rows;
  zbuf = new Float32Array(NC); cellChar = new Uint8Array(NC); cellCol = new Uint16Array(NC);

  // Name / Absender unter der Fensterbank
  ctx.font = TITLE_FONT(100);
  const full = NAME ? NAME + '!' : '';
  const nSize = NAME ? Math.min(W * 0.8 / (ctx.measureText(full).width / 100), H * 0.075) : 0;
  titleH = NAME ? nSize * 1.05 : 0;
  subSize = SUBTITLE ? Math.max(12, Math.min(22, W / (Math.max(10, SUBTITLE.length) * 0.6) * 0.8)) : 0;
  const block = titleH + (SUBTITLE ? subSize * 2 : 0);
  const margin = H * 0.035, gap = block ? H * 0.025 : 0, hint = TV ? 0 : 22;
  const availH = H - 2 * margin - block - gap - hint;
  const ar = W / H > 1.15 ? 1.5 : W / H > 0.8 ? 1.1 : 0.72;
  const wh = Math.min(availH * 0.84, W * 0.74 / ar), ww = wh * ar;
  const rodSpace = wh * 0.06, sillH = wh * 0.06;
  const top = margin + (availH - (rodSpace + wh + sillH)) / 2 + rodSpace;

  // Fenster in Zellen
  const c0 = Math.round((W - ww) / 2 / cw), c1 = Math.round((W + ww) / 2 / cw), r0 = Math.round(top / chH), r1 = Math.round((top + wh) / chH);
  const ftC = Math.max(2, Math.round(ww * 0.03 / cw)), ftR = Math.max(1, Math.round(ftC * cw / chH));
  const mtC = Math.max(1, Math.round(ftC * 0.6)), mtR = Math.max(1, Math.round(ftR * 0.6));
  const ic0 = c0 + ftC, ic1 = c1 - ftC, ir0 = r0 + ftR, ir1 = r1 - ftR;
  const ncol = ar > 1.3 ? 3 : 2;
  const mull = []; for (let k = 1; k < ncol; k++) mull.push(Math.round(ic0 + (ic1 - ic0) * k / ncol - mtC / 2));
  const tr0 = Math.round(ir0 + (ir1 - ir0) * 0.3);
  const sillR = Math.max(2, Math.round(sillH / chH)), extC = ftC;
  win = { c0, c1, r0, r1, ftC, ftR, mtC, mtR, ic0, ic1, ir0, ir1, ncol, mull, tr0, sillR, extC };

  // Projektion der Außenwelt
  const innerH = (ir1 - ir0) * chH;
  F = innerH * 0.95; cxW = (ic0 + ic1) / 2 * cw; hy = ir0 * chH + innerH * 0.56;
  // Mond mittig in der linken oberen Scheibe
  const paneW = (ic1 - ic0) / ncol * cw;
  moon = { x: ic0 * cw + paneW * 0.5, y: (ir0 + (tr0 - ir0) * 0.5) * chH, r: Math.min((tr0 - ir0) * chH * 0.4, paneW * 0.24) };

  titleY = (r1 + sillR + 1) * chH + gap; subY = titleY + titleH + subSize * 0.5;
  buildFrame();
  buildName(nSize, full);

  bg = ctx.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.35, Math.max(W, H) * 0.8);
  bg.addColorStop(0, '#0d1630'); bg.addColorStop(0.55, '#070b1a'); bg.addColorStop(1, '#03040a');

  // Sterne: zufällige Glaszellen im oberen Bereich
  stars = [];
  for (let i = 0, n = Math.round((ic1 - ic0) * (ir1 - ir0) / 55); i < n; i++) {
    const c = ic0 + ((rnd() * (ic1 - ic0)) | 0), r = ir0 + ((rnd() * ((hy / chH) - ir0)) | 0), k = r * cols + c;
    if (GM[k]) stars.push({ k, ph: rnd() * TAU, big: rnd() < 0.15 });
  }
  for (let i = 0; i < NS; i++) spawnSnow(i, true);
}

// ---------- Zimmer: statische Zeichenebene vor dem Fenster ----------
function buildFrame() {
  const NC = cols * rows, fch = new Uint8Array(NC), fcol = new Uint16Array(NC);
  GM = new Uint8Array(NC);
  const { c0, c1, r0, r1, ftC, ftR, mtC, mtR, ic0, ic1, ir0, ir1, ncol, mull, tr0, sillR, extC } = win;
  const inb = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;
  const set = (c, r, ch, p, lv) => { if (!inb(c, r)) return; const k = r * cols + c; fch[k] = typeof ch === 'number' ? ch : cc(ch); fcol[k] = p * LEVELS + clamp(Math.round(lv), 0, 9); GM[k] = 0; };
  const sillBot = r1 + sillR;
  // Kerzenlicht (für Tapete und Holz)
  const candleC = Math.round(c0 + (c1 - c0) * 0.8), candleR = r1 - 2;
  const glow = (c, r) => clamp(1 - Math.hypot((c - candleC) * cw, (r - candleR) * chH) / (Math.max(W, H) * 0.55), 0, 1);
  const textTop = Math.floor(titleY / chH) - 1;

  // Tapete: dezentes Rautenmuster, vom Kerzenlicht etwas aufgehellt
  for (let r = 0; r < rows; r++) {
    if ((NAME || SUBTITLE) && r >= textTop) break;
    for (let c = 0; c < cols; c++) {
      const a = (c + (Math.floor(r / 2) % 2) * 3) % 6, g = glow(c, r);
      if (r % 2 === 0 && a === 0) set(c, r, '+', P_WALLP, 1 + g * 4);
      else if (r % 2 === 1 && (a === 1 || a === 5)) set(c, r, '.', P_WALLP, 0.5 + g * 3);
      else { const k = r * cols + c; fch[k] = 0; }
    }
  }
  // Fenster: alles im Rahmen erst als Glas markieren
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { if (!inb(c, r)) continue; const k = r * cols + c; fch[k] = 0; GM[k] = 1; }
  // Holzrahmen + Sprossen
  const wood = (c, r, vert, edgeA, edgeB) => {
    const g = glow(c, r), h = hsh(c, r);
    if (edgeA) return set(c, r, vert ? '|' : '=', P_WOOD, 5 + g * 3);
    if (edgeB) return set(c, r, vert ? '|' : '-', P_WOOD, 2 + g * 2);
    set(c, r, h < 0.18 ? '%' : h < 0.32 ? ':' : '#', P_WOOD, 3 + g * 3 + h);
  };
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
    const left = c < ic0, right = c >= ic1, topb = r < ir0, bot = r >= ir1;
    if (topb || bot) { wood(c, r, false, topb ? r === r0 : r === ir1, topb ? r === ir0 - 1 : r === r1 - 1); continue; }
    if (left || right) { wood(c, r, true, left ? c === c0 : c === ic1, left ? c === ic0 - 1 : c === c1 - 1); continue; }
    if (r >= tr0 && r < tr0 + mtR) { wood(c, r, false, r === tr0, r === tr0 + mtR - 1 && mtR > 1); continue; }
    for (const m of mull) if (c >= m && c < m + mtC) wood(c, r, true, c === m, c === m + mtC - 1 && mtC > 1);
  }
  // Scheiben bestimmen
  const xs = [ic0, ...mull.map(m => m + mtC)], xe = [...mull, ic1];
  const panes = [];
  for (let j = 0; j < ncol; j++) { panes.push({ c0: xs[j], c1: xe[j], r0: ir0, r1: tr0, row: 0, id: j }); panes.push({ c0: xs[j], c1: xe[j], r0: tr0 + mtR, r1: ir1, row: 1, id: j + 10 }); }
  for (const p of panes) {
    // Schneewehe außen am unteren Scheibenrand
    if (p.row === 1) for (let c = p.c0; c < p.c1; c++) {
      const corner = Math.max(0, 1 - Math.min(c - p.c0, p.c1 - 1 - c) / 6);
      const hgt = Math.round(1 + 1.6 * (0.5 + 0.5 * Math.sin(c * 0.27 + p.id * 1.7)) + 2.2 * corner * corner + hsh(c, 3));
      for (let k = 0; k < hgt; k++) { const r = p.r1 - 1 - k; set(c, r, k === hgt - 1 ? (hsh(c, r) < 0.5 ? '.' : ':') : hsh(c, r) < 0.12 ? '*' : ':', P_SNOW, k === hgt - 1 ? 6 : 7.5 - k * 0.3); }
    }
    // Lichtreflex auf dem Glas
    for (let s = 0; s < 0; s++) {
      const len = Math.max(3, Math.round((p.c1 - p.c0) * (0.12 + s * 0.06)));
      const sc = p.c0 + 2 + s * 3, sr = p.r0 + 1 + Math.round((p.r1 - p.r0) * (0.15 + s * 0.08));
      for (let k = 0; k < len; k++) { const c = sc + k, r = sr - Math.round(k * cw / chH * 0.9); if (c < p.c1 && r >= p.r0 && GM[r * cols + c]) set(c, r, '/', P_ICE, 1.5); }
    }
    // Eisblumen aus den Ecken
    const grow = (c, r, ang, len, depth) => {
      let x = c + 0.5, y = r + 0.5;
      for (let i = 0; i < len; i++) {
        x += Math.cos(ang) * 0.9 / (cw / chH); y -= Math.sin(ang) * 0.9;
        ang += (rnd() - 0.5) * 0.35;
        const cx = Math.floor(x), cy = Math.floor(y);
        if (cx < p.c0 || cx >= p.c1 || cy < p.r0 || cy >= p.r1) return;
        const k = cy * cols + cx; if (!GM[k] && !fch[k]) return;
        const a = ((ang % Math.PI) + Math.PI) % Math.PI;
        const ch = a < 0.4 || a > 2.75 ? '-' : a < 1.18 ? '/' : a < 1.96 ? '|' : '\\';
        set(cx, cy, i === len - 1 ? '*' : ch, P_ICE, 2.6 - depth * 0.6 - i / len);
        if (depth < 2 && rnd() < 0.18 && len - i > 3) grow(cx, cy, ang + (rnd() < 0.5 ? 0.75 : -0.75), Math.round((len - i) * 0.6), depth + 1);
      }
    };
    const fl = Math.max(4, Math.round(Math.min(p.r1 - p.r0, (p.c1 - p.c0) * cw / chH) * 0.17));
    const corners = p.row === 1 ? [[p.c0, p.r1 - 1, 0.9], [p.c1 - 1, p.r1 - 1, Math.PI - 0.9]] : [[p.c0, p.r0, -0.8], [p.c1 - 1, p.r0, Math.PI + 0.8]];
    for (const [c, r, a] of corners) for (let b = 0; b < 2; b++) grow(c, r, a + (b - 0.5) * 0.5, Math.round(fl * (0.7 + rnd() * 0.5)), 0);
  }
  // Fensterbank
  for (let r = r1; r < sillBot; r++) for (let c = c0 - extC; c < c1 + extC; c++) {
    const g = glow(c, r), h = hsh(c, r);
    if (r === r1) set(c, r, '=', P_WOOD, 6 + g * 3);
    else if (r === sillBot - 1) set(c, r, '-', P_WOOD, 2 + g * 2);
    else set(c, r, h < 0.2 ? '%' : '#', P_WOOD, 3.5 + g * 3 + h);
  }
  for (let c = c0 - extC + 1; c < c1 + extC - 1; c++) set(c, sillBot, '.', P_WOOD, 1);
  // Kerzen (Flammen sind dynamisch)
  flames = [];
  const candle = (cc0, hgt) => {
    for (let k = 0; k < hgt; k++) {
      const r = r1 - 1 - k;
      set(cc0 - 1, r, '|', P_CANDLE, 4); set(cc0, r, k === hgt - 1 ? '_' : hsh(cc0, r) < 0.15 ? ':' : '#', P_CANDLE, 8); set(cc0 + 1, r, '|', P_CANDLE, 3);
    }
    for (let c = cc0 - 2; c <= cc0 + 2; c++) set(c, r1 - 1, '=', P_GOLD, 7);
    flames.push({ c: cc0, r: r1 - 1 - hgt });
  };
  const ch1 = Math.max(4, Math.round((r1 - r0) * 0.14));
  candle(candleC, ch1); candle(candleC + 5, Math.max(3, Math.round(ch1 * 0.65)));
  // Christbaumkugel links auf der Fensterbank
  const bc = Math.round(c0 + (c1 - c0) * 0.18), brR = Math.max(1.6, (r1 - r0) * 0.035), bcy = r1 - brR - 0.4;
  for (let r = Math.floor(bcy - brR); r <= Math.ceil(bcy + brR); r++) for (let c = Math.floor(bc - brR * chH / cw); c <= Math.ceil(bc + brR * chH / cw); c++) {
    const dx = (c + 0.5 - bc) * cw / chH / brR, dy = (r + 0.5 - bcy) / brR, d = Math.hypot(dx, dy);
    if (d > 1) continue;
    const lit = clamp(0.6 - dx * 0.4 - dy * 0.4, 0, 1);
    if (lit > 0.85 && d < 0.6) set(c, r, '@', P_WHITE, 9); else set(c, r, d > 0.8 ? 'o' : lit > 0.5 ? '@' : 'O', P_CANDY, 4 + lit * 5);
  }
  set(bc, Math.floor(bcy - brR) - 1, '#', P_GOLD, 7);
  // Vorhänge
  const rodR = Math.max(0, r0 - Math.max(2, Math.round(win.ftR * 2.5)));
  const lx0 = Math.max(0, c0 - Math.round(ftC * 5)), rx1 = Math.min(cols - 1, c1 + Math.round(ftC * 5));
  const wTop = (c0 - lx0) + Math.round(ftC * 2.2);
  const tieR = r0 + Math.round((r1 - r0) * 0.62);
  const curtain = (left) => {
    for (let r = rodR + 1; r < sillBot + 1; r++) {
      const pinch = Math.exp(-(((r - tieR) / ((r1 - r0) * 0.12)) ** 2));
      const flare = r > tieR ? (r - tieR) / (sillBot - tieR) * 0.15 : 0;
      const w = Math.round(wTop * (1 - 0.48 * pinch + flare));
      for (let i = 0; i < w; i++) {
        const c = left ? lx0 + i : rx1 - i;
        const fold = 0.5 + 0.38 * Math.sin(i * (1.05 + 0.9 * pinch) + 0.4) + 0.12 * hsh(c, r);
        if (i === w - 1) set(c, r, left ? ')' : '(', P_CURT, 5 + fold * 3);
        else set(c, r, R_CURT[clamp((fold * R_CURT.length) | 0, 0, R_CURT.length - 1)], P_CURT, 1 + fold * 6);
      }
      if (Math.abs(r - tieR) < 1) for (let i = 0; i < w; i++) set(left ? lx0 + i : rx1 - i, r, '=', P_GOLD, 6 + (i % 3 === 0 ? 2 : 0));
    }
  };
  curtain(true); curtain(false);
  // Gardinenstange
  for (let c = lx0 - 1; c <= rx1 + 1; c++) set(c, rodR, '=', P_GOLD, c % 7 === 0 ? 8 : 6);
  set(lx0 - 2, rodR, 'O', P_GOLD, 8); set(rx1 + 2, rodR, 'O', P_GOLD, 8);
  // Lichterkette in Bögen vor dem Fenster
  bulbs = [];
  const ga = lx0 + wTop - 1, gb = rx1 - wTop + 1, sag = Math.max(2, Math.round((r1 - r0) * 0.07)), arcs = ncol + 1;
  const pals = [P_WARM, P_RED, P_WARM, P_BLUE, P_GOLD];
  let prev = null;
  for (let c = ga; c <= gb; c++) {
    const u = ((c - ga) / (gb - ga)) * arcs, f = u % 1;
    const y = rodR + 1 + sag * Math.sin(Math.PI * f), r = Math.round(y);
    const dy = prev === null ? 0 : y - prev; prev = y;
    set(c, r, Math.abs(dy) < 0.35 ? '_' : dy > 0 ? '\\' : '/', P_GARL, 4);
    if ((c - ga) % 4 === 2) bulbs.push({ c, r: r + 1, p: pals[bulbs.length % pals.length], ph: rnd() * TAU });
  }
  for (const b of bulbs) set(b.c, b.r, 'o', b.p, 3);

  // statische Ebene einmal vorzeichnen
  frameCv = document.createElement('canvas'); frameCv.width = cv.width; frameCv.height = cv.height;
  const fx = frameCv.getContext('2d'); fx.scale(dpr, dpr); fx.font = gridFont; fx.textBaseline = 'top';
  let cur = -1;
  for (let k = 0; k < NC; k++) {
    if (!fch[k]) continue;
    if (fcol[k] !== cur) { cur = fcol[k]; fx.fillStyle = COLORS[cur]; }
    fx.fillText(CH[fch[k]], (k % cols) * cw, ((k / cols) | 0) * chH);
  }
}

function buildName(nSize, full) {
  nameCells = [];
  const tfs = Math.max(5, fs * 0.9); tcw = cw * 0.9; tch = tfs * 0.85; titleFont = `${tfs}px ${FONT}`;
  if (!NAME) return;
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

function spawnSnow(i, anywhere) {
  const z = 1.3 + 22 * Math.pow(rnd(), 1.6);
  SZ[i] = z; SX[i] = camX + (rnd() * 2 - 1) * z * XS;
  const yTop = camY0 + (hy - win.ir0 * chH) * z / F + 0.3, yBot = camY0 - (win.ir1 * chH - hy) * z / F;
  SY[i] = anywhere ? yBot + rnd() * (yTop - yBot) : yTop + rnd() * 0.6;
  SV[i] = 0.55 + rnd() * 0.5; SPH[i] = rnd() * TAU;
}

// ---------- Weihnachtsmann: Silhouette zeichnen und in Zeichenzellen abtasten ----------
const SC = document.createElement('canvas'), SX2 = SC.getContext('2d', { willReadFrequently: true });
// Farbschlüssel der Teile → Palette + Zeichen
const KEYS = [
  { rgb: [220, 30, 40], p: P_RED, ch: '#', lv: 7 },        // Anzug, Schlitten
  { rgb: [245, 245, 245], p: P_WHITE, ch: '@', lv: 9 },    // Bart, Fell, Bommel
  { rgb: [240, 190, 150], p: P_SKIN, ch: 'o', lv: 7 },     // Gesicht
  { rgb: [130, 78, 40], p: P_DEER, ch: '%', lv: 7 },       // Rentier
  { rgb: [90, 60, 30], p: P_TRUNK, ch: '%', lv: 5 },       // Sack
  { rgb: [240, 200, 90], p: P_GOLD, ch: '=', lv: 8 },      // Kufen, Zügel, Geschirr
  { rgb: [255, 40, 200], p: P_RED, ch: '@', lv: 9, nose: true },
  { rgb: [200, 175, 130], p: P_ANTLER, ch: '+', lv: 7 },   // Geweih
  { rgb: [40, 30, 30], p: P_STONE, ch: '#', lv: 2 },       // Stiefel, Gürtel
];
const rgb = k => `rgb(${KEYS[k].rgb.join(',')})`;
function drawSanta(g, ph) {
  // klassische Flugpose: Vorderbeine nach vorn gestreckt, Hinterbeine nach hinten, nur leichtes Schwingen
  const leg = (x, y, dx, dy, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); };
  // Rennbewegung in 3 Stufen: gestreckt → halb → angezogen → halb → gestreckt …
  const st = Math.round((0.5 + 0.5 * Math.sin(ph)) * 2) / 2, sw = 0;
  const legF = (x, y, w) => leg(x, y, 9 - st * 7, 4 + st * 4, w), legB = (x, y, w) => leg(x, y, -9 + st * 7, 5 + st * 4, w);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // Zügel
  g.strokeStyle = rgb(5); g.lineWidth = 1.1; g.beginPath(); g.moveTo(31, 16); g.quadraticCurveTo(58, 21, 84, 12); g.stroke();
  // Rentier
  g.strokeStyle = rgb(3); g.fillStyle = rgb(3);
  legF(80, 20, 2.2); legF(82, 19, 2.2);                                                            // vorne
  legB(64, 20, 2.2); legB(66, 20, 2.2);                                                            // hinten
  g.beginPath(); g.ellipse(73, 17, 12, 5, -0.12, 0, TAU); g.fill();                                // Körper
  g.beginPath(); g.moveTo(80, 15); g.lineTo(86, 8); g.lineTo(89, 10); g.lineTo(84, 18); g.closePath(); g.fill();   // Hals
  g.beginPath(); g.ellipse(89, 8.5, 5, 3, 0.2, 0, TAU); g.fill();                                  // Kopf
  g.beginPath(); g.moveTo(62, 14); g.lineTo(58, 12); g.lineTo(61, 16.5); g.fill();                 // Schwanz
  g.strokeStyle = rgb(7); g.lineWidth = 1.4;                                                       // Geweih
  g.beginPath(); g.moveTo(87, 6); g.lineTo(84, 0); g.lineTo(81, -1); g.moveTo(85.4, 2.5); g.lineTo(87, -1); g.stroke();
  g.fillStyle = rgb(6); g.beginPath(); g.arc(94.2, 9.4, 1.9, 0, TAU); g.fill();                    // rote Nase
  // Sack, Weihnachtsmann, Schlitten
  g.fillStyle = rgb(4); g.beginPath(); g.ellipse(8, 14, 7, 8, -0.2, 0, TAU); g.fill();
  g.fillStyle = rgb(0); g.beginPath(); g.ellipse(20, 17, 7, 7.5, 0, 0, TAU); g.fill();
  g.strokeStyle = rgb(0); g.lineWidth = 3.2; g.beginPath(); g.moveTo(23, 15); g.lineTo(31, 16); g.stroke();
  g.fillStyle = rgb(1); g.beginPath(); g.ellipse(24, 14, 4, 4.5, 0, 0, TAU); g.fill();
  g.fillStyle = rgb(2); g.beginPath(); g.arc(24, 9, 3.2, 0, TAU); g.fill();
  g.fillStyle = rgb(0); g.beginPath(); g.moveTo(20.5, 7.5); g.lineTo(27.5, 7.5); g.lineTo(18, 0.5); g.closePath(); g.fill();
  g.fillStyle = rgb(1); g.fillRect(20.5, 6.6, 7.2, 2.2); g.beginPath(); g.arc(18, 0.8, 1.8, 0, TAU); g.fill();
  g.fillStyle = rgb(0); g.beginPath(); g.moveTo(3, 30); g.lineTo(34, 30); g.quadraticCurveTo(41, 30, 39, 19); g.lineTo(31, 19);
  g.lineTo(29, 23); g.lineTo(11, 23); g.quadraticCurveTo(5, 23, 3, 13); g.lineTo(0, 13); g.quadraticCurveTo(0, 30, 3, 30); g.fill();
  g.strokeStyle = rgb(5); g.lineWidth = 1.6; g.beginPath(); g.moveTo(1, 34); g.lineTo(37, 34); g.quadraticCurveTo(44, 34, 43, 27); g.stroke();
  g.beginPath(); g.moveTo(10, 30); g.lineTo(10, 34); g.moveTo(29, 30); g.lineTo(29, 34); g.stroke();
  g.lineWidth = 1; g.beginPath(); g.moveTo(3, 26); g.lineTo(36, 26); g.stroke();                    // Zierleiste
}

// ---------- Animation ----------
let t0 = 0, last = 0, lastDraw = 0, camX = 0, smoke = [], trail = [], santa = null, nextSanta = 12, dirNext = 1;
const tOffset = reduceMotion ? 5 : 0;

function startSanta(t, dir) { santa = { t0: t, dir: dir ?? dirNext }; dirNext = -santa.dir; }
const SANTA_SLOTS = [{ at: 12, dir: 1 }, { at: 42, dir: -1 }];   // je Minute: von links, dann von rechts
let lastSlot = -1;

function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) { layout(); if (!ready) return; }
  if (!t0) { t0 = now; last = now; }
  if (!window.__VIDEO && now - lastDraw < 30) return;   // im Videomodus jedes Bild rechnen
  lastDraw = now;
  const dt = Math.min(0.06, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000 + tOffset;
  camX = reduceMotion ? 0 : 0.55 * Math.sin(t * TAU / 60) + 0.15 * Math.sin(t * TAU / 20);   // 60-s-Periode → Video loopt nahtlos
  const camY = camY0 + (reduceMotion ? 0 : 0.12 * Math.sin(t * TAU / 60 + 1));
  zbuf.fill(0); cellChar.fill(0);

  const proj = (x, y, z) => {
    if (z < 0.4) return -1;
    const iz = 1 / z, sx = cxW + (x - camX) * F * iz, sy = hy - (y - camY) * F * iz;
    const c = (sx / cw) | 0, r = (sy / chH) | 0;
    if (sx < 0 || c >= cols || sy < 0 || r >= rows) return -1;
    const k = r * cols + c;
    return GM[k] ? k : -1;
  };

  // 1) Punktwolke
  for (let i = 0; i < N; i++) {
    const z = Z[i], iz = 1 / z;
    const sx = cxW + (X[i] - camX) * F * iz, sy = hy - (Y[i] - camY) * F * iz;
    if (sx < 0 || sy < 0) continue;
    const c = (sx / cw) | 0, r = (sy / chH) | 0;
    if (c >= cols || r >= rows) continue;
    const k = r * cols + c;
    if (!GM[k] || iz <= zbuf[k]) continue;
    zbuf[k] = iz;
    const ty = TYPE[i], ph = PH[i];
    const dif = Math.max(0, NX[i] * LX + NY[i] * LY + NZ[i] * LZ);
    const fade = clamp(1.18 - z / 75, 0.3, 1);
    let ch, lv, pl = PAL[i];
    switch (ty) {
      case G_GROUND: {
        const tw = ph > 0.975 ? 0.5 + 0.5 * Math.sin(t * 2.5 + ph * 60) : 0;
        // strahlend weiße Schneedecke, dicht wie im Vorbild; Schattenmulden bläulich
        lv = 3.6 + dif * 4.2 + ph * 1.6 - z / 40 + tw * 3;
        ch = tw > 0.7 ? C_STAR : ph > 0.86 ? C_HASH : ph > 0.62 ? C_STAR : ph > 0.3 ? C_COLON : C_DOT;
        if (z > 40) pl = P_FAR;
        break;
      }
      case G_ROCK: lv = 1.8 + dif * 3 + ph * 1.5; ch = ph > 0.6 ? cc('%') : ph > 0.3 ? C_COLON : C_DOT; break;
      case G_MSNOW: lv = 3.5 + dif * 5 + ph * 1.5; ch = lv > 7 ? C_HASH : lv > 5 ? cc('%') : C_STAR; pl = dif > 0.35 ? P_SNOW : P_FAR; break;
      case G_FSNOW: lv = (5 + dif * 4 + ph * 1.2) * Math.max(fade, 0.6); ch = lv > 8 ? C_AT : lv > 6.5 ? C_HASH : C_STAR; break;
      case G_FOL: {
        const b = clamp((0.5 + 0.5 * dif) * (0.8 + 0.35 * ph) * Math.max(fade, 0.7), 0, 0.999); lv = 2 + b * 7; ch = R_FOL[clamp((3 + b * 7) | 0, 0, 9)]; break;
      }
      case G_TRUNK: lv = 2 * fade + 1; ch = C_BAR; break;
      case G_WALL: case G_CHIM: { const b = clamp((0.25 + 0.75 * dif) * (0.8 + 0.3 * ph) * fade, 0, 0.999); lv = b * 9; ch = R_WALL[(b * R_WALL.length) | 0]; break; }
      case G_ROOF: lv = (5 + dif * 4 + ph) * Math.max(fade, 0.65); ch = lv > 7.5 ? C_AT : lv > 5.5 ? C_HASH : C_STAR; break;
      case G_ROOFEDGE: lv = (2 + dif * 4) * fade; ch = C_HASH; break;
      case G_WIN: {
        const w = WV[i], on = Math.sin(t * (0.02 + (w % 1) * 0.03) + w * 40) > -0.75;
        if (on) { lv = 7 + 1.5 * Math.sin(t * 0.8 + w * 23) + ph; ch = lv > 8.3 ? C_AT : C_HASH; } else { lv = 1; ch = C_EQ; }
        break;
      }
      case G_FRAME: case G_DOOR: lv = 1.5; ch = C_HASH; break;
      case G_CROSS: lv = 8; ch = C_PLUS; break;
      default: lv = 4; ch = C_DOT;
    }
    cellChar[k] = ch; cellCol[k] = pl * LEVELS + clamp(lv | 0, 0, 9);
  }

  const plot = (x, y, z, ch, ci) => { const k = proj(x, y, z); if (k < 0) return; const iz = 1 / z; if (iz <= zbuf[k]) return; zbuf[k] = iz; cellChar[k] = ch; cellCol[k] = ci; };

  // 2) Rauch aus den Schornsteinen
  for (const e of emitters) { e.acc += dt; if (e.acc > 1.1) { e.acc = 0; smoke.push({ x: e.p[0], y: e.p[1], z: e.p[2], age: 0, ph: Math.random() * TAU }); } }
  for (let i = smoke.length - 1; i >= 0; i--) {
    const q = smoke[i]; q.age += dt; q.y += 0.32 * dt; q.x += (0.12 + 0.08 * Math.sin(q.age + q.ph)) * dt;
    if (q.age > 9) { smoke[i] = smoke[smoke.length - 1]; smoke.pop(); continue; }
    plot(q.x, q.y, q.z, q.age < 2.5 ? C_o : q.age < 5.5 ? C_DOT : C_COMMA, P_SMOKE * LEVELS + clamp((5 - q.age * 0.5) | 0, 0, 9));
  }

  // 3) Weihnachtsmann (etwa einmal pro Minute)
  { const ct = t % 60, cyc = Math.floor(t / 60);
    SANTA_SLOTS.forEach((s, i) => { const key = cyc * 2 + i; if (ct >= s.at && ct < s.at + 1 && lastSlot !== key) { lastSlot = key; startSanta(t - (ct - s.at), s.dir); } }); }
  if (santa) drawSantaFrame(t, camY);
  for (let i = trail.length - 1; i >= 0; i--) {
    const q = trail[i]; q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 6 * dt;
    if (q.life > q.max) { trail[i] = trail[trail.length - 1]; trail.pop(); continue; }
    const c = (q.x / cw) | 0, r = (q.y / chH) | 0; if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    const k = r * cols + c; if (!GM[k] || zbuf[k] > 1 / 39) continue;
    const f = 1 - q.life / q.max;
    cellChar[k] = f > 0.6 ? C_STAR : f > 0.3 ? C_PLUS : C_DOT; cellCol[k] = (Math.sin(t * 9 + i) > 0.6 ? P_FLASH : P_GOLD) * LEVELS + clamp((f * 10) | 0, 0, 9);
  }

  // 4) Schneefall draußen (räumlich, nah = größer und heller)
  const wind = 0.28 + 0.22 * Math.sin(t * 0.13);
  for (let i = 0; i < NS; i++) {
    const z = SZ[i];
    SY[i] -= SV[i] * dt; SX[i] += (wind + 0.18 * Math.sin(t * 0.7 + SPH[i])) * dt;
    const yBot = camY - (win.ir1 * chH - hy) * z / F;
    if (SY[i] < Math.max(yBot, terrain(SX[i], z))) { spawnSnow(i, false); continue; }
    if (Math.abs(SX[i] - camX) > z * XS * 1.05) SX[i] = camX - Math.sign(SX[i] - camX) * z * XS;
    const ch = z < 3 ? C_STAR : z < 8 ? (SPH[i] > 3 ? C_STAR : C_PLUS) : C_DOT;
    plot(SX[i], SY[i], z, ch, P_SNOW * LEVELS + clamp((z < 3 ? 9 : z < 8 ? 7 : 3 + SPH[i] * 0.25) | 0, 0, 9));
  }

  // 5) Mond (mit leichtem Hof) und Sterne in leeren Glaszellen
  const mx = moon.x - camX * F / 400, my = moon.y, mr = moon.r;
  for (let r = Math.floor((my - mr * 1.7) / chH); r <= Math.ceil((my + mr * 1.7) / chH); r++) for (let c = Math.floor((mx - mr * 1.7) / cw); c <= Math.ceil((mx + mr * 1.7) / cw); c++) {
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    const k = r * cols + c; if (!GM[k] || cellChar[k]) continue;
    const d = Math.hypot((c + 0.5) * cw - mx, (r + 0.5) * chH - my) / mr;
    if (d <= 1) {
      const b = Math.sqrt(1 - d * d), cr = hsh(c, r);
      cellChar[k] = cr < 0.16 ? cc('%') : b > 0.5 ? C_AT : b > 0.2 ? C_HASH : cc('%');
      cellCol[k] = P_MOON * LEVELS + clamp((5 + b * 4 - (cr < 0.16 ? 2 : 0)) | 0, 0, 9);
    } else if (d < 1.7 && hsh(c + 7, r) < 0.35 * (1.7 - d)) { cellChar[k] = C_DOT; cellCol[k] = P_MOON * LEVELS + 1; }
  }
  for (const s of stars) {
    if (cellChar[s.k]) continue;
    const tw = 0.5 + 0.5 * Math.sin(t * 1.1 + s.ph);
    cellChar[s.k] = s.big ? (tw > 0.5 ? C_PLUS : C_STAR) : C_DOT; cellCol[s.k] = P_STAR * LEVELS + clamp(((s.big ? 4 : 2) + tw * 5) | 0, 0, 9);
  }

  // ---------- Zeichnen ----------
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.font = gridFont; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  let cur = -1;
  for (let k = 0; k < cellChar.length; k++) {
    const c = cellChar[k]; if (!c) continue;
    const ci = cellCol[k]; if (ci !== cur) { ctx.fillStyle = COLORS[ci]; cur = ci; }
    ctx.fillText(CH[c], (k % cols) * cw, ((k / cols) | 0) * chH);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(frameCv, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Kerzenflammen und Lichterkette (dynamisch)
  const cell = (c, r, ch, ci) => { ctx.fillStyle = COLORS[ci]; ctx.fillText(ch, c * cw, r * chH); };
  for (const f of flames) {
    const fl = Math.sin(t * 13 + f.c) + Math.sin(t * 7.3 + f.c * 2), lean = fl > 1.2 ? 1 : fl < -1.2 ? -1 : 0;
    cell(f.c, f.r + 1, '|', P_STONE * LEVELS + 3);
    cell(f.c, f.r, Math.random() < 0.85 ? '^' : '*', P_FLASH * LEVELS + 9);
    cell(f.c + (lean > 0 ? 1 : 0), f.r - 1, lean ? (lean > 0 ? ')' : '(') : (fl > 0 ? ')' : '('), P_WARM * LEVELS + clamp((7 + fl) | 0, 0, 9));
    if (fl > -0.5) cell(f.c + lean, f.r - 2, "'", P_WARM * LEVELS + 5);
  }
  for (const b of bulbs) {
    const tw = 0.5 + 0.5 * Math.sin(t * 1.6 + b.ph);
    cell(b.c, b.r, tw > 0.5 ? '*' : 'o', b.p * LEVELS + clamp((4 + tw * 5) | 0, 0, 9));
  }
  drawName(t);
  drawTyped(t, SUBTITLE, subSize, subY, T_SUB, SUB_DT);
  drawHint(t);
}

function drawSantaFrame(t, camY) {
  // weit hinten, klein und zügig; Flugbahn in Wellen, das Gespann neigt sich mit der Bahn
  const DUR = 8, p = (t - santa.t0) / DUR;
  if (p > 1) { santa = null; return; }
  const z = 40, L = 9;                                 // Tiefe und Länge in Welteinheiten
  const innerH = (win.ir1 - win.ir0) * chH, halfPx = (win.ic1 - win.ic0) * cw / 2;
  const k = (L * F / z) / 100;                             // Pixel pro Sprite-Einheit
  const dir = santa.dir, span = halfPx + 60 * k;
  const path = q => [cxW - camX * F / z + dir * (-span + q * 2 * span),
                     win.ir0 * chH + innerH * (0.26 + 0.075 * Math.sin(q * TAU * 2.2 + 0.6) - 0.04 * q)];
  const [sx, sy] = path(p), [sx2, sy2] = path(p + 0.004);
  const tiltA = Math.atan2(sy2 - sy, Math.abs(sx2 - sx)) * 0.8 * dir;
  // Sprite in kleine Leinwand zeichnen: 1 Pixel = 1 Zeichenzelle (mit Platz für die Neigung)
  const wC = Math.ceil(112 * k / cw) + 2, hC = Math.ceil(70 * k / chH) + 2;
  if (SC.width !== wC || SC.height !== hC) { SC.width = wC; SC.height = hC; } else { SX2.setTransform(1, 0, 0, 1, 0, 0); SX2.clearRect(0, 0, wC, hC); }
  SX2.setTransform(1 / cw, 0, 0, 1 / chH, wC / 2, hC / 2);   // Pixel → Zellen, Ursprung in der Mitte
  SX2.rotate(tiltA); SX2.scale(dir * k, k); SX2.translate(-50, -16);
  drawSanta(SX2, t * 11);
  const data = SX2.getImageData(0, 0, wC, hC).data;
  const c0 = Math.round(sx / cw - wC / 2), r0 = Math.round(sy / chH - hC / 2), iz = 1 / z;
  for (let r = 0; r < hC; r++) for (let c = 0; c < wC; c++) {
    const o = (r * wC + c) * 4, a = data[o + 3] / 255; if (a < 0.18) continue;
    const gc = c0 + c, gr = r0 + r; if (gc < 0 || gr < 0 || gc >= cols || gr >= rows) continue;
    const kk = gr * cols + gc; if (!GM[kk] || iz <= zbuf[kk]) continue;
    let best = 0, bd = 1e9;
    for (let j = 0; j < KEYS.length; j++) { const q = KEYS[j].rgb, d = (q[0] - data[o]) ** 2 + (q[1] - data[o + 1]) ** 2 + (q[2] - data[o + 2]) ** 2; if (d < bd) { bd = d; best = j; } }
    const key = KEYS[best];
    let ch = a < 0.45 ? C_COLON : cc(key.ch), lv = key.lv - (a < 0.45 ? 2 : 0);
    if (key.nose) lv = 7 + 2 * (0.5 + 0.5 * Math.sin(t * 6));
    zbuf[kk] = iz; cellChar[kk] = ch; cellCol[kk] = key.p * LEVELS + clamp(lv | 0, 0, 9);
  }
  // Glitzerspur hinter dem Schlitten
  const tailX = sx - dir * 50 * k, tailY = sy + 10 * k;
  for (let i = 0; i < 2; i++) trail.push({ x: tailX + (Math.random() - 0.5) * cw * 3, y: tailY + (Math.random() - 0.5) * chH * 2, vx: -dir * (4 + Math.random() * 10), vy: 2 + Math.random() * 6, life: 0, max: 1 + Math.random() * 1.2 });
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
      ch = TEXT_RAMP[(c.ph * TEXT_RAMP.length) | 0]; ci = (white ? P_WHITE : P_CANDY) * LEVELS + (white ? 8 : 9);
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
  const n = Math.floor((t - tStart) / step) + 1; if (n <= 0) return;
  ctx.font = `400 ${size}px ${FONT}`; ctx.textBaseline = 'top';
  const w = ctx.measureText('M').width, x0 = (W - w * str.length) / 2;
  ctx.shadowColor = 'rgba(140,170,255,0.45)'; ctx.shadowBlur = size * 0.45;
  for (let i = 0, m = Math.min(n, str.length); i < m; i++) { ctx.fillStyle = t - (tStart + i * step) < 0.18 ? '#fffbe8' : '#c9d6f2'; ctx.fillText(str[i], x0 + i * w, y); }
  ctx.shadowBlur = 0;
}
function drawHint(t) {
  if (TV) return;
  const a = clamp((t - 4) / 1.5, 0, 1) * clamp((15 - t) / 2, 0, 1); if (a <= 0) return;
  ctx.globalAlpha = a * 0.75; ctx.font = `${Math.max(12, Math.min(16, W / 34))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8390b5'; ctx.fillText('Tippen ruft den Schlitten · F für Vollbild', W / 2, H - 14);
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}

// ---------- Steuerung ----------
const nowT = () => (performance.now() - t0) / 1000 + tOffset;
cv.addEventListener('pointerdown', () => { if (!santa && t0) startSanta(nowT()); });
cv.addEventListener('dblclick', toggleFull);
addEventListener('keydown', e => {
  if (e.key === 'f' || e.key === 'F') toggleFull();
  else if ((e.key === ' ' || e.key === 'Enter') && !santa && t0) { e.preventDefault(); startSanta(nowT()); }
});
function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
}
async function keepAwake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', keepAwake); keepAwake();
addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
})();
