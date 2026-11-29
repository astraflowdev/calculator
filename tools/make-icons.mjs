// Draws the app icons as PNGs with no dependencies: node tools/make-icons.mjs
// A purple-to-indigo square with a white "=" sign. Full-bleed so it works as a maskable icon.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

const A = [0x7c, 0x3a, 0xed], B = [0x4f, 0x46, 0xe5];
function pixel(x, y, size) {
  const t = (x + y) / (2 * size);
  let rgb = A.map((a, i) => Math.round(a + (B[i] - a) * t));
  // "=" sign inside the maskable safe zone (centre 60%)
  const u = x / size, v = y / size;
  const inBarX = u > 0.32 && u < 0.68;
  const bar1 = v > 0.39 && v < 0.46, bar2 = v > 0.54 && v < 0.61;
  if (inBarX && (bar1 || bar2)) rgb = [255, 255, 255];
  return rgb;
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  let o = 0;
  for (let y = 0; y < size; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < size; x++) for (const c of pixel(x, y, size)) raw[o++] = c;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}

const out = new URL("../icons/", import.meta.url);
for (const [name, size] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180]]) {
  writeFileSync(new URL(name, out), png(size));
  console.log("wrote icons/" + name);
}
