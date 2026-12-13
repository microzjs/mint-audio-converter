export type OutputFormat = 'mp3' | 'wav' | 'flac' | 'm4a' | 'ogg' | 'opus' | 'aiff';

export type SampleRateOption = 'original' | '48000' | '44100' | '32000' | '22050';
export type ChannelOption = 'original' | '2' | '1';

export interface ConversionSettings {
  format: OutputFormat;
  bitrate: string;
  sampleRate: SampleRateOption;
  channels: ChannelOption;
  outputDir: string | null; // Windows Electron only; null means same folder as source
}

export interface AudioEditParams {
  trimStart: number; // seconds
  trimEnd: number;   // seconds (0 means full duration)
  volumeDb: number;  // -20 to +20 dB
  fadeIn: number;    // seconds (0 to 10)
  fadeOut: number;   // seconds (0 to 10)
}

export type TaskStatus = 'idle' | 'converting' | 'done' | 'error';

export interface AudioTask {
  id: string;
  name: string;
  sourceExt: string;
  isVideo: boolean;
  size: number;
  duration: number;
  sampleRate?: number;
  channels?: number;
  bitrate?: number;
  codec?: string;
  // Source references
  file?: File;           // Web / Android Capacitor
  filePath?: string;     // Windows Electron native path
  previewUrl?: string;   // Object URL or mint-media:// URL
  // Per-file editing parameters
  edit: AudioEditParams;
  // Conversion state
  status: TaskStatus;
  progress: number;
  error?: string;
  // Output result
  outputFormat?: OutputFormat;
  outputName?: string;
  outputSize?: number;
  outputPath?: string;   // Windows native path or Android saved URI/path
  outputBlob?: Blob;     // Web / Android in-memory result for replay/re-save
  outputUrl?: string;    // Preview URL for converted file
  savedToDevice?: boolean;
}

export interface ElectronAPI {
  getAppInfo: () => Promise<{
    platform: string;
    version: string;
    isElectron: boolean;
    ffmpegAvailable: boolean;
  }>;
  pickFiles: () => Promise<Array<{ path: string; name: string; size: number }>>;
  pickOutputDir: () => Promise<string | null>;
  statFile: (filePath: string) => Promise<{ path: string; name: string; size: number } | null>;
  probeFile: (filePath: string) => Promise<{
    duration: number;
    bitrate: number;
    sampleRate: number;
    channels: number;
    codec: string;
  }>;
  readPreviewChunk: (filePath: string) => Promise<Uint8Array | null>;
  getPathForFile: (file: File) => string;
  getMediaUrl: (filePath: string) => string;
  convertAudio: (payload: {
    taskId: string;
    inputPath: string;
    outputDir: string | null;
    format: OutputFormat;
    bitrate: string;
    sampleRate: SampleRateOption;
    channels: ChannelOption;
    trimStart: number;
    trimEnd: number;
    volumeDb: number;
    fadeIn: number;
    fadeOut: number;
    duration: number;
  }) => Promise<{
    outputPath: string;
    outputName: string;
    outputSize: number;
  }>;
  cancelConversion: (taskId: string) => Promise<boolean>;
  onProgress: (cb: (data: { taskId: string; progress: number }) => void) => () => void;
  showItemInFolder: (filePath: string) => Promise<boolean>;
  openPath: (targetPath: string) => Promise<boolean>;
  getWindowState?: () => Promise<{ isFullscreen: boolean; isMaximized: boolean }>;
  toggleFullscreen?: () => Promise<boolean>;
  onWindowState?: (cb: (state: { isFullscreen: boolean; isMaximized: boolean }) => void) => () => void;
}

declare global {
  const __APP_VERSION__: string;
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
