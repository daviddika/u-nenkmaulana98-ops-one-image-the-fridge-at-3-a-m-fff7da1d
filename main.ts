// One Image: The Fridge at 3 A.M.
// The last pizza slice is the DJ: headphones on, hands on two vinyl
// records, while the milk, an egg, a pickle and the broccoli dance on
// the shelf below. Fridge bulb glowing top-left, wall clock at 3:00.
// No words: the party tells the story.
//
// Deterministic, Node.js standard library only, no network, no random,
// no clock. The scene is rasterised at 2x with simple scanline shapes,
// box-downsampled to 1024x1024, and encoded as a PNG with zlib.
// Writes /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png).
// Byte-identical on every run. Never chmods the output directory.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const S = 1024;          // final size, per the gate
const SS = 2;            // supersampling factor
const W = S * SS;
type RGB = [number, number, number];
const buf = new Uint8Array(W * W * 3);

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16),
];

// ---- palette -------------------------------------------------------------
const INK = hex('#17202b');       // outlines
const FRAME = hex('#cfe8ec');     // fridge door frame, icy pale
const FRAME_D = hex('#8fb6bf');
const WALL_T = hex('#0a2e42');    // fridge interior, deep teal-blue
const WALL_B = hex('#155263');
const SHELF = hex('#7fc4c9');
const SHELF_D = hex('#2a6b78');
const JAR = hex('#1d4c5e');       // background jars, low contrast
const JAR_L = hex('#2a6478');
const BULB = hex('#ffd977');
const BULB_C = hex('#fff3c4');
const CHEESE = hex('#ffb02e');
const CHEESE_D = hex('#f28c1e');
const CRUST = hex('#d97b33');
const CRUST_D = hex('#a8541f');
const PEP = hex('#c93a32');
const PEP_D = hex('#96251f');
const DECK = hex('#33265c');      // DJ counter, disco purple
const DECK_D = hex('#241a45');
const VINYL = hex('#14161f');
const VINYL_R = hex('#2c3040');
const LABEL_Y = hex('#ffcf3f');
const LABEL_R = hex('#ff5a5a');
const WHITE = hex('#f6f9ff');
const MILK_BLUE = hex('#3a7bd5');
const MILK_D = hex('#2b5ea8');
const YOLK = hex('#ffbe2e');
const PICKLE = hex('#58a83c');
const PICKLE_D = hex('#3d7d2a');
const BROC = hex('#2f9e4f');
const BROC_D = hex('#1f7438');
const STEM = hex('#bfe39a');
const NOTE = hex('#ffe066');
const CHEEK = hex('#ff8f7a');
const CLOCK_F = hex('#f6f9ff');

// ---- raster primitives (coordinates in final 1024 space) -----------------
function blendPx(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 3;
  if (a >= 1) { buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; return; }
  buf[i] = Math.round(buf[i] * (1 - a) + c[0] * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + c[1] * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + c[2] * a);
}
function span(y: number, x0: number, x1: number, c: RGB, a = 1): void {
  const yy = Math.round(y * SS);
  if (yy < 0 || yy >= W) return;
  const xa = Math.max(0, Math.round(x0 * SS));
  const xb = Math.min(W - 1, Math.round(x1 * SS));
  for (let x = xa; x <= xb; x++) blendPx(x, yy, c, a);
}
// Filled polygon, scanline even-odd.
function poly(pts: [number, number][], c: RGB, a = 1): void {
  let yMin = Infinity, yMax = -Infinity;
  for (const p of pts) { yMin = Math.min(yMin, p[1]); yMax = Math.max(yMax, p[1]); }
  for (let y = Math.floor(yMin * SS); y <= Math.ceil(yMax * SS); y++) {
    const fy = y / SS;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= fy && y2 > fy) || (y2 <= fy && y1 > fy)) {
        xs.push(x1 + ((fy - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) span(fy, xs[i], xs[i + 1], c, a);
  }
}
function rect(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
  poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], c, a);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void {
  for (let y = Math.floor((cy - ry) * SS); y <= Math.ceil((cy + ry) * SS); y++) {
    const fy = y / SS;
    const t = (fy - cy) / ry;
    if (Math.abs(t) > 1) continue;
    const dx = rx * Math.sqrt(1 - t * t);
    span(fy, cx - dx, cx + dx, c, a);
  }
}
const circle = (cx: number, cy: number, r: number, c: RGB, a = 1) =>
  ellipse(cx, cy, r, r, c, a);
// Rounded rectangle via corner circles + rects.
function rrect(x: number, y: number, w: number, h: number, r: number, c: RGB, a = 1): void {
  rect(x + r, y, w - 2 * r, h, c, a);
  rect(x, y + r, w, h - 2 * r, c, a);
  circle(x + r, y + r, r, c, a); circle(x + w - r, y + r, r, c, a);
  circle(x + r, y + h - r, r, c, a); circle(x + w - r, y + h - r, r, c, a);
}
// Thick line with round caps.
function capsule(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB, a = 1): void {
  const r = w / 2;
  const xMin = Math.min(x1, x2) - r, xMax = Math.max(x1, x2) + r;
  const yMin = Math.min(y1, y2) - r, yMax = Math.max(y1, y2) + r;
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = Math.floor(yMin * SS); y <= Math.ceil(yMax * SS); y++) {
    const fy = y / SS;
    for (let x = Math.floor(xMin * SS); x <= Math.ceil(xMax * SS); x++) {
      const fx = x / SS;
      let t = ((fx - x1) * dx + (fy - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = x1 + t * dx - fx, py = y1 + t * dy - fy;
      if (px * px + py * py <= r * r) blendPx(x, y, c, a);
    }
  }
}
// Stroked arc (angles in degrees, 0 = east, clockwise because y is down).
function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: RGB, alpha = 1): void {
  const steps = Math.max(8, Math.round(Math.abs(a1 - a0) / 4));
  let prev: [number, number] | null = null;
  for (let i = 0; i <= steps; i++) {
    const t = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    const p: [number, number] = [cx + r * Math.cos(t), cy + r * Math.sin(t)];
    if (prev) capsule(prev[0], prev[1], p[0], p[1], w, c, alpha);
    prev = p;
  }
}
function polyline(pts: [number, number][], w: number, c: RGB, a = 1): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c, a);
  }
}
const outline = (pts: [number, number][], w = 9) =>
  polyline([...pts, pts[0]], w, INK);
// Rotate points around a centre (for leaning dancers).
function rot(pts: [number, number][], cx: number, cy: number, deg: number): [number, number][] {
  const t = (deg * Math.PI) / 180, co = Math.cos(t), si = Math.sin(t);
  return pts.map(([x, y]) => [cx + (x - cx) * co - (y - cy) * si, cy + (x - cx) * si + (y - cy) * co]);
}
const rotPt = (p: [number, number], cx: number, cy: number, deg: number): [number, number] =>
  rot([p], cx, cy, deg)[0];

// A happy face: two dot or closed-arc eyes, open smile, cheeks.
function face(cx: number, cy: number, s: number, closedEyes = false): void {
  if (closedEyes) {
    arc(cx - 34 * s, cy - 6 * s, 17 * s, 200, 340, 9 * s, INK);
    arc(cx + 34 * s, cy - 6 * s, 17 * s, 200, 340, 9 * s, INK);
  } else {
    circle(cx - 34 * s, cy - 10 * s, 11 * s, INK);
    circle(cx + 34 * s, cy - 10 * s, 11 * s, INK);
    circle(cx - 30 * s, cy - 14 * s, 4 * s, WHITE);
    circle(cx + 38 * s, cy - 14 * s, 4 * s, WHITE);
  }
  // open singing smile
  ellipse(cx, cy + 30 * s, 24 * s, 19 * s, INK);
  ellipse(cx, cy + 38 * s, 15 * s, 9 * s, hex('#e05a4e'));
  ellipse(cx - 62 * s, cy + 22 * s, 17 * s, 11 * s, CHEEK, 0.75);
  ellipse(cx + 62 * s, cy + 22 * s, 17 * s, 11 * s, CHEEK, 0.75);
}
function note(x: number, y: number, s: number, c: RGB): void {
  ellipse(x, y, 20 * s, 15 * s, c);
  capsule(x + 18 * s, y - 4 * s, x + 18 * s, y - 78 * s, 9 * s, c);
  poly([[x + 18 * s, y - 78 * s], [x + 52 * s, y - 62 * s], [x + 52 * s, y - 34 * s], [x + 18 * s, y - 50 * s]], c);
}

// ---- background: fridge interior with warm glow --------------------------
for (let y = 0; y < W; y++) {
  const t = y / W;
  for (let x = 0; x < W; x++) {
    const fx = x / SS, fy = y / SS;
    // glow centred on the DJ, plus a bulb glow top-left
    const d1 = Math.hypot(fx - 512, fy - 430) / 620;
    const d2 = Math.hypot(fx - 128, fy - 128) / 420;
    const glow = Math.max(0, 1 - d1) ** 2 * 0.55 + Math.max(0, 1 - d2) ** 2 * 0.5;
    const i = (y * W + x) * 3;
    buf[i] = Math.min(255, WALL_T[0] + (WALL_B[0] - WALL_T[0]) * t + 120 * glow);
    buf[i + 1] = Math.min(255, WALL_T[1] + (WALL_B[1] - WALL_T[1]) * t + 82 * glow);
    buf[i + 2] = Math.min(255, WALL_T[2] + (WALL_B[2] - WALL_T[2]) * t + 30 * glow);
  }
}
// disco dots on the back wall
const dots: [number, number, RGB][] = [
  [210, 300, LABEL_R], [820, 290, LABEL_Y], [150, 470, LABEL_Y], [880, 460, hex('#5ad0ff')],
  [250, 590, hex('#5ad0ff')], [790, 600, LABEL_R], [110, 640, hex('#ff8fd0')], [920, 640, LABEL_Y],
];
for (const [x, y, c] of dots) circle(x, y, 13, c, 0.8);

// top shelf with quiet background jars (sells "fridge", stays dim)
rect(56, 196, 912, 14, SHELF_D);
rect(56, 196, 912, 5, SHELF);
const jar = (x: number, w: number, h: number) => {
  rrect(x, 196 - h, w, h, 12, JAR);
  rect(x + 6, 196 - h - 14, w - 12, 16, JAR_L);
  rect(x + 10, 196 - h + 22, w - 20, 8, JAR_L);
};
jar(84, 62, 96); jar(168, 48, 74); jar(812, 52, 82); jar(884, 64, 104);

// fridge bulb, top-left: cord from the ceiling, screw socket, warm glow
for (const [r, a] of [[104, 0.05], [88, 0.06], [72, 0.07], [58, 0.08]] as [number, number][]) {
  circle(128, 128, r, BULB, a);
}
capsule(128, 34, 128, 74, 9, INK);
rrect(106, 70, 44, 34, 8, INK);
rect(106, 82, 44, 6, FRAME_D);
ellipse(128, 142, 42, 50, BULB);
arc(128, 142, 44, 0, 360, 8, INK);
ellipse(112, 124, 14, 19, BULB_C);

// wall clock at 3:00, top-right, no numbers
circle(896, 118, 58, CLOCK_F);
arc(896, 118, 58, 0, 360, 10, INK);
capsule(896, 118, 896, 78, 11, INK);    // minute hand up
capsule(896, 118, 928, 118, 13, INK);   // hour hand right: three o'clock
circle(896, 118, 9, LABEL_R);

// spotlight cone from the bulb toward the DJ
poly([[150, 150], [300, 700], [760, 700]], BULB, 0.10);

// ---- the DJ: last pizza slice --------------------------------------------
// slice body: crust arc on top, tip pointing down behind the decks
const slicePts: [number, number][] = [];
for (let i = 0; i <= 24; i++) {
  const t = Math.PI + (Math.PI * i) / 24; // left -> top -> right
  slicePts.push([512 + 238 * Math.cos(t), 452 + 238 * Math.sin(t)]);
}
slicePts.push([512, 712]);
poly(slicePts, CHEESE);
// cheese shading along the edges
poly([[512, 712], [300, 330], [356, 300], [512, 640]], CHEESE_D, 0.55);
poly([[512, 712], [724, 330], [668, 300], [512, 640]], CHEESE_D, 0.55);
// crust band
const crustPts: [number, number][] = [];
for (let i = 0; i <= 24; i++) {
  const t = Math.PI + (Math.PI * i) / 24;
  crustPts.push([512 + 238 * Math.cos(t), 452 + 238 * Math.sin(t)]);
}
for (let i = 24; i >= 0; i--) {
  const t = Math.PI + (Math.PI * i) / 24;
  crustPts.push([512 + 182 * Math.cos(t), 452 + 182 * Math.sin(t)]);
}
poly(crustPts, CRUST);
arc(512, 452, 210, 185, 355, 16, CRUST_D, 0.6);
outline(slicePts, 10);
// pepperoni (kept clear of the face)
for (const [x, y, r] of [[366, 486, 38], [658, 486, 38], [512, 602, 36]] as [number, number, number][]) {
  circle(x, y, r, PEP);
  arc(x, y, r, 0, 360, 8, PEP_D);
  circle(x - r * 0.35, y - r * 0.3, r * 0.16, PEP_D);
  circle(x + r * 0.3, y + r * 0.35, r * 0.13, PEP_D);
}
// toasted spots along the crust so it reads as crust, not a helmet
for (const a of [205, 238, 270, 302, 335]) {
  const t = (a * Math.PI) / 180;
  ellipse(512 + 210 * Math.cos(t), 452 + 210 * Math.sin(t), 17, 11, CRUST_D, 0.75);
}
// a cheese drip off the left edge
capsule(338, 512, 326, 592, 28, CHEESE);
circle(326, 596, 16, CHEESE);
// face, eyes closed in the groove
face(512, 408, 1.25, true);

// headphones over the crust
arc(512, 452, 262, 195, 345, 24, INK);
rrect(222, 372, 62, 118, 26, INK);
rrect(740, 372, 62, 118, 26, INK);
rrect(238, 398, 30, 66, 14, LABEL_R);
rrect(756, 398, 30, 66, 14, LABEL_R);

// arms reaching down to the records
capsule(348, 516, 356, 726, 34, CRUST_D);
capsule(676, 516, 668, 726, 34, CRUST_D);

// ---- DJ counter with two vinyl records -----------------------------------
const deckPts: [number, number][] = [[232, 668], [792, 668], [832, 856], [192, 856]];
poly(deckPts, DECK);
poly([[232, 668], [792, 668], [806, 724], [218, 724]], DECK_D);
outline(deckPts, 10);
rect(218, 712, 588, 10, LABEL_Y, 0.85);
const record = (cx: number, cy: number, label: RGB) => {
  circle(cx, cy, 86, VINYL);
  arc(cx, cy, 86, 0, 360, 8, INK);
  arc(cx, cy, 64, 0, 360, 5, VINYL_R);
  arc(cx, cy, 46, 0, 360, 5, VINYL_R);
  circle(cx, cy, 30, label);
  circle(cx, cy, 8, WHITE);
  arc(cx, cy, 74, 205, 285, 9, WHITE, 0.35); // shine
};
record(352, 772,  LABEL_Y);
record(672, 772, LABEL_R);
// hands on the records
circle(356, 730, 30, CRUST);
arc(356, 730, 30, 0, 360, 8, CRUST_D);
circle(668, 730, 30, CRUST);
arc(668, 730, 30, 0, 360, 8, CRUST_D);
// mixer lights between the records
for (let i = 0; i < 5; i++) {
  circle(472 + i * 20, 758 - (i % 3) * 16, 7, [LABEL_R, LABEL_Y, hex('#5ad0ff')][i % 3]);
}
rect(452, 792, 120, 12, DECK_D);

// music notes floating off the decks
note(196, 560, 0.9, NOTE);
note(842, 548, 1.0, NOTE);
note(756, 356, 0.7, hex('#ff8fd0'));

// ---- dance floor shelf ----------------------------------------------------
// crisper drawer front behind the dancers, handle slit in the middle
rrect(150, 866, 724, 84, 16, hex('#0e3d4f'), 0.55);
capsule(452, 892, 572, 892, 12, SHELF, 0.5);
rect(56, 946, 912, 16, SHELF_D);
rect(56, 946, 912, 6, SHELF);
ellipse(512, 968, 430, 20, hex('#0a2e42'), 0.45);

// ---- dancers --------------------------------------------------------------
// Milk carton, left, leaning into the beat, arms up.
{
  const cx = 176, cy = 820, lean = -7;
  // arms behind body
  const a1 = rotPt([110, 800], cx, cy, lean), a2 = rotPt([242, 800], cx, cy, lean);
  capsule(a1[0], a1[1], 74, 702, 24, MILK_D); circle(74, 698, 17, WHITE);
  capsule(a2[0], a2[1], 280, 694, 24, MILK_D); circle(282, 690, 17, WHITE);
  const body = rot([[114, 946], [114, 756], [238, 756], [238, 946]], cx, cy, lean);
  const gable = rot([[114, 756], [146, 706], [206, 706], [238, 756]], cx, cy, lean);
  poly(body, WHITE); poly(gable, MILK_BLUE);
  const band = rot([[114, 884], [238, 884], [238, 946], [114, 946]], cx, cy, lean);
  poly(band, MILK_BLUE);
  outline(body, 9); outline(gable, 9);
  const f = rotPt([176, 806], cx, cy, lean);
  face(f[0], f[1], 0.72, true);
  ellipse(130, 956, 30, 12, INK); ellipse(224, 956, 30, 12, INK);
}
// Egg, centre-left in front of the decks, yolk face.
{
  capsule(392, 884, 330, 806, 20, INK); circle(328, 802, 15, WHITE);
  capsule(468, 884, 528, 800, 20, INK); circle(530, 796, 15, WHITE);
  ellipse(430, 884, 66, 74, WHITE);
  // outline the egg with a stroked ellipse path
  const pts: [number, number][] = [];
  for (let i = 0; i <= 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    pts.push([430 + 66 * Math.cos(t), 884 + 74 * Math.sin(t)]);
  }
  polyline(pts, 9, INK);
  circle(430, 892, 40, YOLK);
  face(430, 884, 0.52, false);
  ellipse(398, 960, 26, 11, INK); ellipse(464, 960, 26, 11, INK);
}
// Pickle, centre-right, leaning the other way.
{
  const cx = 616, cy = 876, lean = 9;
  capsule(576, 884, 520, 800, 20, PICKLE_D); circle(518, 796, 15, PICKLE);
  capsule(656, 884, 714, 796, 20, PICKLE_D); circle(716, 792, 15, PICKLE);
  capsule(cx, 806, cx, 946, 92, PICKLE);
  // outline-ish shading + bumps
  capsule(cx - 30, 820, cx - 30, 932, 16, PICKLE_D, 0.55);
  for (const [x, y] of [[592, 842], [644, 826], [600, 916], [648, 902]] as [number, number][]) {
    circle(x, y, 9, PICKLE_D);
  }
  face(cx + 6, 862, 0.6, true);
  ellipse(584, 960, 26, 11, INK); ellipse(650, 960, 26, 11, INK);
  void lean;
}
// Broccoli, right, big green crown, arms up.
{
  capsule(812, 868, 748, 784, 22, STEM); circle(746, 780, 16, BROC);
  capsule(896, 868, 952, 780, 22, STEM); circle(954, 776, 16, BROC);
  const stem: [number, number][] = [[808, 946], [826, 830], [882, 830], [900, 946]];
  poly(stem, STEM); outline(stem, 9);
  for (const [x, y, r] of [[788, 762, 54], [854, 716, 64], [918, 762, 54], [854, 782, 56]] as [number, number, number][]) {
    circle(x, y, r, BROC);
  }
  for (const [x, y, r] of [[788, 762, 54], [854, 716, 64], [918, 762, 54]] as [number, number, number][]) {
    arc(x, y, r, 180, 360, 9, BROC_D);
  }
  circle(820, 736, 13, BROC_D); circle(888, 706, 15, BROC_D); circle(928, 772, 11, BROC_D);
  face(854, 898, 0.52, true);
  ellipse(822, 956, 28, 12, INK); ellipse(888, 956, 28, 12, INK);
}

// ---- fridge door frame around everything ---------------------------------
rect(0, 0, 1024, 34, FRAME); rect(0, 990, 1024, 34, FRAME);
rect(0, 0, 34, 1024, FRAME); rect(990, 0, 34, 1024, FRAME);
rect(34, 34, 956, 8, FRAME_D); rect(34, 982, 956, 8, FRAME_D);
rect(34, 34, 8, 956, FRAME_D); rect(982, 34, 8, 956, FRAME_D);

// ---- downsample 2x -> 1024 ------------------------------------------------
const raw = Buffer.alloc(S * (1 + S * 3));
for (let y = 0; y < S; y++) {
  const row = y * (1 + S * 3);
  raw[row] = 0; // filter: none
  for (let x = 0; x < S; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          sum += buf[((y * SS + dy) * W + x * SS + dx) * 3 + ch];
        }
      }
      raw[row + 1 + x * 3 + ch] = Math.round(sum / (SS * SS));
    }
  }
}

// ---- PNG encode (stdlib zlib only) ----------------------------------------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB; compression/filter/interlace 0
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
if (png.length > 1048576) throw new Error(`entry.png too large: ${png.length}`);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`wrote ${join(outDir, 'entry.png')} ${S}x${S} ${png.length} bytes`);
