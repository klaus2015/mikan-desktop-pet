/* Generates assets/tray.png (16x16) and assets/icon.png (256x256) — a tiny
 * pixel cat face, written with a hand-rolled PNG encoder so the project
 * needs no image dependencies. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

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
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const C = {
  clear: [0, 0, 0, 0],
  outline: [59, 36, 24, 255],
  fur: [242, 162, 92, 255],
  furLt: [255, 199, 142, 255],
  dark: [43, 33, 24, 255],
  pink: [238, 140, 140, 255],
  cream: [255, 242, 224, 255],
};

function catPixels() {
  const W = 16;
  const H = 16;
  const px = new Array(W * H).fill(C.clear);

  const set = (x, y, c) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    px[y * W + x] = c;
  };

  // ears
  for (let i = 0; i < 4; i++) {
    for (let x = 2 + i; x <= 5; x++) set(x, 3 + i, C.outline);
    for (let x = 10; x <= 13 - i; x++) set(x, 3 + i, C.outline);
  }
  for (let i = 1; i < 4; i++) {
    for (let x = 3 + i; x <= 5; x++) set(x, 4 + i, C.fur);
    for (let x = 10; x <= 12 - i; x++) set(x, 4 + i, C.fur);
  }
  set(4, 5, C.pink);
  set(11, 5, C.pink);

  // head outline
  for (let y = 5; y <= 13; y++) {
    for (let x = 2; x <= 13; x++) {
      const dx = (x - 7.5) / 6.2;
      const dy = (y - 9.5) / 4.8;
      if (dx * dx + dy * dy < 1.35) set(x, y, C.outline);
    }
  }
  for (let y = 6; y <= 12; y++) {
    for (let x = 3; x <= 12; x++) {
      const dx = (x - 7.5) / 5.4;
      const dy = (y - 9.5) / 4.0;
      if (dx * dx + dy * dy < 1.0) set(x, y, C.fur);
    }
  }

  // eyes
  set(5, 9, C.dark);
  set(6, 9, C.dark);
  set(9, 9, C.dark);
  set(10, 9, C.dark);
  set(5, 10, C.dark);
  set(10, 10, C.dark);

  // muzzle + nose
  set(7, 11, C.pink);
  set(8, 11, C.pink);
  set(7, 12, C.cream);
  set(8, 12, C.cream);

  // forehead stripe
  set(7, 6, C.furLt);
  set(8, 6, C.furLt);

  return { W, H, px };
}

function upscale(W, H, px, factor) {
  const W2 = W * factor;
  const H2 = H * factor;
  const buf = Buffer.alloc(W2 * H2 * 4);
  for (let y = 0; y < H2; y++) {
    for (let x = 0; x < W2; x++) {
      const c = px[Math.floor(y / factor) * W + Math.floor(x / factor)];
      const i = (y * W2 + x) * 4;
      buf[i] = c[0];
      buf[i + 1] = c[1];
      buf[i + 2] = c[2];
      buf[i + 3] = c[3];
    }
  }
  return { buf, W2, H2 };
}

const outDir = path.join(__dirname, '..', 'assets');
fs.mkdirSync(outDir, { recursive: true });

const { W, H, px } = catPixels();

const tray = upscale(W, H, px, 1);
fs.writeFileSync(path.join(outDir, 'tray.png'), encodePNG(tray.W2, tray.H2, tray.buf));

const icon = upscale(W, H, px, 16);
fs.writeFileSync(path.join(outDir, 'icon.png'), encodePNG(icon.W2, icon.H2, icon.buf));

console.log('wrote assets/tray.png (16x16) and assets/icon.png (256x256)');
