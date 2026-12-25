// node sheet.mjs out.jpg columns width file...   one contact sheet from pictures
import sharp from 'sharp';

const [, , out, columns, width, ...files] = process.argv;
const w = Number(width);
const h = Math.round(w * 0.8);
const tiles = await Promise.all(files.map(async (f, i) => ({
  input: await sharp(f).resize(w, h, { fit: 'contain', background: '#dde5e2' }).png().toBuffer(),
  left: (i % columns) * w,
  top: Math.floor(i / columns) * h,
})));
await sharp({
  create: {
    width: columns * w, height: Math.ceil(files.length / columns) * h, channels: 3, background: '#dde5e2',
  },
}).composite(tiles).jpeg({ quality: 86 }).toFile(out);
