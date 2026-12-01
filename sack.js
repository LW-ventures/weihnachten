// Geschenkesack als 3D-Punktwolke aus Textzeichen (gleiche Technik wie der Baum): ein roter Samtsack mit Fellrand und
// goldener Kordel, aus dem drei Geschenke schauen. Er dreht sich langsam, atmet leicht; etwa alle 11 Sekunden (oder beim
// Tippen) wackelt er, und ein oder zwei Geschenke hüpfen ein Stück heraus und fallen zurück. Karte mit Namen darunter.
// Wird von index.html geladen (?motiv=sack).
(() => {
'use strict';
const CFG = window.KUGEL || {};
const NAME = CFG.name || '', FROM = CFG.from || '', STYLE = CFG.style || 'zucker', PLURAL = !!CFG.plural;
const FEIN = !!CFG.fein, PD = FEIN ? 2.25 : 1;
const SUBTITLE = FROM ? `${PLURAL ? 'wünschen' : 'wünscht'} ${FROM}` : '';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const FONT = '"Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace';
const TITLE_FONT = px => `900 ${px}px "Arial Black", "Segoe UI Black", Impact, "Helvetica Neue", system-ui, sans-serif`;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let seed = 2412;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

// ---------- Farben ----------
const LEVELS = 10, COLORS = [];
const hsl = (h, s, l) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(1)}%)`;
function pal(fn) { const id = COLORS.length / LEVELS; for (let i = 0; i < LEVELS; i++) COLORS.push(fn(i / (LEVELS - 1))); return id; }
const P_SNOW   = pal(b => hsl(212, 32, 26 + b * 66));
const P_WHITE  = pal(b => hsl(210, 25, 55 + b * 43));
const P_COAL   = pal(b => hsl(220, 10, 10 + b * 26));
const P_CARROT = pal(b => hsl(24, 95, 30 + b * 36));
const P_RED    = pal(b => hsl(355, 80, 22 + b * 44));
const P_GREEN  = pal(b => hsl(140, 55, 16 + b * 36));
const P_STICK  = pal(b => hsl(25, 45, 12 + b * 28));
const P_GOLD   = pal(b => hsl(43, 92, 26 + b * 50));
const P_FLASH  = pal(b => hsl(52, 100, 70 + b * 30));
const P_TEXT   = pal(b => hsl(44 - b * 4, 95, 30 + b * 52));
const P_CANDY  = pal(b => hsl(354, 92, 34 + b * 28));
const P_SACK   = pal(b => hsl(354, 62, 13 + b * 38));
const P_BLUE   = pal(b => hsl(212, 75, 24 + b * 44));
const P_ICE    = pal(b => hsl(200, 90, 70 + b * 26));

// ---------- Punktwolke ----------
// Teile: 0 Boden, 1 Sack (mit Kordel), 2–4 die drei Geschenke (können einzeln hüpfen)
const T_SACK = 0, T_GROUND = 1, T_ROPE = 2, T_GIFT = 3, T_RIB = 4, T_INNER = 5, T_FUR = 6;
const aX = [], aY = [], aZ = [], aNX = [], aNY = [], aNZ = [], aT = [], aP = [], aPH = [], aB = [], aPart = [];
function add(x, y, z, nx, ny, nz, type, p, birth, part) {
  const l = Math.hypot(nx, ny, nz) || 1;
  aX.push(x); aY.push(y); aZ.push(z); aNX.push(nx / l); aNY.push(ny / l); aNZ.push(nz / l);
  aT.push(type); aP.push(p); aPH.push(rnd()); aB.push(birth); aPart.push(part);
}
const SH = 1.45;                                            // Höhe des Sacks
function sackR(u, a) {                                      // Radius in relativer Höhe u (0 unten … 1 Öffnung) mit Stofffalten
  let r;
  if (u < 0.14) { const q = (0.14 - u) / 0.14; r = 0.64 * Math.sqrt(Math.max(0, 1 - q * q)); }
  else if (u < 0.42) r = 0.64 + 0.03 * Math.sin((u - 0.14) / 0.28 * Math.PI);
  else if (u < 0.82) { const c = Math.cos((u - 0.42) / 0.4 * Math.PI / 2); r = 0.3 + 0.34 * c * c; }
  else r = 0.3 + (u - 0.82) / 0.18 * 0.08;
  return r * (1 + (0.025 + 0.08 * Math.max(0, u - 0.45)) * Math.sin(a * 7 + u * 5));
}
for (let k = 0; k < 30000 * PD; k++) {                     // Sackstoff mit Fellrand oben
  const u = Math.pow(rnd(), 0.9) * 0.95, a = rnd() * TAU, r = sackR(u, a);
  const dr = (sackR(Math.min(1, u + 0.01), a) - sackR(Math.max(0, u - 0.01), a)) / (0.02 * SH);
  const fur = false;
  add(Math.cos(a) * r * (fur ? 1.04 : 1), u * SH, Math.sin(a) * r * (fur ? 1.04 : 1), Math.cos(a), -dr + (fur ? 0.3 : 0), Math.sin(a), fur ? T_FUR : T_SACK, fur ? P_WHITE : P_SACK, 0.4 + u * 1.4, 1);
}
for (let k = 0; k < 4500 * PD; k++) {                      // dunkle Innenseite (sieht man durch die Öffnung)
  const u = 0.75 + rnd() * 0.22, a = rnd() * TAU, r = sackR(u, a) - 0.02;
  add(Math.cos(a) * r, u * SH, Math.sin(a) * r, -Math.cos(a), 0.2, -Math.sin(a), T_INNER, P_SACK, 1.8, 1);
}
for (let k = 0; k < 7000 * PD; k++) {                      // Fellwulst am Rand der Öffnung
  const a = rnd() * TAU, b = rnd() * TAU, R = sackR(0.97, a) + 0.03, rr = 0.075 * (0.9 + 0.2 * rnd());
  add(Math.cos(a) * (R + Math.cos(b) * rr), 0.97 * SH + Math.sin(b) * rr, Math.sin(a) * (R + Math.cos(b) * rr), Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b), T_FUR, P_WHITE, 2.0, 1);
}
const ROPE_Y = 0.8 * SH;
for (let k = 0; k < 3500 * PD; k++) {                      // goldene Kordel um den Hals
  const a = rnd() * TAU, b = rnd() * TAU, R = sackR(0.8, a) + 0.035;
  add(Math.cos(a) * (R + Math.cos(b) * 0.03), ROPE_Y + Math.sin(b) * 0.03, Math.sin(a) * (R + Math.cos(b) * 0.03), Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b), T_ROPE, P_GOLD, 2.0, 1);
}
{                                                           // Schleife vorne mit zwei Enden
  const fz = sackR(0.8, Math.PI / 2) + 0.06;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 500 * PD; k++) { const a = rnd() * TAU; add(side * (0.075 + Math.cos(a) * 0.065), ROPE_Y + 0.02 + Math.sin(a) * 0.045, fz + 0.01, 0, 0, 1, T_ROPE, P_GOLD, 2.1, 1); }
    for (let k = 0; k < 300 * PD; k++) { const u = rnd(); add(side * (0.02 + u * 0.06), ROPE_Y - u * 0.25, fz + 0.015 + u * 0.02, 0, 0, 1, T_ROPE, P_GOLD, 2.15, 1); }
  }
}
// Geschenke, die oben herausschauen (Mitte, Maße, Drehung, Farbe)
const GIFT_DEF = [
  { c: [-0.11, SH + 0.1, 0.05], w: 0.32, h: 0.32, d: 0.3, rot: 0.35, p: P_GREEN },
  { c: [0.13, SH + 0.17, -0.03], w: 0.22, h: 0.44, d: 0.22, rot: -0.3, p: P_BLUE },
  { c: [0.0, SH + 0.05, -0.15], w: 0.25, h: 0.2, d: 0.25, rot: 0.9, p: P_RED },
];
GIFT_DEF.forEach((g, gi) => {
  const c = Math.cos(g.rot), sn = Math.sin(g.rot), birth = 2.4 + gi * 0.3;
  const faces = [[0, 1, 0, g.w * g.d], [1, 0, 0, g.h * g.d], [-1, 0, 0, g.h * g.d], [0, 0, 1, g.w * g.h], [0, 0, -1, g.w * g.h], [0, -1, 0, g.w * g.d]];
  for (const [fx, fy, fz, area] of faces) for (let k = 0, n = Math.round(area * 26000 * PD); k < n; k++) {
    let lx = (rnd() - 0.5) * g.w, ly = (rnd() - 0.5) * g.h, lz = (rnd() - 0.5) * g.d;
    if (fx) lx = fx * g.w / 2; if (fy) ly = fy * g.h / 2; if (fz) lz = fz * g.d / 2;
    const rib = Math.abs(lx) < g.w * 0.07 || Math.abs(lz) < g.d * 0.07;
    add(g.c[0] + lx * c - lz * sn, g.c[1] + ly, g.c[2] + lx * sn + lz * c, fx * c - fz * sn, fy, fx * sn + fz * c, rib ? T_RIB : T_GIFT, rib ? P_GOLD : g.p, birth, 2 + gi);
  }
  for (let k = 0; k < 400 * PD; k++) {                     // Schleife oben drauf
    const a = rnd() * TAU, r = 0.05 * Math.abs(Math.sin(a * 2)) + 0.01;
    add(g.c[0] + Math.cos(a) * r, g.c[1] + g.h / 2 + 0.02 + Math.abs(Math.sin(a * 2)) * 0.03, g.c[2] + Math.sin(a) * r, Math.cos(a), 1, Math.sin(a), T_RIB, P_GOLD, birth + 0.2, 2 + gi);
  }
});
// Zwei Geschenke neben dem Sack auf dem Schnee (stehen still)
function box(cx, cz, w, h, d, rot, pal, ribPal, birth) {
  const c = Math.cos(rot), sn = Math.sin(rot), cy = 0.03 + h / 2;
  const faces = [[0, 1, 0, w * d], [1, 0, 0, h * d], [-1, 0, 0, h * d], [0, 0, 1, w * h], [0, 0, -1, w * h]];
  for (const [fx, fy, fz, area] of faces) for (let k = 0, n = Math.round(area * 26000 * PD); k < n; k++) {
    let lx = (rnd() - 0.5) * w, ly = (rnd() - 0.5) * h, lz = (rnd() - 0.5) * d;
    if (fx) lx = fx * w / 2; if (fy) ly = fy * h / 2; if (fz) lz = fz * d / 2;
    const rib = Math.abs(lx) < w * 0.07 || Math.abs(lz) < d * 0.07;
    add(cx + lx * c - lz * sn, cy + ly, cz + lx * sn + lz * c, fx * c - fz * sn, fy, fx * sn + fz * c, rib ? T_RIB : T_GIFT, rib ? ribPal : pal, birth, 0);
  }
  for (let k = 0; k < 400 * PD; k++) {
    const a = rnd() * TAU, r = 0.05 * Math.abs(Math.sin(a * 2)) + 0.01;
    add(cx + Math.cos(a) * r, cy + h / 2 + 0.02 + Math.abs(Math.sin(a * 2)) * 0.03, cz + Math.sin(a) * r, Math.cos(a), 1, Math.sin(a), T_RIB, ribPal, birth + 0.2, 0);
  }
}
box(0.9, 0.3, 0.34, 0.3, 0.34, 0.5, P_BLUE, P_GOLD, 1.2);
box(0.62, 0.78, 0.24, 0.2, 0.24, -0.3, P_GOLD, P_RED, 1.4);
box(-0.4, 0.9, 0.2, 0.26, 0.2, 0.8, P_GREEN, P_RED, 1.6);
// Zuckerstange, an den Sack gelehnt: rot-weiß gestreifter Stab mit Haken oben
{
  const A = -2.2, ca = Math.cos(A), sa = Math.sin(A);              // Richtung, in der sie steht
  const P0 = [1.02, 0.03], P1 = [0.5, 1.02], R = 0.036, HK = 0.11;  // Fuß und oberes Ende (Radius, Höhe)
  const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), dir = [(P1[0] - P0[0]) / L, (P1[1] - P0[1]) / L];
  const pts = [];                                                     // Mittellinie in (Radius, Höhe)
  for (let i = 0; i <= 60; i++) { const u = i / 60; pts.push([P0[0] + dir[0] * L * u, P0[1] + dir[1] * L * u]); }
  const nrm = [-dir[1], dir[0]];                                      // zeigt zum Sack hin
  const C = [P1[0] - nrm[0] * HK, P1[1] - nrm[1] * HK];       // Mittelpunkt des Hakens liegt außen
  const a0 = Math.atan2(P1[1] - C[1], P1[0] - C[0]);
  for (let i = 1; i <= 30; i++) { const a = a0 - Math.PI * i / 30; pts.push([C[0] + Math.cos(a) * HK, C[1] + Math.sin(a) * HK]); }
  let acc = 0; const lens = [0]; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(acc); }
  for (let k = 0; k < 5000 * PD; k++) {
    const i = (rnd() * (pts.length - 1)) | 0, f = rnd(), p = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
    const tx = pts[i + 1][0] - pts[i][0], ty = pts[i + 1][1] - pts[i][1], tl = Math.hypot(tx, ty), n1 = [-ty / tl, tx / tl];
    const b = rnd() * TAU, ox = n1[0] * Math.cos(b) * R, oy = n1[1] * Math.cos(b) * R, side = Math.sin(b) * R;
    const rr = p[0] + ox, h = p[1] + oy, along = lens[i] + f * (lens[i + 1] - lens[i]);
    const stripe = ((along * 9 + b / TAU) % 1 + 1) % 1 < 0.5;
    add(ca * rr - sa * side, h, sa * rr + ca * side, ca * n1[0] * Math.cos(b) - sa * Math.sin(b), n1[1] * Math.cos(b), sa * n1[0] * Math.cos(b) + ca * Math.sin(b), T_GIFT, stripe ? P_CANDY : P_WHITE, 1.0 + along * 0.6, 0);
  }
}
// Boden: kleiner Schneehügel
for (let n = 0; n < 13000 * PD; n++) {
  const r = 1.3 * Math.sqrt(rnd()), a = rnd() * TAU, y = 0.05 * (1 - (r / 1.3) * (r / 1.3));
  add(r * Math.cos(a), y, r * Math.sin(a), 0, 1, 0, T_GROUND, P_SNOW, 0.05 + r * 0.3, 0);
}

const N = aX.length;
const X = Float32Array.from(aX), Y = Float32Array.from(aY), Z = Float32Array.from(aZ);
const NX = Float32Array.from(aNX), NY = Float32Array.from(aNY), NZ = Float32Array.from(aNZ);
const TYPE = Uint8Array.from(aT), PAL = Uint8Array.from(aP), PH = Float32Array.from(aPH), BIRTH = Float32Array.from(aB), PART = Uint8Array.from(aPart);

// ---------- Zeichen ----------
const code = s => [...s].map(c => c.charCodeAt(0));
const CH = []; for (let i = 0; i < 128; i++) CH.push(String.fromCharCode(i));
const C_STAR = 42, C_PLUS = 43, C_AT = 64, C_HASH = 35, C_DOT = 46, C_COLON = 58;
const R_SNOW = code('.:-=+*#%@'), R_SCARF = code(':=+#%'), R_STICK = code(':|/#'), TEXT_RAMP = code('#@%&$8B');
const LL = Math.hypot(-0.5, 0.6, 0.65), LX = -0.5 / LL, LY = 0.6 / LL, LZ = 0.65 / LL;
const HLn = Math.hypot(LX, LY, LZ + 1), HX = LX / HLn, HY = LY / HLn, HZ = (LZ + 1) / HLn;
const TILT = 0.2, CT = Math.cos(TILT), ST = Math.sin(TILT), D = 5.5, YMID = 0.95;

// ---------- Layout ----------
let W, H, dpr, s, cx, cy, fs, cw, chH, cols, rows, zbuf, cellChar, cellCol, bg, gridFont, ready = false;
let textCells = [], tcw, tch, titleFont, titleY, titleH, subY, subSize, flakes = [];
const T_TITLE = 4.6, TITLE_DUR = 1.3, T_NAME = T_TITLE + TITLE_DUR + 0.15, NAME_DUR = NAME ? 1.1 : 0;
const T_SUB = T_NAME + NAME_DUR + 0.2, SUB_DT = 0.05;

function layout() {
  if (innerWidth < 20 || innerHeight < 20) { ready = false; return; }
  ready = true;
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Überschrift wie beim Baum: "Frohe Weihnachten," (Gold) + "Name!" (gewählte Farbe)
  ctx.font = TITLE_FONT(100);
  const wOf = str => ctx.measureText(str).width / 100;
  const comma = NAME ? ',' : '', narrow = W < 640, lines = [];
  let big;
  if (narrow) { big = Math.min(W * 0.92 / wOf('Weihnachten' + comma), H * 0.075); lines.push({ text: 'Frohe', size: big * 0.74, kind: 0 }, { text: 'Weihnachten' + comma, size: big, kind: 0 }); }
  else { big = Math.min(W * 0.8 / wOf('Frohe Weihnachten' + comma), H * 0.1); lines.push({ text: 'Frohe Weihnachten' + comma, size: big, kind: 0 }); }
  if (NAME) lines.push({ text: NAME + '!', size: Math.min(big * 0.78, W * 0.85 / wOf(NAME + '!')), kind: 1 });
  let yAcc = 0; for (const l of lines) { l.h = l.size * 1.02; l.y0 = yAcc; yAcc += l.h; }
  titleH = yAcc;
  subSize = SUBTITLE ? Math.max(12, Math.min(22, W / (Math.max(10, SUBTITLE.length) * 0.6) * 0.8)) : 0;
  const block = titleH + (SUBTITLE ? subSize * 2.2 : 0), margin = H * 0.03, gap = H * 0.015, hint = 26;
  const EXT = 2.9;                                        // Szene: hüpfende Geschenke bis Bodenrand
  s = Math.min((H - 2 * margin - hint - block - gap) / EXT, W / 2.7);
  const content = EXT * s + gap + block, top = Math.max(margin, (H - hint - content) / 2);
  cx = W / 2; cy = top + 1.6 * s;
  titleY = top + EXT * s + gap; subY = titleY + titleH + subSize * 0.6;
  fs = clamp(s / 28, 5, 13); if (FEIN) fs = Math.max(4, fs * 2 / 3);
  gridFont = `${fs}px ${FONT}`; ctx.font = gridFont; cw = ctx.measureText('M').width; chH = fs;
  cols = Math.ceil(W / cw); rows = Math.ceil(H / chH);
  zbuf = new Float32Array(cols * rows); cellChar = new Uint8Array(cols * rows); cellCol = new Uint16Array(cols * rows);
  // Überschrift abtasten
  const tfs = fs * 0.8; tcw = cw * 0.8; tch = tfs * 0.82; titleFont = `${tfs}px ${FONT}`;
  const mc = document.createElement('canvas'); mc.width = Math.ceil(W); mc.height = Math.ceil(titleH);
  const mx = mc.getContext('2d'); mx.textAlign = 'center'; mx.textBaseline = 'middle'; mx.fillStyle = '#fff';
  for (const l of lines) { mx.font = TITLE_FONT(l.size); mx.fillText(l.text, W / 2, l.y0 + l.h / 2); }
  const md = mx.getImageData(0, 0, mc.width, mc.height).data;
  const tcols = Math.floor(W / tcw), trows = Math.floor(titleH / tch), xOff = (W - tcols * tcw) / 2;
  textCells = [];
  let tr = 3;
  for (let r = 0; r < trows; r++) {
    const pyc = (r + 0.5) * tch, l = lines.find(q => pyc >= q.y0 && pyc < q.y0 + q.h) || lines[lines.length - 1];
    for (let c = 0; c < tcols; c++) {
      if (md[(Math.floor(pyc) * mc.width + Math.floor(xOff + (c + 0.5) * tcw)) * 4 + 3] <= 85) continue;
      tr = (Math.imul(tr, 1664525) + 1013904223) >>> 0; const ph = tr / 4294967296;
      const t0_ = l.kind ? T_NAME : T_TITLE, dur = l.kind ? NAME_DUR : TITLE_DUR;
      textCells.push({ x: xOff + c * tcw, y: titleY + r * tch, c, r, ph, kind: l.kind, birth: t0_ + (c / tcols) * dur * 0.8 + ph * dur * 0.2 });
    }
  }
  bg = ctx.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.35, Math.max(W, H) * 0.8);
  bg.addColorStop(0, '#0d1630'); bg.addColorStop(0.55, '#070b1a'); bg.addColorStop(1, '#03040a');
  flakes = [];
  for (let i = 0, nf = Math.round(cols * rows / 30); i < nf; i++) {
    const big = Math.random();
    flakes.push({ x: Math.random() * W, y: Math.random() * H, v: (12 + big * 30) * fs / 10, ph: Math.random() * TAU, c: big > 0.9 ? C_STAR : big > 0.68 ? C_PLUS : C_DOT, l: 2 + ((big * 6) | 0) });
  }
}
addEventListener('resize', layout);
layout();

// ---------- Wackeln und Hüpfen ----------
let hopT = -99, nextHop = 8, hopN = 0, popSet = [1], sparks = [];
function startHop(t) {
  if (t - hopT < 1.6) return;
  hopT = t; nextHop = t + 11; hopN++;
  popSet = hopN % 3 === 0 ? [0, 2] : [hopN % 3 === 1 ? 1 : 0];   // mal eins, mal zwei Geschenke
}
const ease = x => Math.sin(Math.PI * clamp(x, 0, 1));
function sackState(t, ht) {                                 // seitliches Wackeln, Stauchen, Hüpfen der Geschenke
  const on = ht >= 0 && ht < 1.6;
  const sway = on ? 0.075 * Math.exp(-ht * 2.6) * Math.sin(ht * 24) : 0;
  let sq = 1 + 0.012 * Math.sin(t * 2.1);                   // leichtes Atmen
  if (on) sq -= 0.09 * ease(ht / 0.18) + 0.07 * ease((ht - 0.9) / 0.2);
  const gifts = GIFT_DEF.map((g, i) => {
    let off = 0, spin = 0;
    if (on && popSet.includes(i)) { const f = clamp((ht - 0.2 - popSet.indexOf(i) * 0.12) / 0.72, 0, 1); off = 0.55 * 4 * f * (1 - f); spin = TAU * 0.5 * f * (i === 1 ? -1 : 1); }
    else if (on) off = 0.025 * Math.abs(Math.sin(ht * 30)) * Math.exp(-ht * 3);
    else if (Math.sin(t * 0.9 + i * 2) > 0.93) off = 0.018 * Math.abs(Math.sin(t * 18));   // ab und zu ein kleines Ruckeln
    return { off, spin };
  });
  return { sway, sq, gifts };
}

// ---------- Animation ----------
let t0 = 0, last = 0, lastDraw = 0;
const tOffset = reduceMotion ? 6 : 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) { layout(); if (!ready) return; }
  if (!t0) { t0 = now; last = now; }
  if (now - lastDraw < 28) return;
  lastDraw = now;
  const dt = Math.min(0.06, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000 + tOffset;
  if (t > nextHop && !reduceMotion) startHop(t);
  const ht = t - hopT;
  const ang = -0.5 + t * (reduceMotion ? 0.12 : 0.32), ca = Math.cos(ang), sa = Math.sin(ang);
  zbuf.fill(0); cellChar.fill(0);
  const st = sackState(t, ht);
  // Glitzer, wenn ein Geschenk herausspringt
  if (ht > 0.2 && ht < 0.2 + dt + 0.001) for (const i of popSet) { const g = GIFT_DEF[i].c; for (let k = 0; k < 40; k++) { const a = Math.random() * TAU, v = 0.3 + Math.random() * 0.5; sparks.push({ x: g[0], y: g[1] + 0.1, z: g[2], vx: Math.cos(a) * v, vy: 0.5 + Math.random() * 0.8, vz: Math.sin(a) * v, age: 0, max: 0.8 + Math.random() * 0.6 }); } }

  const plot = (x, y, z, nx, ny, nz, ty, pl, ph, age) => {
    const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, yy = y - YMID;
    const y2 = yy * CT - z1 * ST, z2 = yy * ST + z1 * CT, p = D / (D - z2);
    const col = ((cx + x1 * s * p) / cw) | 0, row = ((cy - y2 * s * p) / chH) | 0;
    if (col < 0 || col >= cols || row < 0 || row >= rows) return;
    const k = row * cols + col;
    if (p <= zbuf[k]) return;
    zbuf[k] = p;
    if (age < 0.3) { cellChar[k] = C_STAR; cellCol[k] = P_FLASH * LEVELS + clamp((9 - age * 30) | 0, 0, 9); return; }
    const nx1 = nx * ca + nz * sa, nz1 = -nx * sa + nz * ca, ny2 = ny * CT - nz1 * ST, nz2 = ny * ST + nz1 * CT;
    const dif = Math.max(0, nx1 * LX + ny2 * LY + nz2 * LZ);
    let ch, lv;
    switch (ty) {
      case T_SACK: { const spec = Math.pow(Math.max(0, nx1 * HX + ny2 * HY + nz2 * HZ), 10); const b = clamp((0.22 + 0.78 * dif) * (0.85 + 0.3 * ph) + spec * 0.25, 0, 0.999); lv = 1.2 + b * 8.3; ch = R_SCARF[(b * R_SCARF.length) | 0]; break; }
      case T_INNER: lv = 1; ch = C_COLON; break;
      case T_FUR: { const b = clamp(0.35 + 0.65 * dif, 0, 0.999); lv = 3 + b * 6; ch = b > 0.55 ? C_AT : cc('o'); break; }
      case T_ROPE: case T_RIB: { const spec = Math.pow(Math.max(0, nx1 * HX + ny2 * HY + nz2 * HZ), 20); lv = 4 + dif * 4 + spec * 3; ch = spec > 0.5 ? C_AT : cc('='); break; }
      case T_GIFT: { const b = clamp((0.2 + 0.8 * dif) * (0.88 + 0.24 * ph), 0, 0.999); lv = b * 10; ch = R_SCARF[(b * R_SCARF.length) | 0]; break; }
      case T_GROUND: { const tw = ph > 0.97 ? 0.5 + 0.5 * Math.sin(t * 3 + ph * 50) : 0; lv = 2 + ph * 3 + tw * 4; ch = tw > 0.7 ? C_STAR : ph > 0.75 ? C_STAR : ph > 0.45 ? C_COLON : C_DOT; break; }
      default: lv = 4; ch = C_DOT;
    }
    cellChar[k] = ch; cellCol[k] = pl * LEVELS + clamp(lv | 0, 0, 9);
  };

  for (let i = 0; i < N; i++) {
    const age = t - BIRTH[i]; if (age < 0) continue;
    const part = PART[i];
    let x = X[i], y = Y[i], z = Z[i], nx = NX[i], nz = NZ[i];
    if (part === 1) {                                       // Sack: oben stärker ausgelenkt, beim Stauchen etwas breiter
      const u = y / SH, bulge = 1 + (1 - st.sq) * 0.9 * Math.sin(Math.PI * clamp(u, 0, 1));
      x = x * bulge + st.sway * u * u; z *= bulge; y *= st.sq;
    } else if (part >= 2) {                                 // Geschenk: reitet auf der Sacköffnung mit und hüpft
      const g = GIFT_DEF[part - 2], gs = st.gifts[part - 2], cx0 = g.c[0], cz0 = g.c[2];
      if (gs.spin) { const c = Math.cos(gs.spin), sn = Math.sin(gs.spin), dx = x - cx0, dz = z - cz0; x = cx0 + dx * c + dz * sn; z = cz0 - dx * sn + dz * c; const n0 = nx; nx = n0 * c + nz * sn; nz = -n0 * sn + nz * c; }
      x += st.sway; y = y - g.c[1] + g.c[1] * st.sq + gs.off;
    }
    plot(x, y, z, nx, NY[i], nz, TYPE[i], PAL[i], PH[i], age);
  }
  // Glitzer
  for (let i = sparks.length - 1; i >= 0; i--) {
    const q = sparks[i]; q.age += dt; if (q.age > q.max) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
    q.vy -= 1.4 * dt; q.x += q.vx * dt; q.y = Math.max(0.03, q.y + q.vy * dt); q.z += q.vz * dt;
    const f = 1 - q.age / q.max;
    const x1 = q.x * ca + q.z * sa, z1 = -q.x * sa + q.z * ca, yy = q.y - YMID, y2 = yy * CT - z1 * ST, z2 = yy * ST + z1 * CT, p = D / (D - z2);
    const col = ((cx + x1 * s * p) / cw) | 0, row = ((cy - y2 * s * p) / chH) | 0;
    if (col >= 0 && col < cols && row >= 0 && row < rows) { const k = row * cols + col; if (p > zbuf[k]) { zbuf[k] = p; cellChar[k] = f > 0.55 ? C_STAR : f > 0.25 ? C_PLUS : C_DOT; cellCol[k] = (Math.sin(t * 9 + i) > 0.6 ? P_FLASH : P_GOLD) * LEVELS + clamp((f * 10) | 0, 0, 9); } }
  }
  // Schneefall (wie beim Baum)
  for (const f of flakes) {
    f.y += f.v * dt; f.x += Math.sin(t * 0.7 + f.ph) * f.v * 0.25 * dt;
    if (f.y > H) { f.y = -chH; f.x = Math.random() * W; }
    const col = (f.x / cw) | 0, row = (f.y / chH) | 0;
    if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
    const k = row * cols + col;
    if (!cellChar[k]) { cellChar[k] = f.c; cellCol[k] = P_SNOW * LEVELS + f.l; }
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
  drawTitle(t);
  drawTyped(t, SUBTITLE, subSize, subY, T_SUB, SUB_DT);
  drawHint(t);
}
const cc = s => s.charCodeAt(0);

function drawTitle(t) {
  ctx.font = titleFont; ctx.textBaseline = 'top';
  let cur = -1;
  for (const c of textCells) {
    const age = t - c.birth; if (age < 0) continue;
    let ch, ci;
    if (age < 0.35) { ch = age < 0.15 ? C_AT : C_STAR; ci = P_FLASH * LEVELS + clamp((10 - age * 20) | 0, 0, 9); }
    else if (c.kind === 0) {
      const wave = Math.sin(t * 2.2 - c.x * 0.012 + c.ph * 2.5);
      if (Math.sin(t * 5 + c.ph * 97) > 0.985) { ch = C_STAR; ci = P_FLASH * LEVELS + 9; }
      else { ch = TEXT_RAMP[(c.ph * TEXT_RAMP.length) | 0]; ci = P_TEXT * LEVELS + clamp((7 + wave * 2.6) | 0, 0, 9); }
    } else if (STYLE === 'rot') {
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
  const tH = T_SUB + SUBTITLE.length * SUB_DT + 4;
  const a = clamp((t - tH) / 1.2, 0, 1) * clamp((tH + 9 - t) / 1.5, 0, 1); if (a <= 0) return;
  ctx.globalAlpha = a * (0.7 + 0.3 * Math.sin(t * 3)); ctx.font = `${Math.max(12, Math.min(17, W / 32))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(255,185,70,0.6)'; ctx.shadowBlur = 10; ctx.fillStyle = '#f5cf73';
  ctx.fillText('Tippe auf den Sack', W / 2, H - 16);
  ctx.shadowBlur = 0; ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}

cv.addEventListener('pointerdown', () => { if (t0) startHop((performance.now() - t0) / 1000 + tOffset); });
addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (t0) startHop((performance.now() - t0) / 1000 + tOffset); } });
requestAnimationFrame(frame);
})();
