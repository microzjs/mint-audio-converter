import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import type { AudioEditParams, ConversionSettings } from './types';
import { getFileExt, getFormatInfo, stripFileExt } from './formatConfig';

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

async function ensureFfmpegLoaded(onStatus?: (msg: string) => void): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    onStatus?.('正在初始化离线音频引擎…');
    const ffmpeg = new FFmpeg();
    // Always load strictly from locally bundled app assets — zero internet required!
    const baseUrl = new URL('./ffmpeg/', window.location.href).href;
    await ffmpeg.load({
      coreURL: `${baseUrl}ffmpeg-core.js`,
      wasmURL: `${baseUrl}ffmpeg-core.wasm`,
    });
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();

  try {
    return await loadPromise;
  } catch (err) {
    loadPromise = null;
    throw err;
  }
}

function buildWasmArgs(
  inputName: string,
  outputName: string,
  settings: ConversionSettings,
  edit: AudioEditParams,
  duration: number
): string[] {
  const args: string[] = [];

  const hasTrimStart = edit.trimStart > 0.01;
  const hasTrimEnd = edit.trimEnd > 0 && (!duration || edit.trimEnd < duration - 0.05);

  if (hasTrimStart) {
    args.push('-ss', edit.trimStart.toFixed(3));
  }

  args.push('-i', inputName);

  if (hasTrimEnd) {
    const clipLen = Math.max(0.1, edit.trimEnd - (hasTrimStart ? edit.trimStart : 0));
    args.push('-t', clipLen.toFixed(3));
  }

  // Strip video stream so video-to-audio extraction outputs pure audio
  args.push('-vn');

  const filters: string[] = [];
  if (Math.abs(edit.volumeDb) >= 0.1) {
    filters.push(`volume=${edit.volumeDb.toFixed(1)}dB`);
  }

  const effectiveDuration = hasTrimEnd
    ? Math.max(0.1, edit.trimEnd - (hasTrimStart ? edit.trimStart : 0))
    : duration > 0
    ? Math.max(0.1, duration - (hasTrimStart ? edit.trimStart : 0))
    : 0;

  if (edit.fadeIn > 0.01) {
    const d = effectiveDuration > 0 ? Math.min(edit.fadeIn, effectiveDuration / 2) : edit.fadeIn;
    filters.push(`afade=t=in:st=0:d=${d.toFixed(2)}`);
  }
  if (edit.fadeOut > 0.01 && effectiveDuration > 0) {
    const d = Math.min(edit.fadeOut, effectiveDuration / 2);
    const st = Math.max(0, effectiveDuration - d);
    filters.push(`afade=t=out:st=${st.toFixed(2)}:d=${d.toFixed(2)}`);
  }

  if (filters.length > 0) {
    args.push('-af', filters.join(','));
  }

  if (settings.sampleRate !== 'original') {
    args.push('-ar', settings.sampleRate);
  }
  if (settings.channels !== 'original') {
    args.push('-ac', settings.channels);
  }

  switch (settings.format) {
    case 'mp3':
      args.push('-c:a', 'libmp3lame', '-b:a', settings.bitrate || '192k');
      break;
    case 'wav':
      args.push('-c:a', 'pcm_s16le');
      break;
    case 'flac':
      args.push('-c:a', 'flac', '-compression_level', '5');
      break;
    case 'm4a':
      args.push('-c:a', 'aac', '-b:a', settings.bitrate || '192k', '-movflags', '+faststart');
      break;
    case 'ogg':
      args.push('-c:a', 'libvorbis', '-b:a', settings.bitrate || '192k');
      break;
    case 'opus':
      args.push('-c:a', 'libopus', '-b:a', settings.bitrate || '128k');
      break;
    case 'aiff':
      args.push('-c:a', 'pcm_s16be');
      break;
  }

  args.push(outputName);
  return args;
}

export async function convertWithWasm(params: {
  file: File;
  duration: number;
  settings: ConversionSettings;
  edit: AudioEditParams;
  onProgress: (progress: number) => void;
}): Promise<{ blob: Blob; outputName: string; outputSize: number }> {
  const { file, duration, settings, edit, onProgress } = params;
  onProgress(2);
  const ffmpeg = await ensureFfmpegLoaded();
  onProgress(8);

  const inExt = getFileExt(file.name) || 'bin';
  const formatInfo = getFormatInfo(settings.format);
  const token = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const vfsIn = `in_${token}.${inExt}`;
  const vfsOut = `out_${token}.${formatInfo.ext}`;

  const progressHandler = ({ progress }: { progress: number }) => {
    if (Number.isFinite(progress) && progress >= 0) {
      const pct = Math.min(98, Math.max(10, Math.round(10 + progress * 88)));
      onProgress(pct);
    }
  };

  let logTail = '';
  const logHandler = ({ message }: { message: string }) => {
    logTail = (logTail + '\n' + message).slice(-1200);
  };

  ffmpeg.on('progress', progressHandler);
  ffmpeg.on('log', logHandler);

  try {
    const fileData = await fetchFile(file);
    await ffmpeg.writeFile(vfsIn, fileData);
    onProgress(12);

    const args = buildWasmArgs(vfsIn, vfsOut, settings, edit, duration);
    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      const lastLine = logTail.trim().split('\n').pop() || `编码退出码 ${exitCode}`;
      throw new Error(`转换失败：${lastLine}`);
    }

    const outData = await ffmpeg.readFile(vfsOut);
    const bytes = outData instanceof Uint8Array ? outData : new TextEncoder().encode(String(outData));
    const safeBytes = new Uint8Array(bytes.byteLength);
    safeBytes.set(bytes);
    const blob = new Blob([safeBytes], { type: formatInfo.mime });
    const outputName = `${stripFileExt(file.name)}.${formatInfo.ext}`;

    onProgress(100);
    return {
      blob,
      outputName,
      outputSize: blob.size,
    };
  } finally {
    ffmpeg.off('progress', progressHandler);
    ffmpeg.off('log', logHandler);
    await ffmpeg.deleteFile(vfsIn).catch(() => {});
    await ffmpeg.deleteFile(vfsOut).catch(() => {});
  }
}

export function terminateWasmEngine(): void {
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {}
    ffmpegInstance = null;
    loadPromise = null;
  }
}
