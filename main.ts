// FIRST NOTE: Badge Presentation Sprint — Detail Passport
// Deterministic 1024x1024 PNG generator. Zero dependencies, Node built-ins only.
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Output: <MAKEFUN_OUTPUT_DIR>/entry.png  (default /output)

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette ---
const BG: RGB = [15, 22, 34]; // deep passport navy
const PANEL: RGB = [19, 28, 43]; // inner card
const GOLD: RGB = [212, 175, 55]; // seal gold
const BRIGHT: RGB = [240, 201, 74]; // bright gold highlight
const MUTED: RGB = [150, 122, 52]; // dim gold line
const INK: RGB = [245, 242, 232]; // near-white text
const DISC: RGB = [27, 39, 64]; // seal disc
const STAFF: RGB = [168, 135, 58]; // staff lines

type RGB = [number, number, number];

// ------------------------------------------------------------- pixel buffer -
const px = new Uint8Array(W * H * 3);

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fillRect(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) setPixel(x, y, c);
  }
}

function rectOutline(x0: number, y0: number, x1: number, y1: number, c: RGB, t: number): void {
  for (let k = 0; k < t; k++) {
    for (let x = x0 + k; x <= x1 - k; x++) {
      setPixel(x, y0 + k, c);
      setPixel(x, y1 - k, c);
    }
    for (let y = y0 + k; y <= y1 - k; y++) {
      setPixel(x0 + k, y, c);
      setPixel(x1 - k, y, c);
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++) {
    const dy = y - cy;
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) setPixel(x, y, c);
  }
}

function circleOutline(cx: number, cy: number, r: number, c: RGB, t: number): void {
  for (let k = 0; k < t; k++) {
    const rr = r - k;
    for (let a = 0; a < 720; a++) {
      const th = (a * Math.PI) / 360;
      setPixel(Math.round(cx + rr * Math.cos(th)), Math.round(cy + rr * Math.sin(th)), c);
    }
  }
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = cy - ry; y <= cy + ry; y++) {
    const dy = (y - cy) / ry;
    const dx = Math.floor(rx * Math.sqrt(Math.max(0, 1 - dy * dy)));
    for (let x = cx - dx; x <= cx + dx; x++) setPixel(x, y, c);
  }
}

// 4-point sparkle (plus-sign star)
function sparkle(cx: number, cy: number, r: number, c: RGB): void {
  for (let i = -r; i <= r; i++) {
    setPixel(cx + i, cy, c);
    setPixel(cx, cy + i, c);
  }
  setPixel(cx + 1, cy + 1, c);
  setPixel(cx - 1, cy + 1, c);
  setPixel(cx + 1, cy - 1, c);
  setPixel(cx - 1, cy - 1, c);
}

// ------------------------------------------------------------------ font ----
// 5x7 bitmap font. Rows are 5 chars of "1"/"0".
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "00000", "01100", "00100"],
  ":": ["00000", "00100", "00000", "00000", "00000", "00100", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "\u00b7": ["00000", "00000", "00000", "01100", "00000", "00000", "00000"], // middle dot
  "\u2116": ["10001", "11001", "10101", "10011", "10001", "00011", "00011"], // №
};

function textWidth(text: string, scale: number): number {
  // advance = 6 * scale per char, minus trailing gap
  return text.length * 6 * scale - scale;
}

function drawText(text: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of text) {
    const g = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "1") {
          fillRect(cx + col * scale, y + r * scale, cx + col * scale + scale - 1, y + r * scale + scale - 1, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(text: string, y: number, scale: number, c: RGB): void {
  drawText(text, Math.floor((W - textWidth(text, scale)) / 2), y, scale, c);
}

// ------------------------------------------------------------------ draw ----
// Background + passport card
fillRect(0, 0, W - 1, H - 1, BG);
fillRect(48, 48, W - 49, H - 49, PANEL);
rectOutline(24, 24, W - 25, H - 25, GOLD, 2);
rectOutline(36, 36, W - 37, H - 37, MUTED, 1);

// Top kicker
drawTextCentered("SOUNDCHECK \u00b7 DETAIL PASSPORT", 62, 3, GOLD);

// Sparkles around the seal
sparkle(272, 176, 7, BRIGHT);
sparkle(752, 176, 7, BRIGHT);
sparkle(258, 452, 5, GOLD);
sparkle(766, 452, 5, GOLD);

// ---- FIRST NOTE seal: concentric gold rings, dark disc, eighth note ----
const SEAL_X = 512;
const SEAL_Y = 318;
const SEAL_R = 188;
fillCircle(SEAL_X, SEAL_Y, SEAL_R, GOLD);
fillCircle(SEAL_X, SEAL_Y, SEAL_R - 10, DISC);
circleOutline(SEAL_X, SEAL_Y, SEAL_R - 26, GOLD, 3);
circleOutline(SEAL_X, SEAL_Y, SEAL_R - 34, MUTED, 1);

// Eighth note: filled head + stem + triangular flag
fillEllipse(482, 392, 24, 17, BRIGHT);
fillRect(502, 282, 511, 392, BRIGHT);
for (let y = 282; y <= 336; y++) {
  const w = Math.floor(44 * (1 - (y - 282) / 54));
  for (let x = 512; x <= 512 + w; x++) setPixel(x, y, BRIGHT);
}
// Seal caption inside the ring (clear of the inner ring line)
drawTextCentered("FIRST NOTE", 430, 4, GOLD);

// Gold divider under the seal
fillRect(412, 528, 612, 529, GOLD);
fillRect(492, 526, 532, 531, BRIGHT);

// ---- Info rows: label (small gold) + value (large, high contrast) ----
drawTextCentered("NAME", 548, 2, GOLD);
drawTextCentered("FROMWO", 574, 6, INK);

drawTextCentered("PRELUDE PASS", 636, 2, GOLD);
drawTextCentered("\u2116 0007", 662, 6, BRIGHT);

drawTextCentered("MELODY", 724, 2, GOLD);
drawTextCentered("C E G A C E G A", 750, 5, INK);

// ---- Staff: 5 lines + 8 note heads for C E G A C E G A ----
// Pitch rows: C -> middle line, E -> top space, G -> 2nd line, A -> 2nd space.
const STAFF_TOP = 830;
const STAFF_GAP = 16;
const STAFF_X0 = 140;
const STAFF_X1 = 884;
for (let i = 0; i < 5; i++) {
  const y = STAFF_TOP + i * STAFF_GAP;
  fillRect(STAFF_X0, y, STAFF_X1, y + 1, STAFF);
}
const PITCH_Y: Record<string, number> = {
  C: STAFF_TOP + 2 * STAFF_GAP, // 862 middle line
  E: STAFF_TOP + STAFF_GAP - 8, // 838 top space
  G: STAFF_TOP + 3 * STAFF_GAP, // 878 2nd line
  A: STAFF_TOP + 3 * STAFF_GAP - 8, // 870 2nd space
};
const MELODY = ["C", "E", "G", "A", "C", "E", "G", "A"];
for (let i = 0; i < 8; i++) {
  const nx = 200 + i * 92;
  const ny = PITCH_Y[MELODY[i]];
  fillEllipse(nx, ny, 15, 10, BRIGHT);
  fillRect(nx + 13, ny - 44, nx + 16, ny, BRIGHT);
}

// Footer
drawTextCentered("KEEP THIS NOTE \u00b7 FIRST NOTE", 940, 2, GOLD);

// ------------------------------------------------------------------- PNG ----
// CRC-32 (IEEE) table, built once, deterministically.
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

// Raw scanlines: filter byte 0 + RGB triplets per row.
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
}
const idat = zlib.deflateSync(raw, { level: 9 });

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // color type 2 = RGB
ihdr[10] = 0; // compression
ihdr[11] = 0; // filter
ihdr[12] = 0; // interlace

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", idat),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "entry.png");
fs.writeFileSync(outPath, png);
console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
