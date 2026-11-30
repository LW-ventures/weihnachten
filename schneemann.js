// Schneemann als 3D-Punktwolke aus Textzeichen (gleiche Technik wie der Baum): baut sich auf, dreht sich langsam,
// alle 30 Sekunden (oder beim Tippen) hüpfen seine drei Kugeln nacheinander, der Hut fliegt hoch und dreht sich.
// Gedacht als Karte (kein Landschafts-Hintergrund), mit "Frohe Weihnachten" und Namen darunter.
// Wird von index.html geladen (?motiv=schneemann).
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
let seed = 1712;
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
const P_ICE    = pal(b => hsl(200, 90, 70 + b * 26));

// ---------- Punktwolke ----------
// Teile: 0 Boden, 1 untere Kugel, 2 mittlere Kugel (+Knöpfe, Arme, Schal), 3 Kopf (+Gesicht), 4 Hut
const T_SNOWB = 0, T_GROUND = 1, T_COAL = 2, T_CARROT = 3, T_SCARF = 4, T_STICK = 5, T_HAT = 6, T_BAND = 7;
const aX = [], aY = [], aZ = [], aNX = [], aNY = [], aNZ = [], aT = [], aP = [], aPH = [], aB = [], aPart = [];
function add(x, y, z, nx, ny, nz, type, p, birth, part) {
  const l = Math.hypot(nx, ny, nz) || 1;
  aX.push(x); aY.push(y); aZ.push(z); aNX.push(nx / l); aNY.push(ny / l); aNZ.push(nz / l);
  aT.push(type); aP.push(p); aPH.push(rnd()); aB.push(birth); aPart.push(part);
}
const DENS = 22000 * PD;
// Kugeln (leicht überlappend gestapelt)
const BALLS = [{ y: 0.44, r: 0.46 }, { y: 1.12, r: 0.33 }, { y: 1.6, r: 0.24 }];
BALLS.forEach((b, i) => {
  for (let k = 0, n = Math.round(4 * Math.PI * b.r * b.r * DENS); k < n; k++) {
    const v = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - v * v);
    const y = b.y + v * b.r;
    // etwas unregelmäßiger Schnee
    const bump = 1 + 0.025 * Math.sin(a * 7 + v * 5) * Math.cos(a * 3 - v * 9);
    add(q * Math.cos(a) * b.r * bump, y, q * Math.sin(a) * b.r * bump, q * Math.cos(a), v, q * Math.sin(a), T_SNOWB, P_SNOW, 0.4 + i * 0.7 + (v + 1) * 0.25, i + 1);
  }
});
// Boden: kleiner Schneehügel
for (let n = 0; n < 9000 * PD; n++) {
  const r = 1.05 * Math.sqrt(rnd()), a = rnd() * TAU, y = 0.06 * (1 - (r / 1.05) ** 2);
  add(r * Math.cos(a), y, r * Math.sin(a), 0, 1, 0, T_GROUND, P_SNOW, 0.05 + r * 0.3, 0);
}
// Punkt auf einer Kugeloberfläche (Richtung: Winkel um y, Höhe v) – vorne ist +z
const onBall = (i, az, v, out = 0.01) => { const b = BALLS[i], q = Math.sqrt(1 - v * v); return [Math.sin(az) * q * (b.r + out), b.y + v * b.r, Math.cos(az) * q * (b.r + out), Math.sin(az) * q, v, Math.cos(az) * q]; };
function blob(cx, cy, cz, r, n, type, p, birth, part) {
  for (let k = 0; k < n * PD; k++) { const v = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - v * v); add(cx + q * Math.cos(a) * r, cy + v * r, cz + q * Math.sin(a) * r, q * Math.cos(a), v, q * Math.sin(a), type, p, birth, part); }
}
// Gesicht: Kohleaugen, Möhrennase, Lächeln
for (const ex of [-0.32, 0.32]) { const [x, y, z] = onBall(2, ex, 0.3); blob(x, y, z, 0.035, 120, T_COAL, P_COAL, 2.9, 3); }
{
  const [x, y, z] = onBall(2, 0, 0.05, -0.02);
  for (let k = 0; k < 900 * PD; k++) {                                             // Möhre: Kegel nach vorn
    const u = rnd(), a = rnd() * TAU, r = 0.045 * (1 - u);
    add(x + Math.cos(a) * r, y + Math.sin(a) * r - u * 0.02, z + u * 0.3, Math.cos(a), Math.sin(a), 0.3, T_CARROT, P_CARROT, 3.1, 3);
  }
}
for (let i = 0; i < 6; i++) { const az = -0.45 + i * 0.18, v = -0.32 - 0.12 * Math.cos((i - 2.5) / 2.5 * 1.2); const [x, y, z] = onBall(2, az, v); blob(x, y, z, 0.018, 40, T_COAL, P_COAL, 3.2 + i * 0.05, 3); }
// Knöpfe vorne auf der mittleren Kugel
for (let i = 0; i < 3; i++) { const [x, y, z] = onBall(1, 0, 0.45 - i * 0.38); blob(x, y, z, 0.035, 120, T_COAL, P_COAL, 2.6 + i * 0.1, 2); }
// Schal: Ring am Hals mit Streifen + herabhängendes Ende; liegt immer außen auf Kopf und mittlerer Kugel
function outside(x, y, z, gap) {
  let need = 0;
  for (const i of [1, 2]) { const b = BALLS[i], dy = y - b.y; if (Math.abs(dy) < b.r) need = Math.max(need, Math.sqrt(b.r * b.r - dy * dy) + gap); }
  const r = Math.hypot(x, z) || 1e-6;
  return r >= need ? [x, z] : [x / r * need, z / r * need];
}
{
  const yN = 1.42, R = 0.2, rr = 0.055;
  for (let k = 0; k < 6000 * PD; k++) {
    const a = rnd() * TAU, b = rnd() * TAU, x = Math.cos(a) * (R + Math.cos(b) * rr), z = Math.sin(a) * (R + Math.cos(b) * rr), y = yN + Math.sin(b) * rr;
    const stripe = Math.floor((a / TAU) * 18) % 2 === 0;
    const [ox, oz] = outside(x, y, z, 0.012 + Math.max(0, Math.cos(b)) * 0.05);
    add(ox, y, oz, Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b), T_SCARF, stripe ? P_RED : P_WHITE, 3.4, 2);
  }
  for (let k = 0; k < 2200 * PD; k++) {                                            // Ende hängt vorne links herab
    const u = rnd(), w = (rnd() - 0.5) * 0.12, ang = -0.45;
    const x = Math.sin(ang) * 0.3 + w * Math.cos(ang), z = Math.cos(ang) * 0.3 + 0.02 * u - w * Math.sin(ang), y = yN - 0.04 - u * 0.42;
    const stripe = Math.floor(u * 7) % 2 === 0, fringe = u > 0.92;
    const [ox, oz] = outside(x, y, z, 0.02 + rnd() * 0.015);
    add(ox, y, oz, Math.sin(ang), 0, Math.cos(ang), T_SCARF, fringe ? P_WHITE : stripe ? P_RED : P_WHITE, 3.5 + u * 0.3, 2);
  }
}
// Stockarme mit kleinen Zweigen
function stick(x0, y0, z0, x1, y1, z1, r, birth) {
  const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  for (let k = 0, n = Math.round(TAU * r * L * DENS * 2.2); k < n; k++) {
    const u = rnd(), a = rnd() * TAU;
    add(x0 + (x1 - x0) * u + Math.cos(a) * r * 0.5, y0 + (y1 - y0) * u + Math.sin(a) * r, z0 + (z1 - z0) * u + Math.cos(a) * r, Math.cos(a), Math.sin(a), 0, T_STICK, P_STICK, birth + u * 0.4, 2);
  }
}
// links: kurzer, leicht hängender Ast mit einem Seitenzweig
stick(-0.3, 1.16, 0.02, -0.74, 1.04, 0.1, 0.02, 2.2);
stick(-0.6, 1.08, 0.07, -0.7, 0.94, 0.12, 0.012, 2.5);
stick(-0.74, 1.04, 0.1, -0.86, 1.08, 0.12, 0.011, 2.6);
stick(-0.74, 1.04, 0.1, -0.83, 0.97, 0.15, 0.011, 2.6);
// rechts: langer, schräg erhobener Ast (winkt) mit mehreren Zweigen
stick(0.3, 1.22, 0.0, 0.98, 1.68, 0.06, 0.024, 2.2);
stick(0.66, 1.45, 0.03, 0.82, 1.42, 0.02, 0.013, 2.5);
stick(0.78, 1.55, 0.04, 0.8, 1.78, 0.08, 0.012, 2.55);
stick(0.98, 1.68, 0.06, 1.1, 1.78, 0.05, 0.011, 2.65);
stick(0.98, 1.68, 0.06, 1.0, 1.84, 0.09, 0.011, 2.65);
stick(0.98, 1.68, 0.06, 1.11, 1.66, 0.1, 0.011, 2.65);
// Zylinderhut mit rotem Band und Stechpalme
const HAT_Y = 1.6 + 0.24 - 0.04;
{
  for (let k = 0; k < 2600 * PD; k++) {                                            // Krempe
    const r = 0.17 + 0.14 * Math.sqrt(rnd()), a = rnd() * TAU, top = rnd() < 0.5;
    add(Math.cos(a) * r, HAT_Y + (top ? 0.025 : 0), Math.sin(a) * r, 0, top ? 1 : -1, 0, T_HAT, P_COAL, 3.7, 4);
  }
  for (let k = 0; k < 6000 * PD; k++) {                                            // Zylinder
    const a = rnd() * TAU, y = rnd() * 0.32, band = y < 0.07;
    add(Math.cos(a) * 0.17, HAT_Y + 0.025 + y, Math.sin(a) * 0.17, Math.cos(a), 0, Math.sin(a), band ? T_BAND : T_HAT, band ? P_RED : P_COAL, 3.8 + y, 4);
  }
  for (let k = 0; k < 1600 * PD; k++) { const r = 0.17 * Math.sqrt(rnd()), a = rnd() * TAU; add(Math.cos(a) * r, HAT_Y + 0.345, Math.sin(a) * r, 0, 1, 0, T_HAT, P_COAL, 4.1, 4); }
  // Stechpalme am Band: zwei Blätter + drei Beeren
  for (const [dx, dz] of [[-0.05, 0.02], [0.05, 0.02]]) for (let k = 0; k < 160 * PD; k++) { const u = rnd() - 0.5, w = (rnd() - 0.5) * 0.03; add(0.04 * Math.sign(dx) + u * 0.09, HAT_Y + 0.07 + w, 0.175 + dz * 0.3, 0, 0, 1, T_SCARF, P_GREEN, 4.2, 4); }
  for (let i = 0; i < 3; i++) blob(-0.015 + i * 0.015, HAT_Y + 0.085 + (i === 1 ? 0.015 : 0), 0.185, 0.013, 30, T_BAND, P_RED, 4.3, 4);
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
const TILT = 0.14, CT = Math.cos(TILT), ST = Math.sin(TILT), D = 5.5, YMID = 1.0;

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
  const EXT = 3.3;                                        // Szene: fliegender Hut bis Bodenrand
  s = Math.min((H - 2 * margin - hint - block - gap) / EXT, W / 2.7);
  const content = EXT * s + gap + block, top = Math.max(margin, (H - hint - content) / 2);
  cx = W / 2; cy = top + 1.95 * s;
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

// ---------- Hüpfen ----------
// Reihenfolge: untere Kugel staucht, dann springen mittlere Kugel, Kopf und Hut nacheinander (Hut am höchsten, dreht sich)
const HOP = [ // [Verzögerung, Dauer, Höhe] – kurz und zackig, Flugbahn wie ein Wurf
  [0.07, 0.24, 0.035], [0.09, 0.32, 0.11], [0.11, 0.36, 0.19], [0.13, 0.5, 0.34],
];
const HAT_LAND = 0.13 + 0.5;
let hopT = -99, nextHop = 9, puffs = [];
function startHop(t) { if (t - hopT < 0.9) return; hopT = t; nextHop = t + 30; }
const ease = x => Math.sin(Math.PI * clamp(x, 0, 1));
function partOffset(part, ht) {                              // Höhe, Stauchung, Hutdrehung
  if (ht < 0 || ht > 1.2) return [0, 1, 0];
  if (part === 0) return [0, 1, 0];
  const [dl, du, hh] = HOP[part - 1];
  const f = (ht - dl) / du;
  const fc = clamp(f, 0, 1);
  let off = hh * 4 * fc * (1 - fc), sq = 1;
  if (part === 1) sq = 1 - 0.14 * ease(ht / 0.08) - 0.1 * ease((ht - 0.42) / 0.14);   // Stauchen beim Absprung und beim Zusammenfallen
  else if (f > 0.95 && f < 1.3) sq = 1 - 0.12 * ease((f - 0.95) / 0.35);
  const spin = part === 4 ? TAU * clamp(f, 0, 1) : 0;
  return [off, sq, spin];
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
  const ang = -0.5 + t * (reduceMotion ? 0.12 : 0.38), ca = Math.cos(ang), sa = Math.sin(ang);
  zbuf.fill(0); cellChar.fill(0);
  const offs = [0, 1, 2, 3, 4].map(p => partOffset(p, ht));
  for (let p = 2; p <= 4; p++) offs[p][0] = Math.max(offs[p][0], offs[p - 1][0]);   // nichts durchdringt die Kugel darunter
  const pivots = [0, 0, BALLS[1].y - BALLS[1].r, BALLS[2].y - BALLS[2].r, HAT_Y];
  // Landepuff, wenn der Hut wieder aufsetzt
  if (ht > HAT_LAND && ht < HAT_LAND + dt + 0.001 && puffs.length < 400) for (let i = 0; i < 70; i++) { const a = Math.random() * TAU, v = 0.3 + Math.random() * 0.6; puffs.push({ x: Math.cos(a) * 0.5, y: 0.05, z: Math.sin(a) * 0.5, vx: Math.cos(a) * v, vy: 0.4 + Math.random() * 0.6, vz: Math.sin(a) * v, age: 0, max: 0.9 + Math.random() * 0.6 }); }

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
      case T_SNOWB: {
        const spec = Math.pow(Math.max(0, nx1 * HX + ny2 * HY + nz2 * HZ), 24);
        const tw = ph > 0.985 ? 0.5 + 0.5 * Math.sin(t * 3 + ph * 70) : 0;
        if (tw > 0.75) { ch = C_STAR; pl = P_ICE; lv = 9; break; }
        const b = clamp((0.22 + 0.78 * dif) * (0.88 + 0.22 * ph) + spec * 0.2, 0, 0.999); lv = 1.5 + b * 8; ch = R_SNOW[(b * R_SNOW.length) | 0];
        break;
      }
      case T_GROUND: { const tw = ph > 0.97 ? 0.5 + 0.5 * Math.sin(t * 3 + ph * 50) : 0; lv = 2 + ph * 3 + tw * 4; ch = tw > 0.7 ? C_STAR : ph > 0.75 ? C_STAR : ph > 0.45 ? C_COLON : C_DOT; break; }
      case T_COAL: lv = 2 + dif * 4; ch = dif > 0.5 ? C_AT : C_HASH; break;
      case T_CARROT: { const b = clamp(0.35 + 0.65 * dif, 0, 0.999); lv = b * 10; ch = b > 0.6 ? C_HASH : cc('%'); break; }
      case T_SCARF: case T_BAND: { const b = clamp((0.3 + 0.7 * dif) * (0.85 + 0.3 * ph), 0, 0.999); lv = b * 10; ch = R_SCARF[(b * R_SCARF.length) | 0]; break; }
      case T_STICK: { const b = clamp(0.3 + 0.7 * dif, 0, 0.999); lv = b * 9; ch = R_STICK[(b * R_STICK.length) | 0]; break; }
      case T_HAT: { const spec = Math.pow(Math.max(0, nx1 * HX + ny2 * HY + nz2 * HZ), 16); lv = 1.5 + dif * 4 + spec * 4; ch = spec > 0.5 ? C_AT : lv > 4 ? C_HASH : cc('%'); break; }
      default: lv = 4; ch = C_DOT;
    }
    cellChar[k] = ch; cellCol[k] = pl * LEVELS + clamp(lv | 0, 0, 9);
  };

  for (let i = 0; i < N; i++) {
    const age = t - BIRTH[i]; if (age < 0) continue;
    const part = PART[i], o = offs[part];
    let x = X[i], y = Y[i], z = Z[i], nx = NX[i], nz = NZ[i];
    if (o[0] || o[1] !== 1 || o[2]) {
      const pv = pivots[part];
      y = pv + (y - pv) * o[1] + o[0];
      if (o[2]) { const c = Math.cos(o[2]), sn = Math.sin(o[2]); const x0 = x; x = x0 * c + z * sn; z = -x0 * sn + z * c; const n0 = nx; nx = n0 * c + nz * sn; nz = -n0 * sn + nz * c; }
    }
    plot(x, y, z, nx, NY[i], nz, TYPE[i], PAL[i], PH[i], age);
  }
  // Schneepuff
  for (let i = puffs.length - 1; i >= 0; i--) {
    const q = puffs[i]; q.age += dt; if (q.age > q.max) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; }
    q.vy -= 1.6 * dt; q.x += q.vx * dt; q.y = Math.max(0.02, q.y + q.vy * dt); q.z += q.vz * dt;
    const f = 1 - q.age / q.max;
    plot(q.x, q.y, q.z, 0, 1, 0, T_GROUND, P_WHITE, 0.9, 1);
    const x1 = q.x * ca + q.z * sa, z1 = -q.x * sa + q.z * ca, yy = q.y - YMID, y2 = yy * CT - z1 * ST, z2 = yy * ST + z1 * CT, p = D / (D - z2);
    const col = ((cx + x1 * s * p) / cw) | 0, row = ((cy - y2 * s * p) / chH) | 0;
    if (col >= 0 && col < cols && row >= 0 && row < rows) { const k = row * cols + col; if (zbuf[k] === p) { cellChar[k] = f > 0.5 ? C_STAR : C_DOT; cellCol[k] = P_WHITE * LEVELS + clamp((f * 10) | 0, 0, 9); } }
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
  ctx.fillText('Tippe auf den Schneemann', W / 2, H - 16);
  ctx.shadowBlur = 0; ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}

cv.addEventListener('pointerdown', () => { if (t0) startHop((performance.now() - t0) / 1000 + tOffset); });
addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (t0) startHop((performance.now() - t0) / 1000 + tOffset); } });
requestAnimationFrame(frame);
})();
