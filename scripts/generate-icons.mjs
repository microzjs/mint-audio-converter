import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const svgPath = path.join(rootDir, 'public', 'icon.svg');
const buildDir = path.join(rootDir, 'build');

fs.mkdirSync(buildDir, { recursive: true });
fs.copyFileSync(svgPath, path.join(buildDir, 'icon.svg'));

const svgBuffer = fs.readFileSync(svgPath);

// Generate 512x512 PNG for build resources
const png512Path = path.join(buildDir, 'icon.png');
await sharp(svgBuffer).resize(512, 512).png().toFile(png512Path);
console.log('[generate-icons] Created build/icon.png');

// Generate multi-size ICO for Windows
const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoBuffers = await Promise.all(
  icoSizes.map((size) => sharp(svgBuffer).resize(size, size).png().toBuffer())
);
const icoData = await pngToIco(icoBuffers);
fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoData);
console.log('[generate-icons] Created build/icon.ico');

// Update Android mipmap icons if android/ folder exists
const androidResDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(androidResDir)) {
  const mipmaps = [
    { dir: 'mipmap-mdpi', size: 48 },
    { dir: 'mipmap-hdpi', size: 72 },
    { dir: 'mipmap-xhdpi', size: 96 },
    { dir: 'mipmap-xxhdpi', size: 144 },
    { dir: 'mipmap-xxxhdpi', size: 192 },
  ];
  for (const { dir, size } of mipmaps) {
    const outDir = path.join(androidResDir, dir);
    if (!fs.existsSync(outDir)) continue;
    await sharp(svgBuffer).resize(size, size).png().toFile(path.join(outDir, 'ic_launcher.png'));
    await sharp(svgBuffer).resize(size, size).png().toFile(path.join(outDir, 'ic_launcher_round.png'));
    // Adaptive foreground icon (slightly padded)
    const fgSize = Math.round(size * 2.25);
    const inner = Math.round(fgSize * 0.64);
    const pad = Math.round((fgSize - inner) / 2);
    const innerBuf = await sharp(svgBuffer).resize(inner, inner).png().toBuffer();
    await sharp({
      create: {
        width: fgSize,
        height: fgSize,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: innerBuf, top: pad, left: pad }])
      .png()
      .toFile(path.join(outDir, 'ic_launcher_foreground.png'));
  }
  console.log('[generate-icons] Updated Android mipmap icons');
}
