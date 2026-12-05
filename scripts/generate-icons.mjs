// Generates all platform icons from the single source of truth, assets/icon-master.svg:
// - assets/icons/<N>x<N>.png - hicolor icons installed by the .deb maker and used as the Linux window icon
// - assets/icon.ico          - Windows app/setup icon (NSIS installer)
// - assets/icon.icns         - macOS app icon
// - public/icon.png          - renderer favicon
// To update the icons: edit assets/icon-master.svg, run `npm run icons`, then commit the
// regenerated files. They stay committed so packaging and CI never need an image toolchain.

import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const masterSvg = path.resolve('assets/icon-master.svg');
const pngDir = path.resolve('assets/icons');
const icoPath = path.resolve('assets/icon.ico');
const icnsPath = path.resolve('assets/icon.icns');
const faviconPath = path.resolve('public/icon.png');

const pngSizes = [16, 24, 32, 48, 64, 96, 128, 256, 512, 1024];
const icoSizes = [16, 24, 32, 48, 64, 96, 128, 256];
const icnsTypes = [
  ['icp4', 16],
  ['ic11', 32],
  ['icp5', 32],
  ['ic12', 64],
  ['icp6', 64],
  ['ic07', 128],
  ['ic13', 256],
  ['ic08', 256],
  ['ic14', 512],
  ['ic09', 512],
  ['ic10', 1024],
];

const pngCache = new Map();

const pngAt = async (size) => {
  if (!pngCache.has(size)) {
    pngCache.set(size, await sharp(masterSvg).resize(size, size).png().toBuffer());
  }
  return pngCache.get(size);
};

const writeHicolorPngs = async () => {
  await fs.mkdir(pngDir, { recursive: true });
  for (const size of pngSizes) {
    await fs.writeFile(path.join(pngDir, `${size}x${size}.png`), await pngAt(size));
  }
};

const buildIco = async () => {
  const images = [];
  for (const size of icoSizes) {
    images.push({ size, png: await pngAt(size) });
  }

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  const payloads = [];
  let offset = header.length + images.length * 16;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size % 256, 0);
    entry.writeUInt8(size % 256, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    payloads.push(png);
    offset += png.length;
  }

  return Buffer.concat([header, ...entries, ...payloads]);
};

const buildIcns = async () => {
  const chunks = [];
  for (const [type, size] of icnsTypes) {
    const png = await pngAt(size);
    const entryHeader = Buffer.alloc(8);
    entryHeader.write(type, 0, 4, 'ascii');
    entryHeader.writeUInt32BE(png.length + 8, 4);
    chunks.push(entryHeader, png);
  }

  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(8);
  header.write('icns', 0, 4, 'ascii');
  header.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([header, body]);
};

await writeHicolorPngs();
await fs.writeFile(icoPath, await buildIco());
await fs.writeFile(icnsPath, await buildIcns());
await fs.writeFile(faviconPath, await pngAt(256));
