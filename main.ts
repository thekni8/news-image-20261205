// news-image-20261205: "Sum up 5 December's world news in one image".
// Deterministic 1024x1024 PNG front page. Node standard library only.
// No network, no randomness, no clock: same bytes on every run.

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const W = 1024;
const H = 1024;

// ---------- pixel buffer ----------
const px = new Uint8Array(W * H * 4);

function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
}

function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w)), y1 = Math.min(H, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++)
    for (let xx = x0; xx < x1; xx++) setPx(xx, yy, c);
}

function fillCircle(cx, cy, r, c) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) setPx(x, y, c);
    }
}

function ringCircle(cx, cy, r, thick, c) {
  const r2 = r * r, ri = Math.max(0, r - thick), ri2 = ri * ri;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d <= r2 && d >= ri2) setPx(x, y, c);
    }
}

function thickLine(x0, y0, x1, y1, thick, c) {
  const dx = x1 - x0, dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  const r = thick / 2;
  for (let s = 0; s <= steps; s++) {
    const x = x0 + (dx * s) / steps, y = y0 + (dy * s) / steps;
    fillCircle(x, y, r, c);
  }
}

function fillTriangle(x0, y0, x1, y1, x2, y2, c) {
  const minX = Math.floor(Math.min(x0, x1, x2)), maxX = Math.ceil(Math.max(x0, x1, x2));
  const minY = Math.floor(Math.min(y0, y1, y2)), maxY = Math.ceil(Math.max(y0, y1, y2));
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPx(x, y, c);
    }
}

function fillPoly(pts, c) {
  for (let i = 1; i + 1 < pts.length; i++)
    fillTriangle(pts[0][0], pts[0][1], pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c);
}

// ---------- palette ----------
const CREAM = [250, 243, 222];
const NAVY = [18, 38, 76];
const NAVY2 = [30, 58, 110];
const RED = [192, 42, 34];
const INK = [22, 26, 34];
const WHITE = [255, 255, 255];
const GRAY = [120, 126, 138];
const DGRAY = [74, 80, 94];
const GOLD = [232, 164, 32];
const ORANGE = [235, 126, 28];
const GREEN = [34, 122, 62];
const TEAL = [16, 120, 128];
const SKY = [150, 196, 232];
const SMOKE = [150, 152, 158];

// ---------- 5x7 bitmap font (rows top to bottom, 5 bits each) ----------
const FONT = {
  " ": ["00000","00000","00000","00000","00000","00000","00000"],
  A: ["01110","10001","10001","11111","10001","10001","10001"],
  B: ["11110","10001","10001","11110","10001","10001","11110"],
  C: ["01110","10001","10000","10000","10000","10001","01110"],
  D: ["11100","10010","10001","10001","10001","10010","11100"],
  E: ["11111","10000","10000","11110","10000","10000","11111"],
  F: ["11111","10000","10000","11110","10000","10000","10000"],
  G: ["01110","10001","10000","10111","10001","10001","01111"],
  H: ["10001","10001","10001","11111","10001","10001","10001"],
  I: ["01110","00100","00100","00100","00100","00100","01110"],
  J: ["00111","00010","00010","00010","00010","10010","01100"],
  K: ["10001","10010","10100","11000","10100","10010","10001"],
  L: ["10000","10000","10000","10000","10000","10000","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"],
  N: ["10001","11001","10101","10011","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"],
  P: ["11110","10001","10001","11110","10000","10000","10000"],
  Q: ["01110","10001","10001","10001","10101","10010","01101"],
  R: ["11110","10001","10001","11110","10100","10010","10001"],
  S: ["01111","10000","10000","01110","00001","00001","11110"],
  T: ["11111","00100","00100","00100","00100","00100","00100"],
  U: ["10001","10001","10001","10001","10001","10001","01110"],
  V: ["10001","10001","10001","10001","10001","01010","00100"],
  W: ["10001","10001","10001","10101","10101","10101","01010"],
  X: ["10001","01010","00100","00100","00100","01010","10001"],
  Y: ["10001","01010","00100","00100","00100","00100","00100"],
  Z: ["11111","00001","00010","00100","01000","10000","11111"],
  a: ["00000","00000","01110","00001","01111","10001","01111"],
  b: ["10000","10000","11110","10001","10001","10001","11110"],
  c: ["00000","00000","01110","10000","10000","10001","01110"],
  d: ["00001","00001","01111","10001","10001","10001","01111"],
  e: ["00000","00000","01110","10001","11111","10000","01110"],
  f: ["00110","01001","01000","11110","01000","01000","01000"],
  g: ["00000","00000","01110","10001","01111","00001","01100"],
  h: ["10000","10000","11110","10001","10001","10001","10001"],
  i: ["00100","00000","01100","00100","00100","00100","01110"],
  j: ["00010","00000","00110","00010","00010","10010","01100"],
  k: ["10000","10000","10010","10100","11000","10100","10010"],
  l: ["01100","00100","00100","00100","00100","00100","01110"],
  m: ["00000","00000","11010","10101","10101","10101","10101"],
  n: ["00000","00000","11110","10001","10001","10001","10001"],
  o: ["00000","00000","01110","10001","10001","10001","01110"],
  p: ["00000","00000","11110","10001","11110","10000","10000"],
  q: ["00000","00000","01111","10001","01111","00001","00001"],
  r: ["00000","00000","10110","11001","10000","10000","10000"],
  s: ["00000","00000","01111","10000","01110","00001","11110"],
  t: ["01000","01000","11100","01000","01000","01001","00110"],
  u: ["00000","00000","10001","10001","10001","10011","01101"],
  v: ["00000","00000","10001","10001","10001","01010","00100"],
  w: ["00000","00000","10001","10101","10101","10101","01010"],
  x: ["00000","00000","10001","01010","00100","01010","10001"],
  y: ["00000","00000","10001","10001","01111","00001","01110"],
  z: ["00000","00000","11111","00010","00100","01000","11111"],
  "0": ["01110","10001","10011","10101","11001","10001","01110"],
  "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00110","01000","10000","11111"],
  "3": ["11111","00010","00100","00010","00001","10001","01110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"],
  "5": ["11111","10000","11110","00001","00001","10001","01110"],
  "6": ["00110","01000","10000","11110","10001","10001","01110"],
  "7": ["11111","00001","00010","00100","01000","01000","01000"],
  "8": ["01110","10001","10001","01110","10001","10001","01110"],
  "9": ["01110","10001","10001","01111","00001","00010","01100"],
  "-": ["00000","00000","00000","01110","00000","00000","00000"],
  $: ["00100","01111","10100","01110","00101","11110","00100"],
  ",": ["00000","00000","00000","00000","01100","00100","01000"],
  ".": ["00000","00000","00000","00000","00000","01100","01100"],
  ";": ["00000","01100","01100","00000","01100","00100","01000"],
  "'": ["00100","00100","01000","00000","00000","00000","00000"],
  ":": ["00000","01100","01100","00000","01100","01100","00000"],
  "!": ["00100","00100","00100","00100","00100","00000","00100"],
  "?": ["01110","10001","00001","00110","00100","00000","00100"],
  "/": ["00001","00010","00010","00100","01000","01000","10000"],
};

function textW(s, scale) {
  return s.length * 6 * scale - scale;
}

function drawText(s, x, y, scale, c, bold) {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] || FONT["?"];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "1") {
          fillRect(cx + col * scale, y + r * scale, scale, scale, c);
          if (bold) fillRect(cx + col * scale + 1, y + r * scale, scale, scale, c);
        }
    cx += 6 * scale;
  }
}

function drawTextCentered(s, cx, y, scale, c, bold) {
  drawText(s, Math.round(cx - textW(s, scale) / 2), y, scale, c, bold);
}

function wrapText(s, scale, maxW) {
  const words = s.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textW(trial, scale) <= maxW) cur = trial;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- page layout ----------
fillRect(0, 0, W, H, CREAM);

// header band
fillRect(0, 0, W, 148, NAVY);
fillRect(0, 148, W, 8, RED);
drawTextCentered("SATURDAY 5 DECEMBER 2026", 512, 26, 6, WHITE, true);
drawTextCentered("THE WORLD IN ONE IMAGE", 512, 92, 4, [255, 214, 120], true);

// panels grid
const GX = 24, GY = 176, GW = 976, GH = 760, GUT = 16;
const PW = (GW - GUT) / 2;            // 480
const PH = (GH - 2 * GUT) / 3;        // 242.66 -> use 242
const PHi = 242;

const stories = [
  { kicker: "EUROPE", head: "EMBASSY HIT IN KYIV", line: "Russian strikes kill 25 and damage German embassy.", accent: RED, icon: iconKyiv },
  { kicker: "USA", head: "EXECUTION GOES AHEAD", line: "Supreme Court will not stop Fort Hood execution.", accent: NAVY2, icon: iconCourt },
  { kicker: "MARKETS", head: "BITCOIN UNDER $50K", line: "Bitcoin slides below $50,000 on security fears.", accent: ORANGE, icon: iconBitcoin },
  { kicker: "LEBANON", head: "GRENADE WOUNDS SOLDIERS", line: "Grenade injures three soldiers amid protests.", accent: GREEN, icon: iconLebanon },
  { kicker: "TECH", head: "TRUMP BACKS HUANG", line: "Trump defends Nvidia chief after Congress grilling.", accent: TEAL, icon: iconTech },
  { kicker: "SPORT", head: "CHESS DEADLOCK", line: "Gukesh draws Game 9; Sindarov keeps the lead.", accent: [110, 60, 160], icon: iconChess },
];

for (let i = 0; i < stories.length; i++) {
  const col = i % 2, row = Math.floor(i / 2);
  const x = GX + col * (PW + GUT);
  const y = GY + row * (PHi + GUT);
  drawPanel(x, y, PW, PHi, stories[i]);
}

function drawPanel(x, y, w, h, st) {
  fillRect(x, y, w, h, WHITE);
  fillRect(x, y, w, 5, NAVY);
  fillRect(x, y + h - 5, w, 5, NAVY);
  fillRect(x, y, 5, h, NAVY);
  fillRect(x + w - 5, y, 5, h, NAVY);
  fillRect(x + 5, y + 5, w - 10, 10, st.accent);
  const tx = x + 20;
  drawText(st.kicker, tx, y + 24, 2, st.accent, true);
  // headline may need wrapping at scale 3
  const hLines = wrapText(st.head, 3, w - 40);
  let hy = y + 46;
  for (const hl of hLines) { drawText(hl, tx, hy, 3, INK, true); hy += 26; }
  const lines = wrapText(st.line, 2, w - 40);
  let ly = hy + 4;
  for (const ln of lines) { drawText(ln, tx, ly, 2, [38, 44, 58], false); ly += 20; }
  // icon scene occupies the lower part of the panel
  st.icon(x + 20, y + h - 108, w - 40, 92);
}

// ---------- icons (original flat shapes) ----------
function iconKyiv(x, y, w, h) {
  // skyline
  fillRect(x + 30, y + 34, 52, h - 34, DGRAY);
  fillRect(x + 96, y + 18, 62, h - 18, NAVY2);
  fillRect(x + 170, y + 44, 48, h - 44, DGRAY);
  fillRect(x + 300, y + 26, 56, h - 26, DGRAY);
  fillRect(x + 366, y + 48, 44, h - 48, NAVY2);
  // embassy in the middle, damaged roofline
  fillRect(x + 230, y + 30, 60, h - 30, [196, 170, 120]);
  fillTriangle(x + 230, y + 30, x + 262, y + 30, x + 246, y + 14, [196, 170, 120]);
  fillRect(x + 252, y + 6, 4, 26, INK);
  fillRect(x + 256, y + 6, 22, 5, INK);
  fillRect(x + 256, y + 11, 22, 5, RED);
  fillRect(x + 256, y + 16, 22, 5, GOLD);
  // windows
  for (let r = 0; r < 3; r++)
    for (let cix = 0; cix < 3; cix++)
      fillRect(x + 106 + cix * 16, y + 28 + r * 16, 8, 9, [255, 226, 140]);
  // smoke puffs
  fillCircle(x + 250, y + 8, 9, SMOKE);
  fillCircle(x + 266, y + 2, 7, SMOKE);
  fillCircle(x + 238, y + 14, 6, SMOKE);
  // drone streaks
  thickLine(x + 40, y + 4, x + 120, y + 22, 3, RED);
  thickLine(x + 320, y + 2, x + 400, y + 18, 3, RED);
  fillCircle(x + 122, y + 23, 4, RED);
  fillCircle(x + 402, y + 19, 4, RED);
  fillRect(x, y + h - 4, w, 4, INK);
}

function iconCourt(x, y, w, h) {
  const cx = x + 150;
  // pediment + roof
  fillTriangle(cx - 110, y + 26, cx + 110, y + 26, cx, y + 2, NAVY2);
  fillRect(cx - 116, y + 26, 232, 10, NAVY);
  // columns
  for (let i = 0; i < 5; i++)
    fillRect(cx - 96 + i * 44, y + 40, 16, 34, DGRAY);
  fillRect(cx - 116, y + 76, 232, 8, NAVY);
  fillRect(cx - 128, y + 84, 256, 6, DGRAY);
  // gavel at right
  thickLine(x + 320, y + 58, x + 392, y + 86, 8, [120, 78, 40]);
  fillRect(x + 296, y + 34, 52, 16, [150, 100, 52]);
  fillRect(x + 296, y + 34, 52, 5, [120, 78, 40]);
  fillRect(x + 306, y + 50, 32, 8, [120, 78, 40]);
  fillRect(x + 352, y + 82, 52, 8, NAVY);
}

function iconBitcoin(x, y, w, h) {
  // axes
  thickLine(x + 16, y + 6, x + 16, y + h - 12, 4, INK);
  thickLine(x + 16, y + h - 12, x + w - 110, y + h - 12, 4, INK);
  // falling line
  const pts = [[26, 14], [80, 30], [120, 22], [170, 48], [215, 62], [268, 76]];
  for (let i = 0; i + 1 < pts.length; i++)
    thickLine(x + pts[i][0], y + pts[i][1], x + pts[i + 1][0], y + pts[i + 1][1], 6, RED);
  for (const p of pts) fillCircle(x + p[0], y + p[1], 5, RED);
  // coin with B
  const cx = x + w - 58, cy = y + 46;
  fillCircle(cx, cy, 34, GOLD);
  ringCircle(cx, cy, 34, 4, ORANGE);
  drawText("B", cx - 10, cy - 14, 4, [120, 70, 0], true);
  // down arrow
  fillTriangle(x + 252, y + 84, x + 284, y + 84, x + 268, y + 92, RED);
}

function iconLebanon(x, y, w, h) {
  // cedar tree
  const cx = x + 90;
  fillRect(cx - 6, y + 62, 12, 26, [120, 78, 40]);
  fillTriangle(cx - 52, y + 66, cx + 52, y + 66, cx, y + 34, GREEN);
  fillTriangle(cx - 40, y + 44, cx + 40, y + 44, cx, y + 16, GREEN);
  fillTriangle(cx - 26, y + 24, cx + 26, y + 24, cx, y + 2, GREEN);
  // protest banners (abstract) — pale fill with a dark outline so they
  // stay visible against the white panel
  fillRect(x + 180, y + 18, 74, 26, [244, 238, 222]);
  fillRect(x + 180, y + 18, 74, 3, INK);
  fillRect(x + 180, y + 41, 74, 3, INK);
  fillRect(x + 180, y + 18, 3, 26, INK);
  fillRect(x + 251, y + 18, 3, 26, INK);
  fillRect(x + 180, y + 21, 74, 4, RED);
  fillRect(x + 190, y + 30, 54, 5, DGRAY);
  fillRect(x + 190, y + 38, 40, 4, DGRAY);
  fillRect(x + 214, y + 44, 6, 40, INK);
  fillRect(x + 272, y + 30, 62, 22, [244, 238, 222]);
  fillRect(x + 272, y + 30, 62, 3, INK);
  fillRect(x + 272, y + 49, 62, 3, INK);
  fillRect(x + 272, y + 30, 3, 22, INK);
  fillRect(x + 331, y + 30, 3, 22, INK);
  fillRect(x + 272, y + 33, 62, 4, GREEN);
  fillRect(x + 280, y + 41, 46, 5, DGRAY);
  fillRect(x + 300, y + 52, 6, 32, INK);
  // medical cross badge
  const mx = x + 392, my = y + 44;
  fillCircle(mx, my, 26, WHITE);
  ringCircle(mx, my, 26, 4, RED);
  fillRect(mx - 5, my - 15, 10, 30, RED);
  fillRect(mx - 15, my - 5, 30, 10, RED);
  fillRect(x, y + h - 4, w, 4, INK);
}

function iconTech(x, y, w, h) {
  // microchip
  const cx = x + 110, cy = y + 46, s = 62;
  fillRect(cx - s / 2, cy - s / 2, s, s, NAVY2);
  fillRect(cx - 18, cy - 18, 36, 36, TEAL);
  for (let i = -1; i <= 1; i++) {
    fillRect(cx + i * 20 - 3, cy - s / 2 - 12, 6, 12, DGRAY);
    fillRect(cx + i * 20 - 3, cy + s / 2, 6, 12, DGRAY);
    fillRect(cx - s / 2 - 12, cy + i * 20 - 3, 12, 6, DGRAY);
    fillRect(cx + s / 2, cy + i * 20 - 3, 12, 6, DGRAY);
  }
  // shield with check
  const sx = x + 250, sy = y + 8;
  fillPoly([[sx, sy], [sx + 64, sy], [sx + 64, sy + 40], [sx + 32, sy + 76], [sx, sy + 40]], TEAL);
  thickLine(sx + 16, sy + 34, sx + 28, sy + 48, 7, WHITE);
  thickLine(sx + 28, sy + 48, sx + 50, sy + 18, 7, WHITE);
  // hearing microphone
  const mx = x + 372;
  fillCircle(mx, y + 22, 14, INK);
  fillRect(mx - 4, y + 34, 8, 26, INK);
  thickLine(mx - 20, y + 60, mx + 20, y + 60, 6, INK);
  fillRect(mx - 3, y + 60, 6, 18, INK);
  fillRect(mx - 18, y + 78, 36, 6, INK);
}

function iconChess(x, y, w, h) {
  // board
  const bx = x + 30, by = y + 10, cell = 19;
  for (let r = 0; r < 4; r++)
    for (let cix = 0; cix < 4; cix++)
      fillRect(bx + cix * cell, by + r * cell, cell, cell, (r + cix) % 2 ? DGRAY : [232, 220, 196]);
  fillRect(bx - 4, by - 4, 4 * cell + 8, 4, INK);
  fillRect(bx - 4, by + 4 * cell, 4 * cell + 8, 4, INK);
  // king
  const kx = x + 190;
  fillRect(kx - 3, y + 2, 6, 16, INK);
  fillRect(kx - 9, y + 7, 18, 5, INK);
  fillTriangle(kx - 16, y + 52, kx + 16, y + 52, kx, y + 18, INK);
  fillRect(kx - 20, y + 52, 40, 8, INK);
  fillRect(kx - 24, y + 62, 48, 8, INK);
  // knight
  const nx = x + 280;
  fillPoly([[nx, y + 70], [nx, y + 30], [nx + 14, y + 12], [nx + 34, y + 20], [nx + 44, y + 36], [nx + 30, y + 40], [nx + 34, y + 70]], WHITE);
  fillPoly([[nx, y + 70], [nx, y + 30], [nx + 14, y + 12], [nx + 34, y + 20], [nx + 44, y + 36], [nx + 30, y + 40], [nx + 34, y + 70]], DGRAY);
  fillRect(nx - 6, y + 70, 52, 8, DGRAY);
  fillCircle(nx + 22, y + 24, 3, WHITE);
  // equals sign for the draw
  fillRect(x + 356, y + 30, 40, 8, RED);
  fillRect(x + 356, y + 46, 40, 8, RED);
}

// ---------- footer ----------
fillRect(0, 952, W, 72, NAVY);
fillRect(0, 944, W, 8, RED);
drawTextCentered("WAR - JUSTICE - MARKETS - MIDDLE EAST - TECH - SPORT", 512, 976, 2, WHITE, true);

// ---------- PNG encoding ----------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng() {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---------- output ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "entry.png"), encodePng());
