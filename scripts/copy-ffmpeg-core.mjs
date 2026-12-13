import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const targetDir = path.join(rootDir, 'public', 'ffmpeg');

const esmDir = path.join(rootDir, 'node_modules', '@ffmpeg', 'core', 'dist', 'esm');
const umdDir = path.join(rootDir, 'node_modules', '@ffmpeg', 'core', 'dist', 'umd');
const sourceDir = fs.existsSync(esmDir) ? esmDir : umdDir;

if (!fs.existsSync(sourceDir)) {
  console.log('[copy-ffmpeg-core] @ffmpeg/core not installed yet, skipping.');
  process.exit(0);
}

fs.mkdirSync(targetDir, { recursive: true });

for (const file of ['ffmpeg-core.js', 'ffmpeg-core.wasm']) {
  const src = path.join(sourceDir, file);
  const dst = path.join(targetDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst);
    console.log(`[copy-ffmpeg-core] Copied ${file} -> public/ffmpeg/${file}`);
  }
}

