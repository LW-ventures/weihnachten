// Spielzeugeisenbahn zwischen Geschenken, nach der Skizze des Nutzers:
// feste Kamera ganz tief am Boden. Rechts vorne ein großes goldenes Geschenk.
// Fahrplan: vom Baum nach links, hinter dem gelb verschnürten Geschenk in die Schleife um das grüne Geschenk,
// einmal herum, an Stelle 2 links hinaus (hinter Zelt-Geschenk und hellblauem Paket aus dem Bild) → Pause →
// bei 3 vorne von unten kurz hoch und rechts in den Baum → Pause → von vorn.
// Alles 3D-Punktwolke aus Textzeichen. ?motiv=eisenbahn. Tippen = Pfeifen, F / Doppelklick = Vollbild.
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
let seed = 25122026;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

// ---------- Farben ----------
const LEVELS = 10, COLORS = [];
const hsl = (h, s, l) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(1)}%)`;
function pal(fn) { const id = COLORS.length / LEVELS; for (let i = 0; i < LEVELS; i++) COLORS.push(fn(i / (LEVELS - 1))); return id; }
const P_GREEN  = pal(b => hsl(138 - b * 18, 50 + b * 20, 12 + b * 38));
const P_TRUNK  = pal(b => hsl(25, 45, 10 + b * 28));
const P_RED    = pal(b => hsl(355, 80, 20 + b * 44));
const P_GOLD   = pal(b => hsl(43, 92, 26 + b * 50));
const P_BLUE   = pal(b => hsl(222, 70, 22 + b * 44));
const P_LBLUE  = pal(b => hsl(196, 75, 26 + b * 46));
const P_PURPLE = pal(b => hsl(290, 60, 30 + b * 40));
const P_SILVER = pal(b => hsl(210, 18, 38 + b * 55));
const P_WARM   = pal(b => hsl(40, 100, 38 + b * 47));
const P_FLASH  = pal(b => hsl(52, 100, 70 + b * 30));
const P_WHITE  = pal(b => hsl(210, 25, 55 + b * 43));
const P_CANDY  = pal(b => hsl(354, 92, 34 + b * 28));
const P_ICE    = pal(b => hsl(200, 90, 70 + b * 26));
const P_GIFT_B = pal(b => hsl(195, 70, 20 + b * 38));
const P_GIFTG  = pal(b => hsl(140, 55, 16 + b * 34));
const P_YEL    = pal(b => hsl(52, 95, 34 + b * 44));
const P_FLOOR  = pal(b => hsl(28, 48, 8 + b * 30));
const P_TIE    = pal(b => hsl(20, 40, 9 + b * 22));
const P_IRON   = pal(b => hsl(220, 10, 10 + b * 32));
const P_LOCO   = pal(b => hsl(356, 78, 18 + b * 42));
const P_CAR    = pal(b => hsl(150, 48, 14 + b * 34));
const P_STEAM  = pal(b => hsl(215, 15, 30 + b * 62));
const P_HORSE  = pal(b => hsl(28, 50, 16 + b * 40));
const P_MANE   = pal(b => hsl(22, 40, 8 + b * 20));
const P_SADDLE = pal(b => hsl(215, 8, 20 + b * 36));

// ---------- Kamera (fest, tief am Boden) ----------
const CAM_H = 0.9, PITCH = 0.133, CP = Math.cos(PITCH), SP = Math.sin(PITCH), TX = 0.84;
// grobe Punktdichte, damit nahe und ferne Dinge gleich dicht in Zeichen erscheinen
const densAt = z => clamp(54000 / (z * z), 600, 40000) * PD;

// ---------- statische Punktwolke ----------
const T_FLOOR = 0, T_SEAM = 1, T_FOL = 4, T_TRUNK = 5, T_ORN = 6, T_TLIGHT = 7, T_GIFT = 8, T_RIBBON = 9,
      T_RAIL = 10, T_TIE = 11, T_BODY = 12, T_WIN = 13, T_HEAD = 14, T_BEAM = 15, T_WHEEL = 16, T_METAL = 17, T_COAL = 18,
      T_WOOD = 19, T_STAND = 20, T_STRING = 21;
const CULL = new Uint8Array(32); [T_GIFT, T_RIBBON, T_WOOD, T_STAND].forEach(t => CULL[t] = 1);
const aX = [], aY = [], aZ = [], aNX = [], aNY = [], aNZ = [], aT = [], aP = [], aPH = [];
function add(x, y, z, nx, ny, nz, type, p) {
  const l = Math.hypot(nx, ny, nz) || 1;
  aX.push(x); aY.push(y); aZ.push(z); aNX.push(nx / l); aNY.push(ny / l); aNZ.push(nz / l); aT.push(type); aP.push(p); aPH.push(rnd());
}
// Holzdielen (quer laufend), Dichte nimmt mit der Entfernung ab wie die Zeichengröße
for (let n = 0; n < 70000 * PD; n++) {
  const z = 0.7 * Math.pow(10 / 0.7, rnd()), x = (rnd() * 2 - 1) * z * 1.05;
  const plank = z / 0.16, f = plank % 1, row = Math.floor(plank), joint = ((x + row * 0.53) % 1.3 + 1.3) % 1.3;
  add(x, 0, z, 0, 1, 0, f < 0.06 || joint < 0.012 ? T_SEAM : T_FLOOR, P_FLOOR);
}
// Geschenk: Quader mit Schleifenband
function gift(x, z, w, d, h, rot, p, rp, opts = {}) {
  const c = Math.cos(rot), s = Math.sin(rot), dn = densAt(z) * 1.2, y0 = opts.y0 || 0;
  const faces = [[0, 1, 0, w * d], [1, 0, 0, h * d], [-1, 0, 0, h * d], [0, 0, 1, w * h], [0, 0, -1, w * h]];
  for (const [fx, fy, fz, area] of faces) {
    for (let k = 0, cnt = Math.round(area * dn); k < cnt; k++) {
      let lx = (rnd() - 0.5) * w, ly = rnd() * h, lz = (rnd() - 0.5) * d;
      if (fx) lx = fx * w / 2; if (fy) ly = h; if (fz) lz = fz * d / 2;
      const rib = Math.abs(lx - (opts.rx || 0) * w) < w * 0.06 || Math.abs(lz) < d * 0.06 || (opts.rib2 && Math.abs(lx + 0.25 * w) < w * 0.05);
      add(x + lx * c - lz * s, y0 + ly, z + lx * s + lz * c, fx * c - fz * s, fy, fx * s + fz * c, rib ? T_RIBBON : T_GIFT, rib ? rp : p);
    }
  }
}
// Pyramiden-Geschenk ("Zelt") auf flacher Schachtel
function pyramidGift(x, z, b, h, y0, p, rp) {
  const dn = densAt(z) * 1.3, apex = [x, y0 + h, z];
  const C = [[x - b, z - b], [x + b, z - b], [x + b, z + b], [x - b, z + b]];
  for (let f = 0; f < 4; f++) {
    const A = C[f], B = C[(f + 1) % 4], mx = (A[0] + B[0]) / 2 - x, mz = (A[1] + B[1]) / 2 - z, ml = Math.hypot(mx, mz);
    for (let k = 0, n = Math.round(b * 2 * Math.hypot(h, b) * 0.5 * dn); k < n; k++) {
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const px = A[0] + u * (B[0] - A[0]) + v * (apex[0] - A[0]), pz = A[1] + u * (B[1] - A[1]) + v * (apex[2] - A[1]);
      const edge = u < 0.05 || u > 0.95 - v || Math.abs(u - (1 - v) / 2) < 0.03;
      add(px, y0 + v * h, pz, mx / ml * h, b, mz / ml * h, edge ? T_RIBBON : T_GIFT, edge ? rp : p);
    }
  }
}
// ---- Szene direkt aus der Skizze: Zeichnungs-Pixel (2000 × 918) werden auf den Boden zurückgerechnet ----
const DW = 1000, DH = 459, DF = DW / TX;                       // Bildmitte und Brennweite der Zeichnung
function floorAt(u, v) {                                       // Zeichnungspunkt → Bodenpunkt [x, z, Abstand]
  const px = (u - DW) / DF, py = (DH - v) / DF, dy = -SP + py * CP, t = CAM_H / -dy;
  return [t * px, t * (CP + py * SP), t];
}
const szAt = (pxLen, t) => pxLen / DF * t;                     // Pixelmaß in Weltmaß beim Abstand t
const DEG = Math.PI / 180;
const fl = (u, v) => { const r = floorAt(u, v); return [r[0], r[1]]; };

// ---------- Gleisnetz (aus der Skizze) ----------
function spline(pts, step) {                                 // Catmull-Rom, gleichmäßig abgetastet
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
// Schleife: Ellipse durch die äußersten Punkte der gezeichneten Schleife
const LL_ = fl(488, 622), LR_ = fl(1180, 650), LT_ = fl(900, 488), LB_ = fl(850, 805);
const LC = [(LL_[0] + LR_[0]) / 2, (LT_[1] + LB_[1]) / 2], LRX = (LR_[0] - LL_[0]) / 2, LRZ = (LT_[1] - LB_[1]) / 2;
const loopPt = a => [LC[0] + LRX * Math.cos(a), LC[1] + LRZ * Math.sin(a)];
const angOf = p => Math.atan2((p[1] - LC[1]) / LRZ, (p[0] - LC[0]) / LRX);
const aJ = angOf(fl(1150, 742)), aE0 = angOf(fl(486, 612));
const aE = aE0 > aJ ? aE0 - TAU : aE0;                          // Ausfahrt liegt "vor" der Einfahrt (Fahrt mit fallendem Winkel)
const J = loopPt(aJ), E = loopPt(aE);
const segA = spline([fl(2300, 512), fl(1860, 518), fl(1700, 525), fl(1460, 545), fl(1300, 598), fl(1235, 665), J], 0.01);
const segLoop = []; for (let a = aJ; a >= aE - TAU; a -= 0.005) segLoop.push(loopPt(a));   // einmal ganz herum, dann bis Stelle 2
const segExit = spline([E, fl(420, 598), fl(330, 580), fl(200, 580), fl(120, 585), fl(-400, 592)], 0.01);
const seg3 = spline([fl(1470, 1250), fl(1505, 1000), fl(1512, 915), fl(1540, 780), fl(1600, 706), fl(1700, 676), fl(1860, 668), fl(2400, 664)], 0.01);
const loopAll = []; for (let a = 0; a <= TAU + 0.01; a += 0.005) loopAll.push(loopPt(a));
function makeRoute(pts) {
  const xs = new Float32Array(pts.length), zs = new Float32Array(pts.length), ss = new Float32Array(pts.length);
  for (let i = 0; i < pts.length; i++) { xs[i] = pts[i][0]; zs[i] = pts[i][1]; if (i) ss[i] = ss[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]); }
  return { xs, zs, ss, len: ss[pts.length - 1] };
}
const ROUTE1 = makeRoute([...segA, ...segLoop, ...segExit]), ROUTE2 = makeRoute(seg3);
function routeAt(R, s) {
  if (s < 0 || s > R.len) return null;
  let lo = 0, hi = R.ss.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.ss[m] < s) lo = m; else hi = m; }
  const f = (s - R.ss[lo]) / (R.ss[hi] - R.ss[lo] || 1);
  const tx = R.xs[hi] - R.xs[lo], tz = R.zs[hi] - R.zs[lo], tl = Math.hypot(tx, tz) || 1;
  return { x: R.xs[lo] + tx * f, z: R.zs[lo] + tz * f, tx: tx / tl, tz: tz / tl };
}

// ---------- Geschenke: erst planen, dann vom Gleis freischieben, dann erzeugen ----------
const GIFTS = [];
function giftD(u, v, wpx, hpx, dF, rot, p, rp, opts = {}) {     // Mitte unten vorn (u, v), Maße in Zeichnungs-Pixeln
  const [x, z, t] = floorAt(u, v), w = szAt(wpx, t), h = szAt(hpx, t), d = w * dF;
  const g = { x, z: z + d / 2, w, d, h, rot, p, rp, opts, kids: [] };
  GIFTS.push(g); return g;
}
giftD(60, 765, 240, 320, 1.0, 0.25, P_LBLUE, P_BLUE);           // großes hellblaues Paket links vorn
giftD(145, 697, 52, 92, 1.0, 0.2, P_RED, P_GOLD);              // kleines rotes daneben
const flat = giftD(340, 776, 230, 30, 0.6, 0.12, P_BLUE, P_GOLD); // flache blaue Schachtel + rotes Zelt darauf
{ const t = floorAt(360, 776)[2]; flat.kids.push({ type: 'pyr', dx: 0.02, dz: 0, b: szAt(72, t), h: szAt(165, t), y0: flat.h, p: P_RED, rp: P_GOLD }); }
giftD(305, 487, 262, 222, 0.7, -0.3, P_GIFTG, P_RED);          // grünes Paket hinten links
giftD(715, 652, 175, 288, 0.9, 0.08, P_RED, P_RED, { rx: 0.15 });   // hohes rotes Paket an der Schleife
giftD(860, 738, 400, 240, 0.42, 0.05, P_GIFTG, P_RED, { rib2: true });   // großes grünes Geschenk in der Schleife
const back = giftD(1140, 482, 300, 168, 0.7, -0.08, P_RED, P_RED, { rib2: true });   // großes rotes hinten rechts
{ const t = floorAt(1066, 482)[2], w = szAt(116, t); back.kids.push({ type: 'box', dx: -back.w * 0.22, dz: -back.d * 0.1, w, d: w * 0.9, h: szAt(62, t), y0: back.h, rot: 0.15, p: P_GIFTG, rp: P_GIFTG }); }
giftD(1352, 797, 222, 288, 0.9, 0.1, P_RED, P_YEL);            // rotes mit gelbem Band
giftD(1725, 602, 160, 75, 0.6, -0.15, P_RED, P_RED);           // flaches rotes rechts
giftD(1640, 834, 118, 96, 0.9, 0.12, P_RED, P_RED);            // vorne rechts: rot
giftD(1782, 843, 178, 116, 0.8, -0.08, P_BLUE, P_BLUE);        // vorne rechts: blau
const big = giftD(1880, 900, 300, 420, 0.9, -0.2, P_GOLD, P_RED, { rib2: true });   // großes goldenes Geschenk rechts vorn (statt Baum)

// Kollision: Abstand Gleispunkt ↔ Grundfläche eines Geschenks (negativ = innen)
const CLEAR = 0.16;                                             // halbe Zugbreite + Schwellenüberstand + Luft
function rectDist(px, pz, g) {
  const c = Math.cos(g.rot), s = Math.sin(g.rot), dx = px - g.x, dz = pz - g.z;
  const lx = dx * c + dz * s, lz = -dx * s + dz * c, qx = Math.abs(lx) - g.w / 2, qz = Math.abs(lz) - g.d / 2;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}
const TRACK_PTS = [...segA, ...loopAll, ...segExit, ...seg3];
for (const g of GIFTS) {
  for (let it = 0; it < 80; it++) {
    let worst = 1e9, wp = null;
    for (const p of TRACK_PTS) { const d = rectDist(p[0], p[1], g); if (d < worst) { worst = d; wp = p; } }
    if (worst >= CLEAR) break;
    let dx = g.x - wp[0], dz = g.z - wp[1], l = Math.hypot(dx, dz) || 1;
    g.x += dx / l * (CLEAR - worst + 0.01); g.z += dz / l * (CLEAR - worst + 0.01);
  }
}
for (const g of GIFTS) {
  gift(g.x, g.z, g.w, g.d, g.h, g.rot, g.p, g.rp, g.opts);
  for (const k of g.kids) {
    if (k.type === 'pyr') pyramidGift(g.x + k.dx, g.z + k.dz, k.b, k.h, k.y0, k.p, k.rp);
    else gift(g.x + k.dx, g.z + k.dz, k.w, k.d, k.h, k.rot, k.p, k.rp, { y0: k.y0 });
  }
}

// ---------- Schaukelpferd wie in der Skizze (Seitenansicht, Kopf links oben) ----------
{
  const [hx, hz, ht] = floorAt(705, 405), S = szAt(295, ht) / 1.2;   // Modellhöhe ca. 1,2
  const dn = densAt(hz) * 3 * S * S, rotH = 0.12, cr = Math.cos(rotH), sr = Math.sin(rotH);
  const P = (lx, ly, lz, nx, ny, nz, t, p) => add(hx + (lx * cr - lz * sr) * S, ly * S, hz + (lx * sr + lz * cr) * S, nx * cr - nz * sr, ny, nx * sr + nz * cr, t, p);
  // Ellipsoid (gedreht um z um Winkel ang)
  const ell = (cx, cy, rx, ry, rz, ang, t, p, keep) => {
    const ca = Math.cos(ang), sa = Math.sin(ang), area = 4 * Math.PI * Math.pow((Math.pow(rx * ry, 1.6) + Math.pow(rx * rz, 1.6) + Math.pow(ry * rz, 1.6)) / 3, 1 / 1.6);
    for (let k = 0, n = Math.round(area * dn); k < n; k++) {
      const v = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - v * v), ux = q * Math.cos(a), uy = v, uz = q * Math.sin(a);
      if (keep && !keep(ux, uy, uz)) continue;
      const x = ux * rx, y = uy * ry, nx = ux / rx, ny = uy / ry;
      P(cx + x * ca - y * sa, cy + x * sa + y * ca, uz * rz, nx * ca - ny * sa, nx * sa + ny * ca, uz / rz, t, p);
    }
  };
  // Röhre von A nach B mit Radien r0 → r1 (für Hals, Beine, Schweif)
  const tube = (x0, y0, z0, x1, y1, z1, r0, r1, t, p) => {
    const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    const px = -uy, py = ux;                                   // Senkrechte in der x/y-Ebene
    for (let k = 0, n = Math.round(TAU * Math.max(r0, r1) * L * dn); k < n; k++) {
      const s = rnd(), a = rnd() * TAU, r = r0 + (r1 - r0) * s, c = Math.cos(a), sn = Math.sin(a);
      P(x0 + (x1 - x0) * s + px * c * r, y0 + (y1 - y0) * s + py * c * r, z0 + (z1 - z0) * s + sn * r, px * c, py * c, sn, t, p);
    }
  };
  ell(0.05, 0.66, 0.4, 0.15, 0.13, 0.04, T_WOOD, P_HORSE);              // Rumpf
  ell(-0.27, 0.7, 0.16, 0.14, 0.12, 0.3, T_WOOD, P_HORSE);              // Brust
  tube(-0.3, 0.74, 0, -0.43, 1.0, 0, 0.1, 0.075, T_WOOD, P_HORSE);      // Hals, steil nach oben
  ell(-0.5, 1.03, 0.1, 0.085, 0.075, 0.6, T_WOOD, P_HORSE);             // Hinterkopf
  tube(-0.5, 1.03, 0, -0.66, 0.92, 0, 0.07, 0.05, T_WOOD, P_HORSE);     // Maul nach unten vorn
  for (const zs of [-0.04, 0.04]) tube(-0.45, 1.09, zs, -0.43, 1.18, zs, 0.022, 0.008, T_WOOD, P_HORSE);   // Ohren
  for (let k = 0, n = Math.round(0.35 * 0.06 * dn * 6); k < n; k++) {  // Mähne entlang des Halses
    const s = rnd(), x = -0.27 - s * 0.2, y = 0.8 + s * 0.3;
    P(x + 0.05 + rnd() * 0.04, y + rnd() * 0.04, (rnd() - 0.5) * 0.06, 0.7, 0.6, 0, T_WOOD, P_MANE);
  }
  for (const [zs, sx, ex] of [[-0.075, -0.2, -0.46], [0.075, -0.22, -0.4], [-0.075, 0.28, 0.52], [0.075, 0.26, 0.46]])   // Beine gespreizt
    tube(sx, 0.58, zs, ex, 0.17, zs, 0.042, 0.03, T_WOOD, P_HORSE);
  tube(0.42, 0.72, 0, 0.55, 0.45, 0, 0.05, 0.03, T_WOOD, P_MANE);       // Schweif, hängend
  tube(0.55, 0.45, 0, 0.6, 0.35, 0, 0.03, 0.015, T_WOOD, P_MANE);
  ell(0.04, 0.78, 0.16, 0.05, 0.15, 0, T_WOOD, P_SADDLE, (ux, uy) => uy > 0.1);   // Sattel (grau)
  for (const zs of [-0.13, 0.13]) tube(0.04, 0.78, zs, 0.04, 0.6, zs, 0.012, 0.012, T_WOOD, P_SADDLE);   // Sattelgurt
  // zwei lange Kufen, an den Enden hochgebogen, plus Querstreben
  for (const zs of [-0.12, 0.12]) {
    for (let k = 0, n = Math.round(1.7 * 0.09 * dn * 2.5); k < n; k++) {
      const u = rnd() * 2 - 1, x = u * 0.82, yb = 0.05 + 0.2 * u * u + 0.12 * Math.pow(Math.abs(u), 6);
      const side = rnd(), top = side < 0.4;
      P(x, yb + (top ? 0.05 : rnd() * 0.05), zs + (top ? (rnd() - 0.5) * 0.04 : (rnd() < 0.5 ? -0.02 : 0.02)), top ? -u * 0.3 : 0, top ? 1 : 0.2, top ? 0 : (rnd() < 0.5 ? -1 : 1), T_WOOD, P_HORSE);
    }
  }
  for (const xb of [-0.46, 0.0, 0.46]) tube(xb, 0.05 + 0.2 * (xb / 0.82) ** 2 + 0.03, -0.12, xb, 0.05 + 0.2 * (xb / 0.82) ** 2 + 0.03, 0.12, 0.018, 0.018, T_WOOD, P_HORSE);
}

const TS = 1.4, GAUGE = 0.05 * TS;
function layRails(pts) {
  const R = makeRoute(pts);
  for (let s = 0; s < R.len; s += 0.006) {
    const p = routeAt(R, s); if (!p) continue;
    const nx = -p.tz, nz = p.tx, step = clamp(0.004 * p.z, 0.003, 0.02) / PD;
    if ((s / step | 0) !== ((s - 0.006) / step | 0) || p.z < 3)
      for (const side of [-1, 1]) {
        const ox = p.x + nx * GAUGE * side, oz = p.z + nz * GAUGE * side;
        add(ox, 0.026 * TS, oz, 0, 1, 0, T_RAIL, P_SILVER);
        add(ox + nx * 0.008 * side, 0.016 * TS, oz + nz * 0.008 * side, nx * side, 0.3, nz * side, T_RAIL, P_SILVER);
      }
  }
  for (let s = 0; s < R.len; s += 0.055 * TS) {
    const p = routeAt(R, s); if (!p) continue;
    const nx = -p.tz, nz = p.tx, n = Math.round(0.16 * TS * 0.03 * TS * densAt(Math.max(0.5, p.z)) * 1.6);
    for (let k = 0; k < n; k++) {
      const l = (rnd() - 0.5) * 0.16 * TS, w = (rnd() - 0.5) * 0.026 * TS;
      add(p.x + nx * l + p.tx * w, 0.012 * TS, p.z + nz * l + p.tz * w, 0, 1, 0, T_TIE, P_TIE);
    }
  }
}
const fullLoop = []; for (let a = 0; a <= 360; a += 0.3) fullLoop.push(loopPt(a * DEG));
layRails(segA); layRails(fullLoop); layRails(segExit); layRails(seg3);

const N = aX.length;
const X = Float32Array.from(aX), Y = Float32Array.from(aY), Z = Float32Array.from(aZ);
const NX = Float32Array.from(aNX), NY = Float32Array.from(aNY), NZ = Float32Array.from(aNZ);
const TYPE = Uint8Array.from(aT), PAL = Uint8Array.from(aP), PH = Float32Array.from(aPH);

// ---------- Zug (lokale Koordinaten: x = Fahrtrichtung, y = oben, z = seitlich; Maßstab TS) ----------
const bX = [], bY = [], bZ = [], bNX = [], bNY = [], bNZ = [], bT = [], bP = [], bPH = [], bV = [], bW = [];
const wheels = [];                                          // {cx, cy, r}
let curV = 0;
const DT = 90000 * PD / (TS * TS);                          // Punkte pro Flächeneinheit am Zug (er fährt auch ganz nah vorbei)
function tp(x, y, z, nx, ny, nz, type, p, w = -1) {
  const l = Math.hypot(nx, ny, nz) || 1;
  bX.push(x); bY.push(y); bZ.push(z); bNX.push(nx / l); bNY.push(ny / l); bNZ.push(nz / l); bT.push(type); bP.push(p); bPH.push(rnd()); bV.push(curV); bW.push(w);
}
function boxT(x0, x1, y0, y1, z0, z1, type, p, faces = 'xXzZy', cls) {
  const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
  const face = (area, fn) => { const n = Math.max(8, Math.round(area * DT)); for (let k = 0; k < n; k++) fn(rnd(), rnd()); };
  const put = (x, y, z, nx, ny, nz) => { const c = cls ? cls(x, y, z, nx, ny, nz) : null; tp(x, y, z, nx, ny, nz, c ? c[0] : type, c ? c[1] : p); };
  if (faces.includes('x')) face(sy * sz, (a, b) => put(x0, y0 + a * sy, z0 + b * sz, -1, 0, 0));
  if (faces.includes('X')) face(sy * sz, (a, b) => put(x1, y0 + a * sy, z0 + b * sz, 1, 0, 0));
  if (faces.includes('z')) face(sy * sx, (a, b) => put(x0 + b * sx, y0 + a * sy, z0, 0, 0, -1));
  if (faces.includes('Z')) face(sy * sx, (a, b) => put(x0 + b * sx, y0 + a * sy, z1, 0, 0, 1));
  if (faces.includes('y')) face(sx * sz, (a, b) => put(x0 + a * sx, y1, z0 + b * sz, 0, 1, 0));
}
function cylX(x0, x1, cy, r, type, p, cls) {
  const n = Math.round(TAU * r * (x1 - x0) * DT);
  for (let k = 0; k < n; k++) {
    const a = rnd() * TAU, x = x0 + rnd() * (x1 - x0), c = cls ? cls(x, a) : null;
    tp(x, cy + Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a), Math.sin(a), c ? c[0] : type, c ? c[1] : p);
  }
}
function cylY(x, z, y0, y1, r0, r1, type, p) {
  const n = Math.round(TAU * Math.max(r0, r1) * (y1 - y0) * DT * 1.3);
  for (let k = 0; k < n; k++) { const a = rnd() * TAU, v = rnd(), r = r0 + (r1 - r0) * v; tp(x + Math.cos(a) * r, y0 + v * (y1 - y0), z + Math.sin(a) * r, Math.cos(a), 0.2, Math.sin(a), type, p); }
}
function wheel(cx, cy, r, side) {
  const w = wheels.length; wheels.push({ cx, cy, r });
  const n = Math.round(Math.PI * r * r * DT * 2.2), z = side * 0.07;
  for (let k = 0; k < n; k++) {
    const rr = r * Math.sqrt(rnd()), a = rnd() * TAU;
    const spoke = Math.abs(((a / TAU * 8) % 1) - 0.5) > 0.38 || rr < r * 0.25;
    const rim = rr > r * 0.78;
    if (!rim && !spoke) continue;
    tp(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z, 0, 0, side, rim ? T_WHEEL : T_METAL, rim ? P_LOCO : P_SILVER, w);
  }
}
// Lok
curV = 0;
const BOILER_Y = 0.115, BOILER_R = 0.052;
cylX(-0.04, 0.2, BOILER_Y, BOILER_R, T_BODY, P_LOCO, (x) => Math.abs(x - 0.02) < 0.006 || Math.abs(x - 0.12) < 0.006 ? [T_METAL, P_GOLD] : null);
for (let k = 0; k < 2500 * PD; k++) { const r = BOILER_R * Math.sqrt(rnd()), a = rnd() * TAU; tp(0.2, BOILER_Y + Math.cos(a) * r, Math.sin(a) * r, 1, 0, 0, r < 0.012 ? T_HEAD : T_BODY, r < 0.012 ? P_FLASH : P_IRON); }
cylY(0.16, 0, BOILER_Y + 0.04, 0.215, 0.018, 0.026, T_BODY, P_IRON);
for (let k = 0; k < 1200 * PD; k++) { const v = rnd() * 2 - 1, a = rnd() * TAU; if (v < 0) continue; const q = Math.sqrt(1 - v * v); tp(0.07 + q * Math.cos(a) * 0.026, BOILER_Y + 0.045 + v * 0.026, q * Math.sin(a) * 0.026, q * Math.cos(a), v, q * Math.sin(a), T_METAL, P_GOLD); }
const cabWin = (x, y, z, nx, ny, nz) => nz !== 0 && y > 0.12 && y < 0.18 && x > -0.145 && x < -0.06 ? [T_WIN, P_WARM] : null;
boxT(-0.16, -0.04, 0.045, 0.2, -0.066, 0.066, T_BODY, P_LOCO, 'xXzZ', cabWin);
boxT(-0.175, -0.03, 0.2, 0.215, -0.076, 0.076, T_BODY, P_IRON, 'xXzZy');
boxT(-0.17, 0.215, 0.025, 0.048, -0.06, 0.06, T_BODY, P_IRON, 'xXzZ');
for (let k = 0; k < 1500 * PD; k++) {
  const u = rnd(), v = rnd(), side = rnd() < 0.5 ? -1 : 1;
  tp(0.215 + u * 0.045, 0.01 + v * 0.038 * (1 - u * 0.7), side * (0.06 - u * 0.045) * (0.3 + v * 0.7), 0.7, 0.3, side * 0.5, T_METAL, P_SILVER);
}
for (const side of [-1, 1]) { wheel(-0.1, 0.036, 0.034, side); wheel(-0.02, 0.036, 0.034, side); wheel(0.06, 0.036, 0.034, side); wheel(0.16, 0.024, 0.022, side); }
for (let k = 0; k < 900 * PD; k++) {
  const d = 0.25 + Math.pow(rnd(), 0.8) * 0.3, w = (rnd() - 0.5) * 2 * (0.025 + (d - 0.25) * 0.3);
  tp(d, 0.03, w, 0, 1, 0, T_BEAM, P_WARM);
}
// Tender
curV = 1;
boxT(-0.1, 0.1, 0.045, 0.16, -0.064, 0.064, T_BODY, P_LOCO, 'xXzZ', (x, y) => y > 0.145 ? [T_METAL, P_GOLD] : null);
for (let k = 0; k < 3500 * PD; k++) { const x = (rnd() - 0.5) * 0.18, z = (rnd() - 0.5) * 0.12; tp(x, 0.16 + 0.02 * (1 - Math.abs(x) / 0.09) * rnd(), z, 0, 1, 0, T_COAL, P_IRON); }
boxT(-0.1, 0.1, 0.025, 0.045, -0.055, 0.055, T_BODY, P_IRON, 'zZ');
for (const side of [-1, 1]) { wheel(-0.055, 0.024, 0.022, side); wheel(0.055, 0.024, 0.022, side); }
// Personenwagen
curV = 2;
const carWin = (x, y, z, nx) => nx === 0 && y > 0.1 && y < 0.165 && ((x + 0.15) % 0.06 + 0.06) % 0.06 > 0.016 && Math.abs(x) < 0.125 ? [T_WIN, P_WARM] : null;
boxT(-0.15, 0.15, 0.045, 0.19, -0.064, 0.064, T_BODY, P_CAR, 'xXzZ', carWin);
for (let k = 0; k < 6000 * PD; k++) { const x = (rnd() - 0.5) * 0.32, a = (rnd() - 0.5) * 2.2; tp(x, 0.19 + Math.cos(a) * 0.02, Math.sin(a) * 0.072, 0, Math.cos(a), Math.sin(a), T_BODY, P_IRON); }
boxT(-0.15, 0.15, 0.025, 0.045, -0.055, 0.055, T_BODY, P_IRON, 'zZ');
for (const side of [-1, 1]) { wheel(-0.1, 0.024, 0.022, side); wheel(0.1, 0.024, 0.022, side); }
// offener Wagen mit Geschenken
curV = 3;
boxT(-0.13, 0.13, 0.045, 0.12, -0.064, 0.064, T_BODY, P_CAR, 'xXzZ', (x, y) => y > 0.108 ? [T_METAL, P_GOLD] : null);
boxT(-0.13, 0.13, 0.025, 0.045, -0.055, 0.055, T_BODY, P_IRON, 'zZ');
[[-0.07, 0.04, 0.07, P_RED], [0.04, -0.02, 0.06, P_GIFT_B], [0.06, 0.03, 0.05, P_GOLD], [-0.04, -0.03, 0.05, P_PURPLE]].forEach(([gx, gz, gs, p]) => {
  boxT(gx - gs / 2, gx + gs / 2, 0.08, 0.08 + gs * 1.1, gz - gs / 2, gz + gs / 2, T_BODY, p, 'xXzZy', (x, y, z) => Math.abs(x - gx) < gs * 0.1 || Math.abs(z - gz) < gs * 0.1 ? [T_METAL, P_GOLD] : null);
});
for (const side of [-1, 1]) { wheel(-0.085, 0.024, 0.022, side); wheel(0.085, 0.024, 0.022, side); }

const TN = bX.length;
const LX = Float32Array.from(bX), LYa = Float32Array.from(bY), LZ = Float32Array.from(bZ);
const LNX = Float32Array.from(bNX), LNY = Float32Array.from(bNY), LNZ = Float32Array.from(bNZ);
const LT = Uint8Array.from(bT), LP = Uint8Array.from(bP), LPH = Float32Array.from(bPH), LV = Uint8Array.from(bV), LW = Int16Array.from(bW);
const VEH_OFF = [0, -0.29, -0.6, -0.92].map(o => o * TS);
const TRAIN_LEN = 0.92 * TS + 0.4 * TS;

// ---------- Zeichen ----------
const code = s => [...s].map(c => c.charCodeAt(0));
const CH = []; for (let i = 0; i < 128; i++) CH.push(String.fromCharCode(i));
const C_STAR = 42, C_PLUS = 43, C_AT = 64, C_HASH = 35, C_DOT = 46, C_COLON = 58, C_DASH = 45, C_EQ = 61, C_o = 111, C_O = 79, C_BAR = 124;
const R_FOL = code('.,:;=+*#%@'), R_TRUNK = code(':|#H'), R_ORN = code('.oO0'), R_GIFT = code(':=+#%'), R_SOLID = code('.:-=+*#%'), R_FLOOR = code('.,:;=+'),
      TEXT_RAMP = code('#@%&$8B');
// Licht von links oben, leicht von vorn (Kameraseite)
const LLn = Math.hypot(-0.45, 0.75, -0.5), LLX = -0.45 / LLn, LLY = 0.75 / LLn, LLZ = -0.5 / LLn;

// ---------- Layout ----------
let W, H, dpr, FP, cx, cy, fs, cw, chH, cols, rows, zbuf, cellChar, cellCol, bg, gridFont, ready = false;
let nameCells = [], tcw, tch, titleFont, titleY, titleH, subY, subSize, bokeh = [];
const T_NAME = 2.5, NAME_DUR = 1.1, T_SUB = T_NAME + (NAME ? NAME_DUR + 0.3 : 0), SUB_DT = 0.05;

function layout() {
  if (innerWidth < 20 || innerHeight < 20) { ready = false; return; }
  ready = true;
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  FP = Math.min((W / 2) / TX, (H / 2) / (DH / DF));        // Brennweite: Bildausschnitt wie in der Skizze
  cx = W / 2; cy = H * 0.5;
  fs = clamp(Math.min(W, H * 1.78) / 165, 5, 10.5); if (FEIN) fs = Math.max(4, fs * 2 / 3);
  gridFont = `${fs}px ${FONT}`; ctx.font = gridFont; cw = ctx.measureText('M').width; chH = fs;
  cols = Math.ceil(W / cw); rows = Math.ceil(H / chH);
  zbuf = new Float32Array(cols * rows); cellChar = new Uint8Array(cols * rows); cellCol = new Uint16Array(cols * rows);

  // Name oben links ins Dunkel über dem Boden, Absender darunter
  ctx.font = TITLE_FONT(100);
  const full = NAME ? NAME + '!' : '';
  const nSize = NAME ? Math.min(W * 0.5 / (ctx.measureText(full).width / 100), H * 0.08) : 0;
  titleH = NAME ? nSize * 1.05 : 0;
  subSize = SUBTITLE ? Math.max(12, Math.min(20, W / (Math.max(10, SUBTITLE.length) * 0.6) * 0.5)) : 0;
  titleY = H * 0.05; subY = titleY + titleH + subSize * 0.4;
  nameCells = [];
  const tfs = Math.max(5, fs * 0.9); tcw = cw * 0.9; tch = tfs * 0.85; titleFont = `${tfs}px ${FONT}`;
  if (NAME) {
    const mc = document.createElement('canvas'); mc.width = Math.ceil(W); mc.height = Math.ceil(titleH);
    const mx = mc.getContext('2d'); mx.textAlign = 'left'; mx.textBaseline = 'middle'; mx.fillStyle = '#fff'; mx.font = TITLE_FONT(nSize);
    mx.fillText(full, W * 0.05, titleH / 2);
    const md = mx.getImageData(0, 0, mc.width, mc.height).data;
    const tcols = Math.floor(W / tcw), trows = Math.floor(titleH / tch);
    let tr = 7;
    for (let r = 0; r < trows; r++) for (let c = 0; c < tcols; c++) {
      if (md[(Math.floor((r + 0.5) * tch) * mc.width + Math.floor((c + 0.5) * tcw)) * 4 + 3] <= 85) continue;
      tr = (Math.imul(tr, 1664525) + 1013904223) >>> 0; const ph = tr / 4294967296;
      nameCells.push({ x: c * tcw, y: titleY + r * tch, c, r, ph, birth: T_NAME + (c / tcols) * NAME_DUR * 1.6 + ph * NAME_DUR * 0.2 });
    }
  }
  bg = ctx.createRadialGradient(W * 0.7, H * 0.25, 0, W * 0.7, H * 0.25, Math.max(W, H) * 0.9);
  bg.addColorStop(0, '#16100f'); bg.addColorStop(0.55, '#09070c'); bg.addColorStop(1, '#030306');
  bokeh = [];
  const pals = [P_WARM, P_RED, P_GOLD, P_BLUE];
  for (let i = 0, n = Math.round(cols * rows / 300); i < n; i++) {
    const c = (Math.random() * cols) | 0, r = (Math.random() * rows * 0.45) | 0;
    bokeh.push({ k: r * cols + c, ph: Math.random() * TAU, p: pals[i % pals.length] });
  }
}
addEventListener('resize', layout);
layout();

// ---------- Fahrplan ----------
const SPEED = 0.55, PAUSE = 3.2;
let phase = 0, trainS = -0.3, pauseT = 0, boost = 0, steam = [], emitAcc = 0, lastLoco = null;
function chimneyWorld() { const p = lastLoco; return [p.x + p.tx * 0.16 * TS, 0.225 * TS, p.z + p.tz * 0.16 * TS]; }
function whistle() {
  boost = Math.min(1.2, boost + 0.8);
  if (!lastLoco) return;
  const p = chimneyWorld();
  for (let i = 0; i < 50; i++) steam.push({ x: p[0], y: p[1], z: p[2], vx: (Math.random() - 0.5) * 0.2, vy: 0.2 + Math.random() * 0.25, vz: (Math.random() - 0.5) * 0.2, age: 0, max: 2.2 + Math.random() * 1.2 });
}

// ---------- Animation ----------
let t0 = 0, last = 0, lastDraw = 0;
const tOffset = reduceMotion ? 6 : 0;

function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) { layout(); if (!ready) return; }
  if (!t0) { t0 = now; last = now; }
  if (now - lastDraw < 30) return;
  lastDraw = now;
  const dt = Math.min(0.06, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000 + tOffset;
  // Kamera atmet ganz leicht (zeigt die Tiefe)
  const camX = reduceMotion ? 0 : 0.04 * Math.sin(t * 0.11), camY = CAM_H + (reduceMotion ? 0 : 0.015 * Math.sin(t * 0.07)), camZ = 0;
  zbuf.fill(0); cellChar.fill(0);

  // Fahrplan weiterschalten
  boost *= Math.exp(-dt * 0.5);
  const route = phase === 0 || phase === 1 ? ROUTE1 : ROUTE2;
  if (phase === 0 || phase === 2) {
    trainS += (SPEED + boost * 0.4) * (reduceMotion ? 0.5 : 1) * dt;
    if (trainS > route.len + TRAIN_LEN) { phase = (phase + 1) % 4; pauseT = 0; }
  } else {
    pauseT += dt;
    if (pauseT > PAUSE) { phase = (phase + 1) % 4; trainS = -0.3; }
  }

  function plot(x, y, z, nx, ny, nz, ty, pl, ph, cull) {
    const rx = x - camX, ry = y - camY, rz = z - camZ;
    const zc = -ry * SP + rz * CP; if (zc < 0.12) return;
    const yc = ry * CP + rz * SP, iz = 1 / zc;
    const sx = cx + rx * FP * iz, sy = cy - yc * FP * iz;
    if (sx < 0 || sy < 0) return;
    const col = (sx / cw) | 0, row = (sy / chH) | 0;
    if (col >= cols || row >= rows) return;
    const k = row * cols + col;
    if (iz <= zbuf[k]) return;
    if (cull && (nx * -rx + ny * -ry + nz * -rz) < 0) return;
    zbuf[k] = iz;
    const dif = Math.max(0, nx * LLX + ny * LLY + nz * LLZ);
    let ch, lv;
    switch (ty) {
      case T_FLOOR: case T_SEAM: {
        const fall = clamp(1.25 - z / 9, 0, 1) * clamp(1.3 - Math.abs(x) / (z * 1.1 + 0.5), 0.3, 1);
        const b = clamp((0.3 + 0.7 * fall) * (0.8 + 0.35 * ph), 0, 0.999);
        if (ty === T_SEAM) { ch = C_DASH; lv = 1 + b * 3; } else { ch = R_FLOOR[(b * R_FLOOR.length) | 0]; lv = 1.2 + b * 7; }
        break;
      }
      case T_FOL: { const b = clamp((0.3 + 0.7 * dif) * (0.7 + 0.5 * ph), 0, 0.999); lv = 1.5 + b * 7.5; ch = R_FOL[(b * 10) | 0]; break; }
      case T_TRUNK: { const b = clamp(0.25 + 0.75 * dif, 0, 0.999); lv = b * 9; ch = R_TRUNK[(b * 4) | 0]; break; }
      case T_STAND: { const b = clamp(0.25 + 0.75 * dif, 0, 0.999); lv = 1 + b * 5; ch = ph > 0.5 ? C_HASH : cc('%'); break; }
      case T_ORN: {
        const sp = Math.pow(Math.max(0, nx * 0.15 + ny * 0.6 - nz * 0.78), 30);
        if (sp > 0.5) { ch = C_AT; pl = P_WHITE; lv = 9; } else { const b = clamp(0.2 + 0.8 * dif, 0, 0.999); lv = b * 10; ch = R_ORN[(b * 4) | 0]; }
        break;
      }
      case T_STRING: lv = 4; ch = C_BAR; break;
      case T_TLIGHT: { const tw = 0.5 + 0.5 * Math.sin(t * (2 + ph * 3) + ph * 20); lv = 5 + tw * 4; ch = tw > 0.45 ? C_STAR : C_PLUS; break; }
      case T_GIFT: case T_RIBBON: case T_WOOD: { const b = clamp((0.2 + 0.8 * dif) * (0.88 + 0.24 * ph), 0, 0.999); lv = b * 10; ch = R_GIFT[(b * 5) | 0]; break; }
      case T_RAIL: lv = 3 + dif * 4 + (ph > 0.85 ? 2 : 0); ch = ph > 0.7 ? C_EQ : C_DASH; break;
      case T_TIE: { const b = clamp((0.3 + 0.7 * dif) * (0.8 + 0.3 * ph), 0, 0.999); lv = b * 8; ch = R_GIFT[(b * 5) | 0]; break; }
      case T_BODY: case T_COAL: {
        const b = clamp((0.42 + 0.58 * dif) * (0.85 + 0.3 * ph), 0, 0.999); lv = b * 10; ch = ty === T_COAL ? (ph > 0.5 ? C_o : C_DOT) : R_SOLID[(b * R_SOLID.length) | 0];
        if (ty === T_BODY && dif > 0.88 && ph > 0.8) { ch = C_AT; pl = P_WHITE; lv = 8; }
        break;
      }
      case T_METAL: lv = 4 + dif * 5; ch = lv > 7.5 ? C_AT : lv > 6 ? C_HASH : C_EQ; break;
      case T_WHEEL: { const b = clamp(0.5 + 0.5 * dif, 0, 0.999); lv = b * 9; ch = C_O; break; }
      case T_WIN: lv = 7 + 1.5 * Math.sin(t * 1.3 + ph * 9) + ph; ch = lv > 8.4 ? C_AT : C_HASH; break;
      case T_HEAD: lv = 9; ch = C_AT; break;
      case T_BEAM: lv = 2 + ph * 2.5; ch = ph > 0.75 ? C_COLON : C_DOT; break;
      default: lv = 4; ch = C_DOT;
    }
    cellChar[k] = ch; cellCol[k] = pl * LEVELS + clamp(lv | 0, 0, 9);
  }

  // 1) statische Szene
  for (let i = 0; i < N; i++) plot(X[i], Y[i], Z[i], NX[i], NY[i], NZ[i], TYPE[i], PAL[i], PH[i], CULL[TYPE[i]]);

  // 2) Zug
  lastLoco = null;
  if (phase === 0 || phase === 2) {
    const veh = VEH_OFF.map(o => routeAt(route, trainS + o));
    lastLoco = veh[0];
    for (let i = 0; i < TN; i++) {
      const v = veh[LV[i]]; if (!v) continue;
      const nxv = -v.tz, nzv = v.tx;
      let lx = LX[i], ly = LYa[i];
      const wi = LW[i];
      if (wi >= 0) {
        const w = wheels[wi], r = trainS / (w.r * TS), c = Math.cos(-r), s2 = Math.sin(-r), dx = lx - w.cx, dy = ly - w.cy;
        lx = w.cx + dx * c - dy * s2; ly = w.cy + dx * s2 + dy * c;
      }
      const lz = LZ[i] * TS, lnx = LNX[i], lnz = LNZ[i]; lx *= TS; ly *= TS;
      plot(v.x + lx * v.tx + lz * nxv, ly, v.z + lx * v.tz + lz * nzv, lnx * v.tx + lnz * nxv, LNY[i], lnx * v.tz + lnz * nzv, LT[i], LP[i], LPH[i], false);
    }
    // Dampf ausstoßen, solange die Lok auf der Strecke ist
    if (lastLoco) {
      emitAcc += dt;
      const rate = 0.12 / (1 + boost);
      while (emitAcc > rate) {
        emitAcc -= rate;
        const p = chimneyWorld();
        for (let j = 0; j < 3; j++) steam.push({ x: p[0], y: p[1], z: p[2], vx: (Math.random() - 0.5) * 0.1, vy: 0.2 + Math.random() * 0.1, vz: (Math.random() - 0.5) * 0.1, age: 0, max: 2 + Math.random() * 1.2 });
      }
    }
  }
  for (let i = steam.length - 1; i >= 0; i--) {
    const q = steam[i]; q.age += dt;
    if (q.age > q.max) { steam[i] = steam[steam.length - 1]; steam.pop(); continue; }
    const k = Math.exp(-dt * 1.1); q.vx *= k; q.vz *= k; q.vy = q.vy * k + 0.02 * dt;
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    const rx = q.x - camX, ry = q.y - camY, rz = q.z;
    const zc = -ry * SP + rz * CP; if (zc < 0.12) continue;
    const iz = 1 / zc, sx = cx + rx * FP * iz, sy = cy - (ry * CP + rz * SP) * FP * iz;
    const col = (sx / cw) | 0, row = (sy / chH) | 0;
    if (sx < 0 || sy < 0 || col >= cols || row >= rows) continue;
    const kk = row * cols + col; if (iz <= zbuf[kk]) continue;
    const f = 1 - q.age / q.max;
    zbuf[kk] = iz; cellChar[kk] = f > 0.75 ? C_AT : f > 0.5 ? C_O : f > 0.25 ? C_o : C_DOT; cellCol[kk] = P_STEAM * LEVELS + clamp((3 + f * 6.5) | 0, 0, 9);
  }

  // 3) unscharfe Lichter im dunklen Zimmer
  for (const b of bokeh) {
    if (cellChar[b.k]) continue;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.8 + b.ph);
    if (tw < 0.25) continue;
    cellChar[b.k] = tw > 0.85 ? C_PLUS : C_DOT; cellCol[b.k] = b.p * LEVELS + clamp((tw * 3) | 0, 0, 9);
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
  drawName(t);
  drawTyped(t, SUBTITLE, subSize, subY, T_SUB, SUB_DT);
  drawHint(t);
}
const cc = s => s.charCodeAt(0);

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
  const w = ctx.measureText('M').width, x0 = W * 0.05;
  ctx.shadowColor = 'rgba(255,190,120,0.4)'; ctx.shadowBlur = size * 0.45;
  for (let i = 0, m = Math.min(n, str.length); i < m; i++) { ctx.fillStyle = t - (tStart + i * step) < 0.18 ? '#fffbe8' : '#e8d9c4'; ctx.fillText(str[i], x0 + i * w, y); }
  ctx.shadowBlur = 0;
}
function drawHint(t) {
  if (TV) return;
  const a = clamp((t - 4) / 1.5, 0, 1) * clamp((15 - t) / 2, 0, 1); if (a <= 0) return;
  ctx.globalAlpha = a * 0.75; ctx.font = `${Math.max(12, Math.min(16, W / 34))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#a3948a'; ctx.fillText('Tippen lässt die Lok pfeifen · F für Vollbild', W / 2, H - 14);
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}

cv.addEventListener('pointerdown', whistle);
cv.addEventListener('dblclick', toggleFull);
addEventListener('keydown', e => {
  if (e.key === 'f' || e.key === 'F') toggleFull();
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); whistle(); }
});
function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
}
async function keepAwake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', keepAwake); keepAwake();
requestAnimationFrame(frame);
})();
