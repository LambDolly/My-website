// Optional offline export. Keep the private camera files outside the public site.
// node scripts/build-images.cjs /path/to/image
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
if (!process.argv[2]) throw new Error('Supply the original image directory.');
const source = fs.realpathSync(process.argv[2]);
if (source === root || source.startsWith(root + path.sep)) {
  throw new Error('Use originals from outside the site.');
}
const files = new Map(fs.readdirSync(source).map(name => [name.normalize('NFC'), name]));
const album = [
  '花.JPG', '海鸥.JPG', '波士顿教堂.JPG', '海.jpg', 'BUbeach.jpg', 'IMG_3130.JPG',
  'IMG_3860.JPG', '_L0A5812-已增强-降噪.jpg', 'IMG_9378.JPG', 'IMG_9386.JPG', '秋天.jpeg', '红叶.jpeg'
];
function original(name) {
  if (!files.has(name)) throw new Error('Missing source ' + name);
  return sharp(path.join(source, files.get(name)), { failOn: 'error' }).rotate();
}
async function save(image, file) {
  const data = await image.toBuffer();
  const metadata = await sharp(data).metadata();
  if (metadata.exif || metadata.xmp || metadata.iptc || metadata.comments?.length) {
    throw new Error('Unexpected metadata in ' + file);
  }
  const out = path.join(root, 'assets', file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, data);
  console.log(file, metadata.width, metadata.height, data.length);
}
async function build() {
  const lamb = files.has('小羊logo.png') ? '小羊logo.png' : '羊图标 100.png';
  await save(original(lamb).png({ compressionLevel: 9 }), 'images/lamb.png');
  for (const [width, suffix] of [[1360, ''], [1854, '@2x']]) {
    await save(original('个人照侧面.JPG').resize({ width, withoutEnlargement: true })
      .webp({ quality: 91, effort: 5 }), 'images/portrait' + suffix + '.webp');
  }
  for (const [i, file] of album.entries()) {
    const num = String(i + 1).padStart(2, '0');
    // Preserve the complete image. CSS determines the crop for each viewport.
    for (const [suffix, width, height, fit, quality] of [
      ['', 384, 304, 'outside', 82],
      ['@2x', 816, 640, 'outside', 85],
      ['-full', 2560, 2560, 'inside', 92]
    ]) {
      let photo = original(file).resize({ width, height, fit, withoutEnlargement: true });
      // Send a standard color profile, never the source metadata.
      if (file === '花.JPG' || file === '海.jpg') photo = photo.withIccProfile('p3');
      await save(photo.webp({ quality, effort: 5, smartSubsample: true }),
        'gallery/' + num + suffix + '.webp');
    }
  }
}
build().catch(error => { console.error(error.message); process.exitCode = 1; });
