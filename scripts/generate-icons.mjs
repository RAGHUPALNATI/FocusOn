import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 32, 48, 128];
const OUT_DIR = path.resolve(process.cwd(), 'public', 'icon');

const COLORS = {
  violet: [0x76, 0x55, 0xd9, 255],
  deepViolet: [0x62, 0x41, 0xc8, 255],
  lightViolet: [0xf0, 0xeb, 0xff, 255],
  white: [0xff, 0xff, 0xff, 255],
  transparent: [0, 0, 0, 0],
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function blend(dst, src, alpha) {
  const a = clamp(alpha, 0, 1) * (src[3] / 255);
  if (a <= 0) return dst;
  const da = dst[3] / 255;
  const outA = a + da * (1 - a);
  if (outA <= 0) return [0, 0, 0, 0];
  return [
    Math.round((src[0] * a + dst[0] * da * (1 - a)) / outA),
    Math.round((src[1] * a + dst[1] * da * (1 - a)) / outA),
    Math.round((src[2] * a + dst[2] * da * (1 - a)) / outA),
    Math.round(outA * 255),
  ];
}

function roundedRectSdf(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isInsideShield(nx, ny) {
  // Normalized coordinates in [0, 128]
  // Shield top: flat/pointed crown at (64, 22), shoulders (32, 36) and (96, 36),
  // straight sides down to (32, 62) / (96, 62), curved taper to (64, 106).
  if (ny < 22 || ny > 106 || nx < 32 || nx > 96) return false;
  const dx = Math.abs(nx - 64);
  if (ny < 36) {
    const t = (ny - 22) / (36 - 22);
    return dx <= t * 32;
  }
  if (ny <= 60) {
    return dx <= 32;
  }
  const t = (ny - 60) / (106 - 60);
  const maxDx = 32 * Math.pow(1 - t * t, 0.85);
  return dx <= maxDx;
}

function sampleColor(nx, ny) {
  let color = COLORS.transparent;

  const bgDist = roundedRectSdf(nx, ny, 64, 64, 64, 64, 28);
  if (bgDist <= 0.5) {
    color = blend(color, COLORS.violet, clamp(0.5 - bgDist, 0, 1));
  } else {
    return color;
  }

  if (isInsideShield(nx, ny)) {
    color = blend(color, COLORS.white, 1);
  }

  const clockR = Math.hypot(nx - 64, ny - 63);
  if (clockR <= 19.5) {
    color = blend(color, COLORS.violet, 1);
  }
  if (clockR <= 14.5) {
    color = blend(color, COLORS.lightViolet, 1);
  }

  const h1 = distToSegment(nx, ny, 64, 63, 64, 53);
  const h2 = distToSegment(nx, ny, 64, 63, 71, 67.5);
  const handDist = Math.min(h1, h2);
  if (handDist <= 2.6) {
    color = blend(color, COLORS.deepViolet, 1);
  }

  return color;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // no filter
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = size <= 32 ? 4 : 3;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      const count = samples * samples;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const nx = ((x + (sx + 0.5) / samples) / size) * 128;
          const ny = ((y + (sy + 0.5) / samples) / size) * 128;
          const c = sampleColor(nx, ny);
          const ca = c[3] / 255;
          r += c[0] * ca;
          g += c[1] * ca;
          b += c[2] * ca;
          a += ca;
        }
      }

      const idx = (y * size + x) * 4;
      if (a > 0) {
        rgba[idx] = Math.round(r / a);
        rgba[idx + 1] = Math.round(g / a);
        rgba[idx + 2] = Math.round(b / a);
        rgba[idx + 3] = Math.round((a / count) * 255);
      }
    }
  }

  return encodePng(size, rgba);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
  const png = renderIcon(size);
  const outPath = path.join(OUT_DIR, `${size}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
