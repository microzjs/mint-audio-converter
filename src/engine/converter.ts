import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { AudioTask, ConversionSettings } from './types';
import { convertWithWasm, terminateWasmEngine } from './wasmConverter';

export type RuntimePlatform = 'windows' | 'android' | 'web';

export function detectPlatform(): RuntimePlatform {
  if (typeof window !== 'undefined' && window.electronAPI) {
    return 'windows';
  }
  if (Capacitor.isNativePlatform()) {
    return 'android';
  }
  return 'web';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('读取转换结果失败'));
    reader.readAsDataURL(blob);
  });
}

export async function saveBlobToAndroid(
  blob: Blob,
  filename: string
): Promise<{ uri: string; displayPath: string }> {
  const base64 = await blobToBase64(blob);
  const safeName = filename.replace(/[\\/:*?"<>|]/g, '_');
  const folder = 'MintAudio';
  const relPath = `${folder}/${safeName}`;

  try {
    await Filesystem.mkdir({
      path: folder,
      directory: Directory.Documents,
      recursive: true,
    });
  } catch {
    // Directory already exists
  }

  const result = await Filesystem.writeFile({
    path: relPath,
    data: base64,
    directory: Directory.Documents,
    recursive: true,
  });

  return {
    uri: result.uri,
    displayPath: `文档/MintAudio/${safeName}`,
  };
}

export async function shareAndroidFile(blob: Blob, filename: string, existingUri?: string): Promise<void> {
  let uri = existingUri;
  if (!uri) {
    const base64 = await blobToBase64(blob);
    const safeName = filename.replace(/[\\/:*?"<>|]/g, '_');
    const cached = await Filesystem.writeFile({
      path: `share/${safeName}`,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    uri = cached.uri;
  }

  await Share.share({
    title: filename,
    text: `由薄荷音频转换生成：${filename}`,
    url: uri,
    dialogTitle: '分享音频文件',
  });
}

export function triggerWebDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export interface ConvertTaskResult {
  outputName: string;
  outputSize: number;
  outputPath?: string;
  outputBlob?: Blob;
  outputUrl?: string;
  savedToDevice?: boolean;
}

export async function convertTask(
  task: AudioTask,
  settings: ConversionSettings,
  onProgress: (progress: number) => void
): Promise<ConvertTaskResult> {
  const platform = detectPlatform();

  // 1. Windows Electron: native FFmpeg engine (ultra-fast, direct disk I/O)
  if (platform === 'windows' && window.electronAPI && task.filePath) {
    const unsubscribe = window.electronAPI.onProgress(({ taskId, progress }) => {
      if (taskId === task.id) {
        onProgress(progress);
      }
    });
    try {
      const res = await window.electronAPI.convertAudio({
        taskId: task.id,
        inputPath: task.filePath,
        outputDir: settings.outputDir,
        format: settings.format,
        bitrate: settings.bitrate,
        sampleRate: settings.sampleRate,
        channels: settings.channels,
        trimStart: task.edit.trimStart,
        trimEnd: task.edit.trimEnd,
        volumeDb: task.edit.volumeDb,
        fadeIn: task.edit.fadeIn,
        fadeOut: task.edit.fadeOut,
        duration: task.duration,
      });
      return {
        outputName: res.outputName,
        outputSize: res.outputSize,
        outputPath: res.outputPath,
        outputUrl: window.electronAPI.getMediaUrl(res.outputPath),
        savedToDevice: true,
      };
    } finally {
      unsubscribe();
    }
  }

  // 2. Android Capacitor & Web: 100% offline local WASM FFmpeg engine
  if (!task.file) {
    throw new Error('缺少源文件数据，请重新添加文件。');
  }

  const { blob, outputName, outputSize } = await convertWithWasm({
    file: task.file,
    duration: task.duration,
    settings,
    edit: task.edit,
    onProgress,
  });

  const outputUrl = URL.createObjectURL(blob);

  if (platform === 'android') {
    const saved = await saveBlobToAndroid(blob, outputName);
    return {
      outputName,
      outputSize,
      outputPath: saved.uri,
      outputBlob: blob,
      outputUrl,
      savedToDevice: true,
    };
  }

  return {
    outputName,
    outputSize,
    outputBlob: blob,
    outputUrl,
    savedToDevice: false,
  };
}

export async function cancelTask(taskId: string): Promise<void> {
  if (window.electronAPI) {
    await window.electronAPI.cancelConversion(taskId);
  } else {
    terminateWasmEngine();
  }
}
