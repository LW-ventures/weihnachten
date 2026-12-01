// Winterzug: verschneite Nordlandschaft bei Nacht, alles als 3D-Punktwolke aus Textzeichen – nach der Skizze des Nutzers.
// Hinten hohe Bergkette (großer Gipfel in der Mitte), davor links bis zur Mitte niedrigere Berge mit Tunnel.
// Ablauf pro Minute: Zug 1 kommt aus dem Tunnel, fährt nach vorn und links aus dem Bild; kurz danach kommt Zug 2
// von ganz rechts und fährt nach links hinter die vorderen Berge; danach fliegt der Weihnachtsmann in Wellen von
// links oben zu den vorderen Bergen, wird dabei immer kleiner und verschwindet dahinter. Rechts vorn ein Schneemann.
// Die Zeichnung (1500 × 710 Pixel) wird über die feste Kamera auf die 3D-Welt zurückgerechnet.
// Wird von index.html geladen (?motiv=winterzug). F / Doppelklick = Vollbild, Tippen = Weihnachtsmann sofort.
(() => {
'use strict';
const CFG = window.KUGEL || {};
const NAME = CFG.name || '', FROM = CFG.from || '', STYLE = CFG.style || 'zucker', PLURAL = !!CFG.plural, TV = !!CFG.tv;
const FEIN = !!CFG.fein, PD = FEIN ? 2.25 : 1;
const SUBTITLE = FROM ? `${PLURAL ? 'wünschen' : 'wünscht'} ${FROM}` : '';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const FONT = '"Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace';
const TITLE_FONT = px => `900 ${px}px "Arial Black", "Segoe UI Black", Impact, "Helvetica Neue", system-ui, sans-serif`;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let seed = 3012;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const hsh = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

// ---------- Farben ----------
const LEVELS = 10, COLORS = [];
const hsl = (h, s, l) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(1)}%)`;
function pal(fn) { const id = COLORS.length / LEVELS; for (let i = 0; i < LEVELS; i++) COLORS.push(fn(i / (LEVELS - 1))); return id; }
const P_SNOW   = pal(b => hsl(212, 36, 28 + b * 66));
const P_FAR    = pal(b => hsl(222, 26, 18 + b * 44));
const P_GREEN  = pal(b => hsl(155 - b * 15, 42 + b * 16, 10 + b * 32));
const P_FOREST = pal(b => hsl(150, 45, 10 + b * 30));
const P_WHITE  = pal(b => hsl(210, 25, 55 + b * 43));
const P_TRUNK  = pal(b => hsl(25, 40, 10 + b * 24));
const P_STONE  = pal(b => hsl(220, 8, 20 + b * 40));
const P_RAIL   = pal(b => hsl(210, 15, 30 + b * 50));
const P_TIE    = pal(b => hsl(22, 30, 10 + b * 20));
const P_IRON   = pal(b => hsl(220, 10, 9 + b * 30));
const P_LOCO   = pal(b => hsl(356, 72, 16 + b * 40));
const P_COACH  = pal(b => hsl(352, 55, 14 + b * 32));
const P_BOX    = pal(b => hsl(22, 45, 13 + b * 30));
const P_TANK   = pal(b => hsl(210, 12, 18 + b * 40));
const P_LOG    = pal(b => hsl(28, 50, 14 + b * 34));
const P_WARM   = pal(b => hsl(40, 100, 38 + b * 47));
const P_GOLD   = pal(b => hsl(43, 92, 26 + b * 50));
const P_FLASH  = pal(b => hsl(52, 100, 70 + b * 30));
const P_RED    = pal(b => hsl(355, 82, 22 + b * 44));
const P_CANDY  = pal(b => hsl(354, 92, 34 + b * 28));
const P_ICE    = pal(b => hsl(200, 90, 70 + b * 26));
const P_LAKE   = pal(b => hsl(196, 62, 30 + b * 50));
const P_MOON   = pal(b => hsl(44, 88, 36 + b * 52));
const P_STAR   = pal(b => hsl(220, 45, 32 + b * 60));
const P_STEAM  = pal(b => hsl(215, 15, 34 + b * 60));
const P_CARROT = pal(b => hsl(24, 95, 30 + b * 36));
const P_SKIN   = pal(b => hsl(24, 70, 40 + b * 40));
const P_DEER   = pal(b => hsl(24, 45, 18 + b * 34));
const P_ANTLER = pal(b => hsl(35, 30, 35 + b * 38));

// ---------- Kamera und Zeichnung ----------
const CAM_H = 12;                                            // Augenhöhe (leicht erhöhter Blick über die Ebene), Meter
const DW = 1500, DHZ = 345, DF = 1000;                       // Zeichnungsbreite, Horizont-Zeile, Brennweite in Zeichnungs-Pixeln
const gAt = (u, v) => { const z = CAM_H * DF / (v - DHZ); return [(u - DW / 2) / DF * z, z]; };   // Bodenpunkt
const hAt = (v, z) => CAM_H + (DHZ - v) / DF * z;            // Höhe eines Zeichnungspunkts in Tiefe z
const xAt = (u, z) => (u - DW / 2) / DF * z;
const densAt = z => clamp(66000 / (z * z), 0.06, 400) * PD;  // Punkte je m², damit jede Zeichenzelle gefüllt ist

// ---------- statische Punktwolke ----------
const T_GROUND = 0, T_ROCK = 1, T_MSNOW = 2, T_HILLSNOW = 3, T_HILLFOREST = 4, T_FOL = 5, T_FSNOW = 6, T_TRUNK = 7, T_STONE = 8,
      T_RAIL = 9, T_TIE = 10, T_SNOWB = 11, T_COAL = 12, T_CARROT = 13, T_SCARF = 14, T_STICK = 15, T_HAT = 16;
const aX = [], aY = [], aZ = [], aNX = [], aNY = [], aNZ = [], aT = [], aP = [], aPH = [];
function add(x, y, z, nx, ny, nz, type, p) {
  const l = Math.hypot(nx, ny, nz) || 1;
  aX.push(x); aY.push(y); aZ.push(z); aNX.push(nx / l); aNY.push(ny / l); aNZ.push(nz / l); aT.push(type); aP.push(p); aPH.push(rnd());
}
// polylinie → Funktion v(u)
const poly = pts => u => { if (u <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [u0, v0] = pts[i - 1], [u1, v1] = pts[i]; return v0 + (v1 - v0) * (u - u0) / (u1 - u0); } return pts[pts.length - 1][1]; };
// blaue Bergkette hinten (drei Züge aus der Zeichnung, oberste Linie gilt)
const farL = poly([[-100, 320], [0, 310], [80, 270], [100, 280], [130, 268], [165, 256], [205, 200], [232, 226], [262, 232], [282, 220], [302, 236], [345, 262], [385, 280], [430, 290], [470, 330], [520, 360]]);
const farC = poly([[300, 360], [330, 330], [400, 285], [445, 222], [470, 216], [512, 165], [525, 160], [562, 140], [612, 95], [640, 110], [690, 135], [745, 110], [772, 140], [802, 170], [850, 195], [882, 232], [922, 272], [995, 345], [1040, 380]]);
const farR = poly([[880, 360], [930, 272], [970, 266], [1010, 262], [1060, 242], [1100, 208], [1132, 226], [1200, 252], [1262, 272], [1302, 282], [1362, 296], [1420, 292], [1460, 300], [1520, 306], [1650, 312]]);
const farV = u => Math.min(farL(u), farC(u), farR(u));
// grüne, nähere Berge links bis zur Mitte (rechte Flanke läuft bei u≈1000 aus)
const nearV = poly([[-150, 350], [0, 345], [30, 318], [80, 268], [110, 288], [150, 318], [180, 300], [230, 284], [290, 280], [340, 290], [390, 296], [425, 262], [465, 228], [510, 240], [555, 238], [585, 268], [620, 292], [680, 312], [720, 322], [760, 318], [800, 305], [840, 302], [875, 318], [905, 345], [940, 380], [1000, 415], [1060, 445]]);
const FAR_Z = 900, NEAR_Z = 160;

const [LAKE_X, LAKE_Z] = gAt(750, 500), LAKE_RX = 12, LAKE_RZ = 12;     // gefrorener See (Mitte, hinter den Bäumen)
// Schneeboden (leicht wellig), dichter vorn
for (let n = 0; n < 0; n++) {   // Boden wird pro Zelle gefüllt (siehe fillGround)
  const z = 18 * Math.pow(FAR_Z / 18, rnd()), x = (rnd() * 2 - 1) * z * 0.95;
  const y = 0.25 * Math.sin(x * 0.07) * Math.cos(z * 0.05);
  add(x, y, z, -0.0175 * Math.cos(x * 0.07) * Math.cos(z * 0.05), 1, 0.0125 * Math.sin(x * 0.07) * Math.sin(z * 0.05), T_GROUND, P_SNOW);
}
// hohe Bergkette: Fläche zwischen Boden und Silhouette, Schnee oben und auf Graten, darunter Fels
for (let n = 0; n < 26000 * PD; n++) {
  const u = -120 + rnd() * 1740, top = hAt(farV(u), FAR_Z), y = top * Math.pow(rnd(), 0.75);
  const slope = (hAt(farV(u + 3), FAR_Z) - hAt(farV(u - 3), FAR_Z)) / (xAt(u + 3, FAR_Z) - xAt(u - 3, FAR_Z));
  const gully = Math.sin(u * 0.11 + y * 0.05) * 0.5 + Math.sin(u * 0.037 - y * 0.02) * 0.5;
  const snow = y > top * (0.42 + 0.18 * gully) || (gully > 0.45 && y > top * 0.2);
  add(xAt(u, FAR_Z), y, FAR_Z + gully * 25, -slope * 0.9 + gully * 0.5, 0.5, -1, snow ? T_MSNOW : T_ROCK, snow ? P_SNOW : P_FAR);
}
// nähere Berge mit Tunnelportal links
const PORTAL_U = 265, PORTAL_X = xAt(PORTAL_U, NEAR_Z), PORTAL_HW = 5.2, PORTAL_H = 9.5;
const inPortal = (x, y) => Math.abs(x - PORTAL_X) < PORTAL_HW && (y < PORTAL_H - PORTAL_HW || Math.hypot(x - PORTAL_X, y - (PORTAL_H - PORTAL_HW)) < PORTAL_HW);
for (let n = 0; n < 60000 * PD; n++) {
  const u = -160 + rnd() * 1230, top = hAt(nearV(u), NEAR_Z);
  if (top < 0.5) continue;
  const y = top * Math.pow(rnd(), 0.8), x = xAt(u, NEAR_Z);
  if (inPortal(x, y)) continue;
  const slope = (hAt(nearV(u + 3), NEAR_Z) - hAt(nearV(u - 3), NEAR_Z)) / (xAt(u + 3, NEAR_Z) - xAt(u - 3, NEAR_Z));
  const f = Math.sin(x * 0.23 + y * 0.17) + Math.sin(x * 0.07 - y * 0.29) + Math.sin(y * 0.5 + x * 0.05);   // Waldflecken
  const forest = (f > -0.6 && y < top - 2.2) || (f > 1.2);              // überwiegend Wald, oben verschneiter Grat
  add(x, y, NEAR_Z + Math.sin(u * 0.05) * 3 - (1 - y / Math.max(top, 1)) * 4, -slope * 0.9, 0.55, -1, forest ? T_HILLFOREST : T_HILLSNOW, forest ? P_FOREST : P_SNOW);
}
// Tunnelportal aus Steinen
for (let n = 0; n < 4000 * PD; n++) {
  const a = rnd() * Math.PI, side = rnd() < 0.55;
  let x, y;
  if (side) { const sx = rnd() < 0.5 ? -1 : 1; x = PORTAL_X + sx * (PORTAL_HW + rnd() * 1.4); y = rnd() * (PORTAL_H - PORTAL_HW); }
  else { const r = PORTAL_HW + rnd() * 1.4; x = PORTAL_X + Math.cos(a) * r; y = PORTAL_H - PORTAL_HW + Math.sin(a) * r; }
  add(x, y, NEAR_Z - 4.5, 0, 0.2, -1, T_STONE, P_STONE);
}
for (let n = 0; n < 600 * PD; n++) add(PORTAL_X + (rnd() - 0.5) * 2 * (PORTAL_HW + 1.4), PORTAL_H + 1.3 + rnd() * 0.5, NEAR_Z - 4.5, 0, 1, -0.3, T_HILLSNOW, P_SNOW);   // Schnee auf dem Portal

// ---------- Gleise (Mittellinien aus den lila Linien der Zeichnung) ----------
function spline(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const straightOn = (pts, n, step) => { const a = pts[pts.length - 2], b = pts[pts.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); const ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d; for (let i = 1; i <= n; i++) pts.push([b[0] + ux * step * i, b[1] + uz * step * i]); return pts; };
const T1 = spline(straightOn([[PORTAL_X, NEAR_Z + 60], [PORTAL_X, NEAR_Z + 10], gAt(265, 421), gAt(285, 450), gAt(290, 485), gAt(270, 505), gAt(215, 522), gAt(110, 537), gAt(0, 555)], 8, 15), 0.5);
const T2 = spline(straightOn([gAt(1100, 398), gAt(1300, 415), gAt(1500, 440)], 4, 15).reverse().concat([gAt(960, 392), gAt(880, 388)]), 0.5);   // endet hinter dem Berg
function makeRoute(pts) {
  const xs = new Float32Array(pts.length), zs = new Float32Array(pts.length), ss = new Float32Array(pts.length);
  for (let i = 0; i < pts.length; i++) { xs[i] = pts[i][0]; zs[i] = pts[i][1]; if (i) ss[i] = ss[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]); }
  return { xs, zs, ss, len: ss[pts.length - 1] };
}
const R1 = makeRoute(T1), R2 = makeRoute(T2);
function routeAt(R, s) {
  if (s < 0 || s > R.len) return null;
  let lo = 0, hi = R.ss.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.ss[m] < s) lo = m; else hi = m; }
  const f = (s - R.ss[lo]) / (R.ss[hi] - R.ss[lo] || 1);
  const tx = R.xs[hi] - R.xs[lo], tz = R.zs[hi] - R.zs[lo], tl = Math.hypot(tx, tz) || 1;
  return { x: R.xs[lo] + tx * f, z: R.zs[lo] + tz * f, tx: tx / tl, tz: tz / tl };
}
const GAUGE = 1.45;
function layRails(R, skipInTunnel) {
  for (let s = 0; s < R.len; s += 0.25) {
    const p = routeAt(R, s); if (!p || p.z > 700) continue;
    if (skipInTunnel && p.z > NEAR_Z - 4) continue;
    const nx = -p.tz, nz = p.tx, every = clamp(p.z / 60, 0.25, 6);
    if ((s / every | 0) !== ((s - 0.25) / every | 0) || every <= 0.25)
      for (const side of [-1, 1]) add(p.x + nx * GAUGE / 2 * side, 0.35, p.z + nz * GAUGE / 2 * side, 0, 1, 0, T_RAIL, P_RAIL);
    if (s % 1.2 < 0.25) {                                       // Schwellen
      const n = Math.round(3.2 * 0.3 * densAt(p.z) * 1.5);
      for (let k = 0; k < n; k++) { const l = (rnd() - 0.5) * 3.2, w = (rnd() - 0.5) * 0.3; add(p.x + nx * l + p.tx * w, 0.22, p.z + nz * l + p.tz * w, 0, 1, 0, T_TIE, P_TIE); }
    }
  }
}
layRails(R1, true); layRails(R2, false);

// ---------- Tannen (locker verteilt wie in der Zeichnung, nicht auf den Gleisen) ----------
function trackDist(x, z) {
  let m = 1e9;
  for (const R of [R1, R2]) for (let i = 0; i < R.xs.length; i += 4) m = Math.min(m, Math.hypot(R.xs[i] - x, R.zs[i] - z));
  return m;
}
function fir(x, z, h) {
  const y0 = 0, r = h * 0.33, th0 = h * 0.1, tiers = 5;
  const rAt = u => { const f = (u * tiers) % 1; return r * (1 - u) * (0.6 + 0.4 * (1 - f)) + 0.04; };
  const n = Math.round(Math.PI * r * Math.hypot(h, r) * 0.5 * densAt(z) * 2.2);
  for (let k = 0; k < n;) {
    const u = rnd(); if (rnd() > (1 - u) * 0.9 + 0.1) continue; k++;
    const a = rnd() * TAU, rr = rAt(u) * (0.78 + 0.22 * Math.sqrt(rnd())), f = (u * tiers) % 1;
    const snow = (f > 0.68 && Math.random() < 0.8) || u > 0.92 || Math.random() < 0.05;
    add(x + rr * Math.cos(a), y0 + th0 + u * (h - th0), z + rr * Math.sin(a), Math.cos(a), snow ? 1.2 : 0.45, Math.sin(a), snow ? T_FSNOW : T_FOL, snow ? P_WHITE : P_GREEN);
  }
  for (let k = 0, m = Math.max(10, n * 0.03); k < m; k++) { const a = rnd() * TAU, v = rnd(), tr = r * 0.11; add(x + tr * Math.cos(a), v * th0 * 1.4, z + tr * Math.sin(a), Math.cos(a), 0, Math.sin(a), T_TRUNK, P_TRUNK); }
}
// [u, v Fuß, Höhe in Pixeln] aus der Skizze
[[45, 500, 110], [155, 580, 160], [222, 472, 42], [337, 532, 92], [333, 440, 46], [700, 618, 185], [706, 480, 98],
 [905, 552, 175], [938, 548, 130], [1012, 642, 300], [1060, 492, 112], [1195, 508, 150], [1212, 538, 120],
 [1272, 638, 270], [1390, 512, 180], [1448, 600, 260], [1120, 460, 60], [850, 470, 70], [560, 455, 55], [470, 600, 90],
 [322, 440, 50], [356, 433, 40], [388, 447, 60], [414, 437, 44], [446, 449, 54], [372, 460, 66],   // rechts neben dem Tunnel
 [790, 578, 110], [640, 562, 92], [905, 488, 60]]                                                  // vor und neben dem See
  .forEach(([u, v, hp]) => {
    let [x, z] = gAt(u, v); const h = hp / DF * z;
    if (((x - LAKE_X) / LAKE_RX) ** 2 + ((z - LAKE_Z) / LAKE_RZ) ** 2 < 1.3) return;   // keine Bäume auf dem Eis
    for (let it = 0; it < 20 && trackDist(x, z) < h * 0.4 + 3; it++) x += (u < 750 ? 1 : 1) * 2.5;   // vom Gleis wegrücken
    fir(x, z, h);
  });

// ---------- Schneemann rechts vorn ----------
{
  const [sx, sz] = gAt(1150, 715), S = 1.3, dn = densAt(sz) * 2;
  const balls = [[0.8, 0.85], [0.58, 2.1], [0.42, 2.95]].map(([r, y]) => [r * S, y * S]);
  balls.forEach(([r, y]) => { for (let k = 0, n = Math.round(4 * Math.PI * r * r * dn); k < n; k++) { const v = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - v * v); add(sx + q * Math.cos(a) * r, y + v * r, sz + q * Math.sin(a) * r, q * Math.cos(a), v, q * Math.sin(a), T_SNOWB, P_SNOW); } });
  const [hr, hy] = balls[2];
  const front = (x, y, rad) => [sx + x, y, sz - Math.sqrt(Math.max(0, rad * rad - x * x - 0)) - 0.02];
  for (const ex of [-0.15 * S, 0.15 * S]) for (let k = 0; k < 90; k++) { const [x, y, z] = front(ex, hy + 0.12 * S, hr); add(x + (rnd() - 0.5) * 0.1, y + (rnd() - 0.5) * 0.1, z, 0, 0, -1, T_COAL, P_IRON); }
  for (let k = 0; k < 200; k++) { const u = rnd(); add(sx + (rnd() - 0.5) * 0.1 * (1 - u), hy - 0.02 + (rnd() - 0.5) * 0.1 * (1 - u), sz - hr - u * 0.7, 0, 0.3, -1, T_CARROT, P_CARROT); }
  for (let i = 0; i < 3; i++) for (let k = 0; k < 50; k++) { const by = balls[1][1] + (0.3 - i * 0.3) * S; add(sx + (rnd() - 0.5) * 0.09, by + (rnd() - 0.5) * 0.09, sz - Math.sqrt(balls[1][0] ** 2 - (by - balls[1][1]) ** 2) - 0.03, 0, 0, -1, T_COAL, P_IRON); }
  for (let k = 0; k < 1500 * PD; k++) { const a = rnd() * TAU, b = rnd() * TAU, R = 0.48 * S, rr = 0.12 * S; add(sx + Math.cos(a) * (R + Math.cos(b) * rr), 2.62 * S + Math.sin(b) * rr, sz + Math.sin(a) * (R + Math.cos(b) * rr), Math.cos(a), Math.sin(b), Math.sin(a), T_SCARF, Math.floor(a / TAU * 14) % 2 ? P_RED : P_WHITE); }
  const stick = (x0, y0, x1, y1) => { for (let k = 0; k < 300; k++) { const u = rnd(); add(sx + (x0 + (x1 - x0) * u) * S, (y0 + (y1 - y0) * u) * S, sz - 0.1, 0, 0.3, -1, T_STICK, P_TRUNK); } };
  stick(-0.55, 2.2, -1.7, 2.75); stick(-1.4, 2.6, -1.6, 2.95); stick(0.55, 2.15, 1.35, 1.95); stick(1.1, 2.02, 1.3, 2.2);
  for (let k = 0; k < 1400 * PD; k++) { const a = rnd() * TAU, top = rnd() < 0.35, r = (top ? 0.32 * Math.sqrt(rnd()) : 0.32) * S, y = (top ? 3.85 : 3.3 + rnd() * 0.55) * S; add(sx + Math.cos(a) * r, y, sz + Math.sin(a) * r, top ? 0 : Math.cos(a), top ? 1 : 0, top ? 0 : Math.sin(a), T_HAT, rnd() < 0.15 && !top && y < 3.42 * S ? P_RED : P_IRON); }
  for (let k = 0; k < 700 * PD; k++) { const a = rnd() * TAU, r = (0.32 + rnd() * 0.25) * S; add(sx + Math.cos(a) * r, 3.3 * S, sz + Math.sin(a) * r, 0, 1, 0, T_HAT, P_IRON); }
}

const N = aX.length;
const X = Float32Array.from(aX), Y = Float32Array.from(aY), Z = Float32Array.from(aZ);
const NX = Float32Array.from(aNX), NY = Float32Array.from(aNY), NZ = Float32Array.from(aNZ);
const TYPE = Uint8Array.from(aT), PAL = Uint8Array.from(aP), PH = Float32Array.from(aPH);

// ---------- Züge (lokal in Metern: x = Fahrtrichtung, y = oben, z = seitlich) ----------
const DTR = 34 * PD;                                         // Punkte je m² am Zug
function makeVehicle(build) {
  const v = { x: [], y: [], z: [], nx: [], ny: [], nz: [], t: [], p: [], ph: [], L: 0 };
  const tp = (x, y, z, nx, ny, nz, t, p) => { const l = Math.hypot(nx, ny, nz) || 1; v.x.push(x); v.y.push(y); v.z.push(z); v.nx.push(nx / l); v.ny.push(ny / l); v.nz.push(nz / l); v.t.push(t); v.p.push(p); v.ph.push(rnd()); };
  const box = (x0, x1, y0, y1, z0, z1, t, p, cls, faces = 'xXzZy') => {
    const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    const face = (area, fn) => { for (let k = 0, n = Math.max(6, Math.round(area * DTR)); k < n; k++) fn(rnd(), rnd()); };
    const put = (x, y, z, nx, ny, nz) => { const c = cls ? cls(x, y, z, nx, ny, nz) : null; tp(x, y, z, nx, ny, nz, c ? c[0] : t, c ? c[1] : p); };
    if (faces.includes('x')) face(sy * sz, (a, b) => put(x0, y0 + a * sy, z0 + b * sz, -1, 0, 0));
    if (faces.includes('X')) face(sy * sz, (a, b) => put(x1, y0 + a * sy, z0 + b * sz, 1, 0, 0));
    if (faces.includes('z')) face(sy * sx, (a, b) => put(x0 + b * sx, y0 + a * sy, z0, 0, 0, -1));
    if (faces.includes('Z')) face(sy * sx, (a, b) => put(x0 + b * sx, y0 + a * sy, z1, 0, 0, 1));
    if (faces.includes('y')) face(sx * sz, (a, b) => put(x0 + a * sx, y1, z0 + b * sz, 0, 1, 0));
  };
  const cylX = (x0, x1, cy, r, t, p, cls) => { for (let k = 0, n = Math.round(TAU * r * (x1 - x0) * DTR); k < n; k++) { const a = rnd() * TAU, x = x0 + rnd() * (x1 - x0), c = cls ? cls(x, a) : null; tp(x, cy + Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a), Math.sin(a), c ? c[0] : t, c ? c[1] : p); } };
  const cylY = (x, y0, y1, r0, r1, t, p) => { for (let k = 0, n = Math.round(TAU * Math.max(r0, r1) * (y1 - y0) * DTR * 1.4); k < n; k++) { const a = rnd() * TAU, u = rnd(), r = r0 + (r1 - r0) * u; tp(x + Math.cos(a) * r, y0 + u * (y1 - y0), Math.sin(a) * r, Math.cos(a), 0.2, Math.sin(a), t, p); } };
  const wheelPair = (x, y, r) => { for (const side of [-1, 1]) for (let k = 0, n = Math.round(Math.PI * r * r * DTR * 1.5); k < n; k++) { const rr = r * Math.sqrt(rnd()), a = rnd() * TAU; tp(x + Math.cos(a) * rr, y + Math.sin(a) * rr, side * 1.45, 0, 0, side, rr > r * 0.75 ? 'W' : 'M', rr > r * 0.75 ? P_LOCO : P_RAIL); } };
  build({ tp, box, cylX, cylY, wheelPair, v });
  return v;
}
const KIND = { B: 0, W: 1, H: 2, M: 3, S: 4, C: 5, G: 6 };   // Körper, Fenster, Scheinwerfer, Metall, Schnee, Kohle, Gold
const mapT = t => typeof t === 'number' ? t : KIND[t] ?? (t === 'W' ? 1 : 0);
const LOCO = makeVehicle(({ tp, box, cylX, cylY, wheelPair, v }) => {
  v.L = 12.5;
  cylX(-1.8, 5.6, 2.75, 1.05, 'B', P_IRON, x => Math.abs(x - 0.3) < 0.15 || Math.abs(x - 3.2) < 0.15 ? ['G', P_GOLD] : null);   // Kessel
  for (let k = 0; k < 900 * PD; k++) { const r = 1.05 * Math.sqrt(rnd()), a = rnd() * TAU; tp(5.6, 2.75 + Math.cos(a) * r, Math.sin(a) * r, 1, 0, 0, r < 0.32 ? 'H' : 'B', r < 0.32 ? P_FLASH : P_IRON); }
  cylY(4.8, 3.6, 4.9, 0.32, 0.45, 'B', P_IRON);                // Schornstein
  for (let k = 0; k < 500 * PD; k++) { const vv = rnd(), a = rnd() * TAU, q = Math.sqrt(1 - vv * vv); tp(2.0 + q * Math.cos(a) * 0.5, 3.7 + vv * 0.45, q * Math.sin(a) * 0.5, q * Math.cos(a), vv, q * Math.sin(a), 'G', P_GOLD); }   // Dampfdom
  box(-5.2, -1.8, 1.2, 4.4, -1.55, 1.55, 'B', P_LOCO, (x, y, z, nx, ny, nz) => nz && y > 2.9 && y < 3.9 && x > -4.7 && x < -2.3 ? ['W', P_WARM] : null, 'xXzZ');   // Führerhaus
  box(-5.5, -1.5, 4.4, 4.65, -1.75, 1.75, 'S', P_WHITE, null, 'y');                 // verschneites Dach
  box(-5.5, -1.5, 4.25, 4.4, -1.75, 1.75, 'B', P_IRON, null, 'xXzZ');
  box(-5.2, 6.2, 0.9, 1.6, -1.5, 1.5, 'B', P_LOCO, null, 'xXzZ');                     // Rahmen, rot
  for (const x of [-0.8, 1.3, 3.4]) wheelPair(x, 0.95, 0.9);
  wheelPair(5.2, 0.55, 0.5);
  for (let k = 0; k < 700 * PD; k++) { const u = rnd(), w = rnd(), side = rnd() < 0.5 ? -1 : 1; tp(6.2 + u * 1.0, 0.25 + w * 0.9 * (1 - u * 0.7), side * (1.4 - u * 1.0) * (0.3 + w * 0.7), 0.7, 0.3, side * 0.5, 'M', P_RAIL); }   // Schienenräumer
});
const TENDER = makeVehicle(({ tp, box, wheelPair, v }) => {
  v.L = 7;
  box(-3.5, 3.5, 1.0, 3.6, -1.5, 1.5, 'B', P_IRON, (x, y) => y > 3.4 ? ['G', P_GOLD] : null, 'xXzZ');
  for (let k = 0; k < 7 * 3 * DTR; k++) { const x = (rnd() - 0.5) * 6.8, z = (rnd() - 0.5) * 2.9; tp(x, 3.6 + 0.35 * rnd(), z, 0, 1, 0, rnd() < 0.45 ? 'S' : 'C', rnd() < 0.45 ? P_WHITE : P_IRON); }   // Kohle mit Schnee
  for (const x of [-2.2, 2.2]) wheelPair(x, 0.55, 0.5);
});
const COACH = makeVehicle(({ tp, box, wheelPair, v }) => {
  v.L = 16;
  box(-8, 8, 1.1, 3.9, -1.5, 1.5, 'B', P_COACH, (x, y, z, nx, ny, nz) => nz && y > 2.3 && y < 3.3 && ((x + 8) % 1.8) > 0.55 && Math.abs(x) < 7.2 ? ['W', P_WARM] : (y > 3.75 ? ['G', P_GOLD] : null), 'xXzZ');
  for (let k = 0; k < 16 * 3.6 * DTR; k++) { const x = (rnd() - 0.5) * 16, a = (rnd() - 0.5) * 2.4; tp(x, 3.9 + Math.cos(a) * 0.35, Math.sin(a) * 1.6, 0, Math.cos(a), Math.sin(a), 'S', P_WHITE); }   // Schneedach
  for (const x of [-6, -4.6, 4.6, 6]) wheelPair(x, 0.5, 0.45);
});
const BOXCAR = makeVehicle(({ tp, box, wheelPair, v }) => {
  v.L = 12;
  box(-6, 6, 1.0, 3.8, -1.45, 1.45, 'B', P_BOX, (x, y, z, nx, ny, nz) => nz && Math.abs(x) < 1 && y < 3.4 ? ['M', P_IRON] : null, 'xXzZ');
  box(-6.1, 6.1, 3.8, 4.05, -1.55, 1.55, 'S', P_WHITE, null, 'y');
  for (const x of [-4.4, -3.2, 3.2, 4.4]) wheelPair(x, 0.5, 0.45);
});
const TANKCAR = makeVehicle(({ tp, cylX, box, wheelPair, v }) => {
  v.L = 10;
  cylX(-4.8, 4.8, 2.4, 1.3, 'B', P_TANK, x => Math.abs(x) < 0.15 ? ['G', P_GOLD] : null);
  for (let k = 0; k < 9.6 * 1.2 * DTR; k++) tp((rnd() - 0.5) * 9.6, 3.7, (rnd() - 0.5) * 1.2, 0, 1, 0, 'S', P_WHITE);
  box(-5, 5, 0.9, 1.15, -1.4, 1.4, 'B', P_IRON, null, 'zZ');
  for (const x of [-3.6, 3.6]) wheelPair(x, 0.5, 0.45);
});
const LOGCAR = makeVehicle(({ tp, cylX, box, wheelPair, v }) => {
  v.L = 12;
  box(-6, 6, 0.9, 1.3, -1.45, 1.45, 'B', P_IRON, null, 'xXzZy');
  for (const [zz, yy] of [[-0.9, 1.75], [0, 1.75], [0.9, 1.75], [-0.45, 2.55], [0.45, 2.55], [0, 3.3]]) {
    for (let k = 0, n = Math.round(TAU * 0.45 * 11.4 * DTR); k < n; k++) { const a = rnd() * TAU, x = (rnd() - 0.5) * 11.4; const top = a > Math.PI * 0.3 && a < Math.PI * 0.7 && Math.random() < 0.6; tp(x, yy + Math.sin(a) * 0.45, zz + Math.cos(a) * 0.45, 0, Math.sin(a), Math.cos(a), top ? 'S' : 'B', top ? P_WHITE : P_LOG); }
  }
  for (const x of [-4.4, -3.2, 3.2, 4.4]) wheelPair(x, 0.5, 0.45);
});
function makeTrain(list) {
  const cars = [];
  let off = 0;
  list.forEach((v, i) => { if (i) off -= list[i - 1].L / 2 + 1.2 + v.L / 2; cars.push({ v, off }); });
  return { cars, len: -off + list[list.length - 1].L / 2 + list[0].L / 2 };
}
const TRAIN1 = makeTrain([LOCO, TENDER, COACH, COACH, COACH, COACH]);
const TRAIN2 = makeTrain([LOCO, TENDER, BOXCAR, TANKCAR, BOXCAR, LOGCAR, BOXCAR, BOXCAR]);
window.__WZ = { r1: R1.len, r2: R2.len, t1: TRAIN1.len, t2: TRAIN2.len };   // Längen für die Zeitplanung

// ---------- Weihnachtsmann (Silhouette in Zeichenzellen, wie beim Winterfenster) ----------
const SC = document.createElement('canvas'), SX2 = SC.getContext('2d', { willReadFrequently: true });
const KEYS = [
  { rgb: [220, 30, 40], p: P_RED, ch: '#', lv: 7 }, { rgb: [245, 245, 245], p: P_WHITE, ch: '@', lv: 9 }, { rgb: [240, 190, 150], p: P_SKIN, ch: 'o', lv: 7 },
  { rgb: [130, 78, 40], p: P_DEER, ch: '%', lv: 7 }, { rgb: [90, 60, 30], p: P_TRUNK, ch: '%', lv: 5 }, { rgb: [240, 200, 90], p: P_GOLD, ch: '=', lv: 8 },
  { rgb: [255, 40, 200], p: P_RED, ch: '@', lv: 9, nose: true }, { rgb: [200, 175, 130], p: P_ANTLER, ch: '+', lv: 7 }, { rgb: [40, 30, 30], p: P_STONE, ch: '#', lv: 2 },
];
const rgb = k => `rgb(${KEYS[k].rgb.join(',')})`;
function drawSanta(g, ph) {
  const leg = (x, y, dx, dy, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); };
  const st = Math.round((0.5 + 0.5 * Math.sin(ph)) * 2) / 2;
  const legF = (x, y, w) => leg(x, y, 9 - st * 7, 4 + st * 4, w), legB = (x, y, w) => leg(x, y, -9 + st * 7, 5 + st * 4, w);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = rgb(5); g.lineWidth = 1.1; g.beginPath(); g.moveTo(31, 16); g.quadraticCurveTo(58, 21, 84, 12); g.stroke();
  g.strokeStyle = rgb(3); g.fillStyle = rgb(3);
  legF(80, 20, 2.2); legF(82, 19, 2.2); legB(64, 20, 2.2); legB(66, 20, 2.2);
  g.beginPath(); g.ellipse(73, 17, 12, 5, -0.12, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(80, 15); g.lineTo(86, 8); g.lineTo(89, 10); g.lineTo(84, 18); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(89, 8.5, 5, 3, 0.2, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(62, 14); g.lineTo(58, 12); g.lineTo(61, 16.5); g.fill();
  g.strokeStyle = rgb(7); g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(87, 6); g.lineTo(84, 0); g.lineTo(81, -1); g.moveTo(85.4, 2.5); g.lineTo(87, -1); g.stroke();
  g.fillStyle = rgb(6); g.beginPath(); g.arc(94.2, 9.4, 1.9, 0, TAU); g.fill();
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
  g.lineWidth = 1; g.beginPath(); g.moveTo(3, 26); g.lineTo(36, 26); g.stroke();
}
// rote Flugbahn aus der Zeichnung; Tiefe wächst von 45 m auf 260 m → er wird kleiner und taucht hinter den Bergen ab
const SANTA_PATH = poly([[-160, 196], [0, 202], [40, 186], [100, 198], [160, 214], [205, 210], [260, 204], [320, 208], [380, 226], [425, 244], [450, 256], [475, 268]]);

// ---------- Zeichen ----------
const code = s => [...s].map(c => c.charCodeAt(0));
const CH = []; for (let i = 0; i < 128; i++) CH.push(String.fromCharCode(i));
const cc = s => s.charCodeAt(0);
const C_STAR = 42, C_PLUS = 43, C_AT = 64, C_HASH = 35, C_DOT = 46, C_COLON = 58, C_DASH = 45, C_EQ = 61, C_o = 111, C_O = 79, C_BAR = 124, C_PCT = 37, C_CARET = 94;
const R_FOL = code('.,:;=+*#%@'), R_SNOW = code('.:-=+*#%@'), R_SOLID = code('.:-=+*#%'), TEXT_RAMP = code('#@%&$8B');
const LLn = Math.hypot(0.45, 0.75, -0.5), LX = 0.45 / LLn, LY = 0.75 / LLn, LZ = -0.5 / LLn;

// ---------- Layout ----------
let W, H, dpr, FP, cx, cy, fs, cw, chH, cols, rows, zbuf, cellChar, cellCol, bg, gridFont, ready = false;
let nameCells = [], tcw, tch, titleFont, titleY, titleH, subY, subSize, stars = [], flakes = [];
const T_NAME = 2.5, NAME_DUR = 1.1, T_SUB = T_NAME + (NAME ? NAME_DUR + 0.3 : 0), SUB_DT = 0.05;
function layout() {
  if (innerWidth < 20 || innerHeight < 20) { ready = false; return; }
  ready = true;
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sc = Math.min(W / DW, H / 640);                       // Zeichnung so groß wie möglich ins Bild
  FP = DF * sc; cx = W / 2; cy = H / 2 + (DHZ - 355) * sc;
  fs = clamp(Math.min(W, H * 1.78) / 165, 5, 10.5); if (FEIN) fs = Math.max(4, fs * 2 / 3);
  gridFont = `${fs}px ${FONT}`; ctx.font = gridFont; cw = ctx.measureText('M').width; chH = fs;
  cols = Math.ceil(W / cw); rows = Math.ceil(H / chH);
  zbuf = new Float32Array(cols * rows); cellChar = new Uint8Array(cols * rows); cellCol = new Uint16Array(cols * rows);
  // Name oben mittig im Himmel
  ctx.font = TITLE_FONT(100);
  const full = NAME ? NAME + '!' : '';
  const nSize = NAME ? Math.min(W * 0.5 / (ctx.measureText(full).width / 100), H * 0.075) : 0;
  titleH = NAME ? nSize * 1.05 : 0;
  subSize = SUBTITLE ? Math.max(12, Math.min(20, W / (Math.max(10, SUBTITLE.length) * 0.6) * 0.5)) : 0;
  titleY = H * 0.04; subY = titleY + titleH + subSize * 0.3;
  nameCells = [];
  const tfs = Math.max(5, fs * 0.9); tcw = cw * 0.9; tch = tfs * 0.85; titleFont = `${tfs}px ${FONT}`;
  if (NAME) {
    const mc = document.createElement('canvas'); mc.width = Math.ceil(W); mc.height = Math.ceil(titleH);
    const mx = mc.getContext('2d'); mx.textAlign = 'center'; mx.textBaseline = 'middle'; mx.fillStyle = '#fff'; mx.font = TITLE_FONT(nSize);
    mx.fillText(full, W / 2, titleH / 2);
    const md = mx.getImageData(0, 0, mc.width, mc.height).data;
    const tcols = Math.floor(W / tcw), trows = Math.floor(titleH / tch), xOff = (W - tcols * tcw) / 2;
    let tr = 7;
    for (let r = 0; r < trows; r++) for (let c = 0; c < tcols; c++) {
      if (md[(Math.floor((r + 0.5) * tch) * mc.width + Math.floor(xOff + (c + 0.5) * tcw)) * 4 + 3] <= 85) continue;
      tr = (Math.imul(tr, 1664525) + 1013904223) >>> 0; const ph = tr / 4294967296;
      nameCells.push({ x: xOff + c * tcw, y: titleY + r * tch, c, r, ph, birth: T_NAME + (c / tcols) * NAME_DUR * 0.8 + ph * NAME_DUR * 0.2 });
    }
  }
  bg = ctx.createRadialGradient(W / 2, H * 0.3, 0, W / 2, H * 0.3, Math.max(W, H) * 0.9);
  bg.addColorStop(0, '#0d1630'); bg.addColorStop(0.55, '#070b1a'); bg.addColorStop(1, '#03040a');
  stars = [];
  for (let i = 0, n = Math.round(cols * rows / 90); i < n; i++) { const c = (Math.random() * cols) | 0, r = (Math.random() * (cy / chH)) | 0; stars.push({ k: r * cols + c, ph: Math.random() * TAU, big: Math.random() < 0.12 }); }
  flakes = [];
  for (let i = 0, n = Math.round(cols * rows / 45); i < n; i++) { const b = Math.random(); flakes.push({ x: Math.random() * W, y: Math.random() * H, v: (10 + b * 26) * fs / 10, ph: Math.random() * TAU, c: b > 0.9 ? C_STAR : b > 0.65 ? C_PLUS : C_DOT, l: 2 + ((b * 6) | 0) }); }
}
addEventListener('resize', layout);
layout();

// ---------- Fahrplan (Minuten-Takt) ----------
const CYCLE = 60, T1_START = 0, T2_START = 15, SANTA_START = 38, SANTA_DUR = 5.5, SPEED1 = 9, SPEED2 = 12;
let t0 = 0, last = 0, lastDraw = 0, steam = [], trail = [], santaManual = -99;
const tOffset = reduceMotion ? 6 : 0;

function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) { layout(); if (!ready) return; }
  if (!t0) { t0 = now; last = now; }
  if (!window.__VIDEO && now - lastDraw < 30) return;   // im Videomodus jedes Bild rechnen
  lastDraw = now;
  const dt = Math.min(0.06, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000 + tOffset, ct = t % CYCLE;
  const camX = reduceMotion ? 0 : 0.6 * Math.sin(t * TAU / 60);   // 60-s-Periode → Video loopt nahtlos
  zbuf.fill(0); cellChar.fill(0);

  const plot = (x, y, z, nx, ny, nz, ty, pl, ph, cullTunnel) => {
    const zc = z; if (zc < 2) return;
    if (cullTunnel && z > NEAR_Z - 4.6 && Math.abs(x - PORTAL_X) < PORTAL_HW + 2) return;   // im Tunnel unsichtbar
    const iz = 1 / zc, sx = cx + (x - camX) * FP * iz, sy = cy - (y - CAM_H) * FP * iz;
    if (sx < 0 || sy < 0) return;
    const col = (sx / cw) | 0, row = (sy / chH) | 0;
    if (col >= cols || row >= rows) return;
    const k = row * cols + col;
    if (iz <= zbuf[k]) return;
    zbuf[k] = iz;
    const dif = Math.max(0, nx * LX + ny * LY + nz * LZ);
    const fade = clamp(1.15 - z / 500, 0.45, 1);
    let ch, lv;
    switch (ty) {
      case T_GROUND: {
        const tw = ph > 0.975 ? 0.5 + 0.5 * Math.sin(t * 2.5 + ph * 60) : 0;
        lv = (3.6 + dif * 3.6 + ph * 1.6) * fade + tw * 3 - 0.6;
        ch = tw > 0.7 ? C_STAR : z > 120 ? (ph > 0.55 ? C_COLON : C_DOT) : ph > 0.86 ? C_HASH : ph > 0.62 ? C_STAR : ph > 0.3 ? C_COLON : C_DOT;
        if (z > 200) pl = P_FAR;
        break;
      }
      case T_ROCK: lv = 1.8 + dif * 3 + ph * 1.5; ch = ph > 0.6 ? C_PCT : ph > 0.3 ? C_COLON : C_DOT; break;
      case T_MSNOW: lv = 3.5 + dif * 5 + ph * 1.5; ch = lv > 7 ? C_HASH : lv > 5 ? C_PCT : C_STAR; pl = dif > 0.35 ? P_SNOW : P_FAR; break;
      case T_HILLSNOW: lv = 3.2 + dif * 4.5 + ph * 1.5; ch = lv > 7 ? C_HASH : lv > 5 ? C_STAR : C_COLON; break;
      case T_HILLFOREST: lv = 3 + dif * 4 + ph * 2; ch = ph > 0.5 ? C_CARET : ph > 0.2 ? C_PCT : C_STAR; if (ph > 0.82) { pl = P_WHITE; lv = 6; ch = C_STAR; } break;
      case T_FOL: { const b = clamp((0.5 + 0.5 * dif) * (0.8 + 0.35 * ph) * Math.max(fade, 0.7), 0, 0.999); lv = 2 + b * 7; ch = R_FOL[clamp((3 + b * 7) | 0, 0, 9)]; break; }
      case T_FSNOW: lv = (5 + dif * 4 + ph * 1.2) * Math.max(fade, 0.6); ch = lv > 8 ? C_AT : lv > 6.5 ? C_HASH : C_STAR; break;
      case T_TRUNK: lv = 3; ch = C_BAR; break;
      case T_STONE: lv = 2.5 + dif * 3 + ph * 2; ch = ph > 0.5 ? C_HASH : C_PCT; break;
      case T_RAIL: lv = 4 + ph * 3; ch = C_EQ; break;
      case T_TIE: lv = 2 + ph * 2; ch = C_DASH; break;
      case T_SNOWB: { const b = clamp((0.25 + 0.75 * dif) * (0.88 + 0.22 * ph), 0, 0.999); lv = 1.5 + b * 8; ch = R_SNOW[(b * R_SNOW.length) | 0]; break; }
      case T_COAL: lv = 2; ch = C_HASH; break;
      case T_CARROT: lv = 6 + dif * 3; ch = C_HASH; break;
      case T_SCARF: lv = 4 + dif * 5; ch = lv > 7 ? C_HASH : C_PCT; break;
      case T_STICK: lv = 3 + dif * 4; ch = C_BAR; break;
      case T_HAT: lv = 1.5 + dif * 4; ch = C_HASH; break;
      // Zugteile (100 + Art)
      case 100: { const b = clamp((0.35 + 0.65 * dif) * (0.85 + 0.3 * ph), 0, 0.999); lv = b * 10; ch = R_SOLID[(b * R_SOLID.length) | 0]; break; }
      case 101: lv = 7 + 1.5 * Math.sin(t * 1.3 + ph * 9) + ph; ch = lv > 8.4 ? C_AT : C_HASH; break;
      case 102: lv = 9; ch = C_AT; break;
      case 103: lv = 4 + dif * 4 + ph * 1.5; ch = lv > 7 ? C_AT : C_EQ; break;
      case 104: lv = (5 + dif * 4 + ph) * Math.max(fade, 0.7); ch = lv > 7.5 ? C_HASH : C_STAR; break;
      case 105: lv = 1.5 + ph * 1.5; ch = ph > 0.5 ? C_o : C_DOT; break;
      case 106: lv = 5 + dif * 4; ch = C_EQ; break;
      default: lv = 4; ch = C_DOT;
    }
    cellChar[k] = ch; cellCol[k] = pl * LEVELS + clamp(lv | 0, 0, 9);
  };

  // 1) Landschaft
  for (let i = 0; i < N; i++) plot(X[i], Y[i], Z[i], NX[i], NY[i], NZ[i], TYPE[i], PAL[i], PH[i], false);

  // 2) Züge
  const runTrain = (TR, R, s, inTunnel) => {
    let loco = null;
    for (const car of TR.cars) {
      const p = routeAt(R, s + car.off); if (!p) continue;
      if (!loco && car === TR.cars[0]) loco = p;
      const nxv = -p.tz, nzv = p.tx, v = car.v;
      for (let i = 0; i < v.x.length; i++) {
        const lx = v.x[i], lz = v.z[i], kind = mapT(v.t[i]);
        plot(p.x + lx * p.tx + lz * nxv, v.y[i], p.z + lx * p.tz + lz * nzv, v.nx[i] * p.tx + v.nz[i] * nxv, v.ny[i], v.nx[i] * p.tz + v.nz[i] * nzv, 100 + (v.t[i] === 'W' ? 1 : v.t[i] === 'H' ? 2 : v.t[i] === 'M' ? 3 : v.t[i] === 'S' ? 4 : v.t[i] === 'C' ? 5 : v.t[i] === 'G' ? 6 : 0), v.p[i], v.ph[i], inTunnel);
      }
    }
    if (loco) {                                                // Dampf aus dem Schornstein
      const cxw = loco.x + loco.tx * 4.8, czw = loco.z + loco.tz * 4.8;
      if (!(inTunnel && czw > NEAR_Z - 4.6)) for (let j = 0; j < 2; j++) steam.push({ x: cxw, y: 5.1, z: czw, vx: (Math.random() - 0.5) * 0.8 - loco.tx * 1.5, vy: 1.6 + Math.random(), vz: (Math.random() - 0.5) * 0.8 - loco.tz * 1.5, age: 0, max: 2.5 + Math.random() * 1.5 });
    }
  };
  const s1 = (ct - T1_START) * SPEED1, s2 = (ct - T2_START) * SPEED2;
  if (s1 > 0 && s1 < R1.len + TRAIN1.len) runTrain(TRAIN1, R1, s1, true);
  if (s2 > 0 && s2 < R2.len + TRAIN2.len) runTrain(TRAIN2, R2, s2, false);
  for (let i = steam.length - 1; i >= 0; i--) {
    const q = steam[i]; q.age += dt; if (q.age > q.max) { steam[i] = steam[steam.length - 1]; steam.pop(); continue; }
    const kk = Math.exp(-dt * 0.8); q.vx *= kk; q.vz *= kk; q.vy = q.vy * kk + 0.4 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    const f = 1 - q.age / q.max, iz = 1 / q.z, sx = cx + (q.x - camX) * FP * iz, sy = cy - (q.y - CAM_H) * FP * iz;
    // Dampfwolke wird größer: mehrere Zellen je nach Alter
    const rad = Math.max(1, Math.round((0.5 + q.age * 0.9) * FP * iz / cw * 0.5));
    for (let d = 0; d < rad; d++) {
      const ox = Math.round((Math.random() - 0.5) * 2 * d), oy = Math.round((Math.random() - 0.5) * 1.2 * d);
      const col = ((sx / cw) | 0) + ox, row = ((sy / chH) | 0) + oy; if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
      const k = row * cols + col; if (iz <= zbuf[k]) continue;
      zbuf[k] = iz; cellChar[k] = f > 0.7 ? C_AT : f > 0.45 ? C_O : f > 0.2 ? C_o : C_DOT; cellCol[k] = P_STEAM * LEVELS + clamp((3 + f * 6) | 0, 0, 9);
    }
  }

  // 3) Weihnachtsmann
  let sp = -1;
  const sct = ct - SANTA_START;
  if (sct >= 0 && sct < SANTA_DUR) sp = sct / SANTA_DUR;
  else if (t - santaManual >= 0 && t - santaManual < SANTA_DUR) sp = (t - santaManual) / SANTA_DUR;
  if (sp >= 0) drawSantaFrame(t, sp, camX);
  for (let i = trail.length - 1; i >= 0; i--) {
    const q = trail[i]; q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 6 * dt;
    if (q.life > q.max) { trail[i] = trail[trail.length - 1]; trail.pop(); continue; }
    const c = (q.x / cw) | 0, r = (q.y / chH) | 0; if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    const k = r * cols + c; if (zbuf[k] > q.iz) continue;
    const f = 1 - q.life / q.max;
    cellChar[k] = f > 0.6 ? C_STAR : f > 0.3 ? C_PLUS : C_DOT; cellCol[k] = (Math.sin(t * 9 + i) > 0.6 ? P_FLASH : P_GOLD) * LEVELS + clamp((f * 10) | 0, 0, 9);
  }

  // 4) Schneeboden lückenlos: jede freie Zelle unter dem Horizont bekommt Schnee (aus der Kamera zurückgerechnet)
  for (let r = Math.max(0, Math.ceil(cy / chH)); r < rows; r++) {
    const sy = (r + 0.5) * chH - cy; if (sy <= 0.5) continue;
    const z = CAM_H * FP / sy; if (z > FAR_Z) continue;
    const fade = clamp(1.2 - z / 450, 0.4, 1), iz = 1 / z;
    for (let c = 0; c < cols; c++) {
      const k = r * cols + c; if (cellChar[k] && zbuf[k] > iz) continue;
      const x = ((c + 0.5) * cw - cx) * z / FP + camX;
      const gx = Math.floor(x * 3), gz = Math.floor(z * 3), h = hsh(gx, gz), drift = 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07) * Math.cos(x * 0.05 - z * 0.13);
      const tw = h > 0.985 ? 0.5 + 0.5 * Math.sin(t * 2.5 + h * 80) : 0;
      const lx = (x - LAKE_X) / LAKE_RX, lz = (z - LAKE_Z) / LAKE_RZ, ld = lx * lx + lz * lz;
      if (ld < 1) {                                            // Eis: glatte, bläuliche Fläche mit Streifen und Glanzpunkten
        // Eis spiegelt: helle, glatte Fläche, ein heller Lichtschein in der Mitte, feine Streifen und Glanzpunkte
        const streak = Math.sin(z * 2.2 + x * 0.15) > 0.5, glint = h > 0.94 && Math.sin(t * 1.5 + h * 70) > 0.2;
        const sheen = Math.exp(-((x - LAKE_X - 3) ** 2) / 30) * (1 - ld);
        cellChar[k] = glint ? C_STAR : streak ? C_EQ : C_DASH;
        cellCol[k] = (glint || sheen > 0.55 ? P_WHITE : P_LAKE) * LEVELS + clamp((glint ? 9 : 5 + (1 - ld) * 1.5 + sheen * 2.2 + (streak ? 0.8 : 0)) | 0, 0, 9);
        continue;
      }
      let lv = 7.1 + drift * 1.3 + h * 0.5 - z / 260 + tw * 2 + (ld < 1.35 ? 0.8 : 0);   // verschneiter Uferrand etwas heller
      const ch = tw > 0.7 ? C_STAR : z < 70 ? C_HASH : z < 160 ? (h > 0.3 ? C_HASH : C_STAR) : z < 320 ? C_STAR : C_COLON;
      cellChar[k] = ch; cellCol[k] = P_SNOW * LEVELS + clamp(lv | 0, 0, 9);
    }
  }
  // 5) Mond oben rechts, Sterne, Schneefall
  {
    const sc = FP / DF, mx = cx + (1270 - DW / 2) * sc, my = cy + (85 - DHZ) * sc, mr = 34 * sc;
    for (let r = Math.floor((my - mr * 1.7) / chH); r <= Math.ceil((my + mr * 1.7) / chH); r++) for (let c = Math.floor((mx - mr * 1.7) / cw); c <= Math.ceil((mx + mr * 1.7) / cw); c++) {
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const k = r * cols + c; if (cellChar[k]) continue;
      const d = Math.hypot((c + 0.5) * cw - mx, (r + 0.5) * chH - my) / mr;
      if (d <= 1) { const b = Math.sqrt(1 - d * d), cr = hsh(c, r); cellChar[k] = cr < 0.16 ? C_PCT : b > 0.5 ? C_AT : b > 0.2 ? C_HASH : C_PCT; cellCol[k] = P_MOON * LEVELS + clamp((5 + b * 4 - (cr < 0.16 ? 2 : 0)) | 0, 0, 9); }
      else if (d < 1.7 && hsh(c + 7, r) < 0.35 * (1.7 - d)) { cellChar[k] = C_DOT; cellCol[k] = P_MOON * LEVELS + 1; }
    }
  }
  for (const st of stars) { if (cellChar[st.k]) continue; const tw = 0.5 + 0.5 * Math.sin(t * 1.1 + st.ph); cellChar[st.k] = st.big ? (tw > 0.5 ? C_PLUS : C_STAR) : C_DOT; cellCol[st.k] = P_STAR * LEVELS + clamp(((st.big ? 4 : 2) + tw * 5) | 0, 0, 9); }
  for (const f of flakes) {
    f.y += f.v * dt; f.x += Math.sin(t * 0.7 + f.ph) * f.v * 0.25 * dt;
    if (f.y > H) { f.y = -chH; f.x = Math.random() * W; }
    const col = (f.x / cw) | 0, row = (f.y / chH) | 0; if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
    const k = row * cols + col; if (f.l > 5 || !cellChar[k]) { cellChar[k] = f.c; cellCol[k] = P_SNOW * LEVELS + Math.min(9, f.l + 2); }
  }

  // ---------- Zeichnen ----------
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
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

function drawSantaFrame(t, p, camX) {
  // gleichmäßig weg von der Kamera → auf dem Bildschirm am Anfang schnell, am Ende langsam
  const z = 40 + p * 220, q = (1 / 40 - 1 / z) / (1 / 40 - 1 / 260), L = 9;
  const u = -160 + q * (475 + 160), v = SANTA_PATH(u) + 10 * Math.sin(q * TAU * 2.2);              // Gespann 9 m lang, wird mit der Entfernung kleiner
  const sc = FP / DF, sx = cx + (u - DW / 2) * sc + 0 * camX, sy = cy + (v - DHZ) * sc;
  const u2 = u + 4, v2 = SANTA_PATH(u2) + 10 * Math.sin((q + 4 / 635) * TAU * 2.2);
  const tiltA = Math.atan2((v2 - v), 4) * 0.8;
  const k = (L * FP / z) / 100;
  const wC = Math.ceil(112 * k / cw) + 2, hC = Math.ceil(70 * k / chH) + 2;
  if (wC < 3 || hC < 2) return;
  if (SC.width !== wC || SC.height !== hC) { SC.width = wC; SC.height = hC; } else { SX2.setTransform(1, 0, 0, 1, 0, 0); SX2.clearRect(0, 0, wC, hC); }
  SX2.setTransform(1 / cw, 0, 0, 1 / chH, wC / 2, hC / 2); SX2.rotate(tiltA); SX2.scale(k, k); SX2.translate(-50, -16);
  drawSanta(SX2, t * 11);
  const data = SX2.getImageData(0, 0, wC, hC).data;
  const c0 = Math.round(sx / cw - wC / 2), r0 = Math.round(sy / chH - hC / 2), iz = 1 / z;
  for (let r = 0; r < hC; r++) for (let c = 0; c < wC; c++) {
    const o = (r * wC + c) * 4, a = data[o + 3] / 255; if (a < 0.18) continue;
    const gc = c0 + c, gr = r0 + r; if (gc < 0 || gr < 0 || gc >= cols || gr >= rows) continue;
    const kk = gr * cols + gc; if (iz <= zbuf[kk]) continue;   // hinter den Bergen verschwindet er
    let best = 0, bd = 1e9;
    for (let j = 0; j < KEYS.length; j++) { const q = KEYS[j].rgb, d = (q[0] - data[o]) ** 2 + (q[1] - data[o + 1]) ** 2 + (q[2] - data[o + 2]) ** 2; if (d < bd) { bd = d; best = j; } }
    const key = KEYS[best];
    let ch = a < 0.45 ? C_COLON : cc(key.ch), lv = key.lv - (a < 0.45 ? 2 : 0);
    if (key.nose) lv = 7 + 2 * (0.5 + 0.5 * Math.sin(t * 6));
    zbuf[kk] = iz; cellChar[kk] = ch; cellCol[kk] = key.p * LEVELS + clamp(lv | 0, 0, 9);
  }
  const tailX = sx - 50 * k, tailY = sy + 10 * k;
  for (let i = 0; i < 2; i++) trail.push({ x: tailX + (Math.random() - 0.5) * cw * 3, y: tailY + (Math.random() - 0.5) * chH * 2, vx: -(4 + Math.random() * 10), vy: 2 + Math.random() * 6, life: 0, max: 1 + Math.random() * 1.2, iz });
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
  ctx.fillStyle = '#8390b5'; ctx.fillText('Tippen ruft den Weihnachtsmann · F für Vollbild', W / 2, H - 14);
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}

const nowT = () => (performance.now() - t0) / 1000 + tOffset;
cv.addEventListener('pointerdown', () => { if (t0 && nowT() - santaManual > SANTA_DUR) santaManual = nowT(); });
cv.addEventListener('dblclick', toggleFull);
addEventListener('keydown', e => {
  if (e.key === 'f' || e.key === 'F') toggleFull();
  else if ((e.key === ' ' || e.key === 'Enter') && t0) { e.preventDefault(); santaManual = nowT(); }
});
function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
}
async function keepAwake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', keepAwake); keepAwake();
requestAnimationFrame(frame);
})();
