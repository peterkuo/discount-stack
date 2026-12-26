// Original layered discount-tag artwork for Discount Stacker.
// Pure Node PNG generator with 2x2 supersampling (zero external dependencies).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function mix(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    bg[0] + (fg[0] - bg[0]) * a,
    bg[1] + (fg[1] - bg[1]) * a,
    bg[2] + (fg[2] - bg[2]) * a
  ];
}

function roundedBoxSDF(x, y, cx, cy, hw, hh, r) {
  const dx = Math.abs(x - cx) - hw + r;
  const dy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function segmentSDF(px, py, ax, ay, bx, by) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

const SAGE = [0x2f, 0x5a, 0x46];
const SAGE_DARK = [0x23, 0x44, 0x35];
const PAPER = [0xf7, 0xf4, 0xec];
const PAPER_DIM = [0xdc, 0xd8, 0xcc];
const TERRACOTTA = [0xb8, 0x5e, 0x37];

function sample(u, v) {
  // Subtle rounded-square base (subtle vignette ring for maskable/iOS harmony)
  let c = SAGE;
  const edge = Math.hypot(u - 0.5, v - 0.5);
  if (edge > 0.42) c = mix(c, SAGE_DARK, Math.min(1, (edge - 0.42) * 1.4));

  // Back stacked card (tilted slightly right, muted terracotta)
  const cos1 = Math.cos(-0.18), sin1 = Math.sin(-0.18);
  const rx1 = (u - 0.54) * cos1 - (v - 0.44) * sin1 + 0.54;
  const ry1 = (u - 0.54) * sin1 + (v - 0.44) * cos1 + 0.44;
  if (roundedBoxSDF(rx1, ry1, 0.55, 0.43, 0.23, 0.20, 0.055) <= 0) {
    c = TERRACOTTA;
  }

  // Middle stacked card (soft stone paper)
  const cos2 = Math.cos(-0.08), sin2 = Math.sin(-0.08);
  const rx2 = (u - 0.50) * cos2 - (v - 0.49) * sin2 + 0.50;
  const ry2 = (u - 0.50) * sin2 + (v - 0.49) * cos2 + 0.49;
  if (roundedBoxSDF(rx2, ry2, 0.51, 0.49, 0.24, 0.21, 0.055) <= 0) {
    c = PAPER_DIM;
  }

  // Front crisp receipt/tag card
  const dCard = roundedBoxSDF(u, v, 0.47, 0.55, 0.25, 0.21, 0.06);
  if (dCard <= 0) {
    c = PAPER;
    // Crisp % mark in deep sage on the front card
    const slash = segmentSDF(u, v, 0.37, 0.65, 0.57, 0.45);
    const dot1 = Math.abs(Math.hypot(u - 0.39, v - 0.47) - 0.044);
    const dot2 = Math.abs(Math.hypot(u - 0.55, v - 0.63) - 0.044);
    if (slash < 0.025 || dot1 < 0.021 || dot2 < 0.021) {
      c = SAGE;
    }
  }
  return c;
}

mkdirSync('icons', { recursive: true });
const force = process.argv.includes('--force');
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const offsets = [0.25, 0.75];
  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1);
    data[rowStart] = 0;
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0;
      for (const oy of offsets) {
        for (const ox of offsets) {
          const [sr, sg, sb] = sample((x + ox) / n, (y + oy) / n);
          r += sr; g += sg; b += sb;
        }
      }
      const p = rowStart + 1 + x * 3;
      data[p] = Math.round(r / 4);
      data[p + 1] = Math.round(g / 4);
      data[p + 2] = Math.round(b / 4);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png, force ? undefined : { flag: 'wx' });
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
