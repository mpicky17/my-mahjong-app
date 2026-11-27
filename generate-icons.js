// generate-icons.js
// Generates icon-192.png and icon-512.png using only Node.js built-ins.
// Run once with: node generate-icons.js
// Produces a felt-green icon with an ivory mahjong tile showing three diagonal dots.

const fs   = require('fs');
const zlib = require('zlib');

function generateIcon(size) {
  const felt  = { r: 0x14, g: 0x53, b: 0x2d };
  const ivory = { r: 0xff, g: 0xfd, b: 0xf5 };
  const edge  = { r: 0xd6, g: 0xd1, b: 0xbf };
  const dots  = [
    { r: 0x1d, g: 0x4e, b: 0xd8 }, // blue
    { r: 0xb9, g: 0x1c, b: 0x1c }, // red
    { r: 0x15, g: 0x80, b: 0x3d }, // green
  ];

  const pixels = new Uint8Array(size * size * 4);
  function setPixel(x, y, c) {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const i = (y * size + x) * 4;
    pixels[i] = c.r; pixels[i + 1] = c.g; pixels[i + 2] = c.b; pixels[i + 3] = 255;
  }

  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) setPixel(x, y, felt);

  // Rounded-rect tile (with a darker "edge" offset below for depth)
  function roundRect(x0, y0, w, h, r, color) {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const cx = x < x0 + r ? x0 + r : x > x0 + w - r ? x0 + w - r : x;
        const cy = y < y0 + r ? y0 + r : y > y0 + h - r ? y0 + h - r : y;
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) setPixel(x, y, color);
      }
    }
  }
  const tw = Math.round(size * 0.52), th = Math.round(size * 0.68);
  const tx = Math.round((size - tw) / 2), ty = Math.round((size - th) / 2) - Math.round(size * 0.02);
  const tr = Math.round(size * 0.07);
  roundRect(tx, ty + Math.round(size * 0.04), tw, th, tr, edge);
  roundRect(tx, ty, tw, th, tr, ivory);

  // Three dots on a diagonal
  const dr = size * 0.075;
  const pts = [
    { x: tx + tw * 0.27, y: ty + th * 0.22 },
    { x: tx + tw * 0.50, y: ty + th * 0.50 },
    { x: tx + tw * 0.73, y: ty + th * 0.78 },
  ];
  pts.forEach((p, k) => {
    for (let y = Math.floor(p.y - dr); y <= Math.ceil(p.y + dr); y++)
      for (let x = Math.floor(p.x - dr); x <= Math.ceil(p.x + dr); x++) {
        const d = Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2);
        if (d <= dr && d >= dr * 0.45) setPixel(x, y, dots[k]);
        else if (d < dr * 0.25) setPixel(x, y, dots[k]);
      }
  });

  return pixels;
}

// ── PNG encoding (pure Node.js, no npm) ──────────────────────────────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c;
  }
  return t;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function u32(n) {
  return Buffer.from([(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
}

function chunk(type, data) {
  const t   = Buffer.from(type, 'ascii');
  const d   = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const crc = crc32(Buffer.concat([t, d]));
  return Buffer.concat([u32(d.length), t, d, u32(crc)]);
}

function encodePNG(pixels, size) {
  const sig  = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = chunk('IHDR', Buffer.concat([u32(size), u32(size), Buffer.from([8, 6, 0, 0, 0])]));
  const raw = [];
  for (let y = 0; y < size; y++) {
    raw.push(0);
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      raw.push(pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]);
    }
  }
  const idat = chunk('IDAT', zlib.deflateSync(Buffer.from(raw), { level: 6 }));
  const iend = chunk('IEND', Buffer.alloc(0));
  return Buffer.concat([sig, ihdr, idat, iend]);
}

for (const size of [192, 512]) {
  const filename = `icon-${size}.png`;
  fs.writeFileSync(filename, encodePNG(generateIcon(size), size));
  console.log(`Created ${filename}`);
}
