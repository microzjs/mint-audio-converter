import type { AudioEditParams, ConversionSettings, OutputFormat } from './types';

export interface FormatInfo {
  id: OutputFormat;
  label: string;
  ext: string;
  mime: string;
  badge: string;
  desc: string;
  lossless: boolean;
  defaultBitrate: string;
}

export const OUTPUT_FORMATS: FormatInfo[] = [
  {
    id: 'mp3',
    label: 'MP3',
    ext: 'mp3',
    mime: 'audio/mpeg',
    badge: '最通用',
    desc: '几乎所有设备与播放器都支持',
    lossless: false,
    defaultBitrate: '192k',
  },
  {
    id: 'wav',
    label: 'WAV',
    ext: 'wav',
    mime: 'audio/wav',
    badge: '无损',
    desc: '未压缩 PCM 音频，剪辑首选',
    lossless: true,
    defaultBitrate: '',
  },
  {
    id: 'flac',
    label: 'FLAC',
    ext: 'flac',
    mime: 'audio/flac',
    badge: '无损压缩',
    desc: '高保真无损音质，体积更省',
    lossless: true,
    defaultBitrate: '',
  },
  {
    id: 'm4a',
    label: 'M4A',
    ext: 'm4a',
    mime: 'audio/mp4',
    badge: 'AAC',
    desc: '苹果/安卓手机高音质标准',
    lossless: false,
    defaultBitrate: '192k',
  },
  {
    id: 'ogg',
    label: 'OGG',
    ext: 'ogg',
    mime: 'audio/ogg',
    badge: 'Vorbis',
    desc: '开源高音质，游戏与网页常用',
    lossless: false,
    defaultBitrate: '192k',
  },
  {
    id: 'opus',
    label: 'OPUS',
    ext: 'opus',
    mime: 'audio/opus',
    badge: '极省空间',
    desc: '超低码率依然清晰，语音/播客佳选',
    lossless: false,
    defaultBitrate: '128k',
  },
  {
    id: 'aiff',
    label: 'AIFF',
    ext: 'aiff',
    mime: 'audio/aiff',
    badge: '无损',
    desc: 'Apple 专业无损音频格式',
    lossless: true,
    defaultBitrate: '',
  },
];

export const BITRATE_OPTIONS = [
  { value: '96k', label: '96 kbps（语音/轻量）' },
  { value: '128k', label: '128 kbps（标准流畅）' },
  { value: '192k', label: '192 kbps（推荐高品）' },
  { value: '256k', label: '256 kbps（高清音质）' },
  { value: '320k', label: '320 kbps（极高音质）' },
];

export const SAMPLE_RATE_OPTIONS = [
  { value: 'original', label: '保持原采样率' },
  { value: '48000', label: '48000 Hz（视频/高清）' },
  { value: '44100', label: '44100 Hz（CD 标准）' },
  { value: '32000', label: '32000 Hz（播客/广播）' },
  { value: '22050', label: '22050 Hz（轻量语音）' },
] as const;

export const CHANNEL_OPTIONS = [
  { value: 'original', label: '保持原声道' },
  { value: '2', label: '立体声（双声道）' },
  { value: '1', label: '单声道（体积减半）' },
] as const;

export const VIDEO_EXTENSIONS = new Set([
  'mp4', 'mov', 'mkv', 'avi', 'webm', 'flv', 'wmv', 'm4v', 'ts', '3gp',
]);

export const AUDIO_EXTENSIONS = new Set([
  'mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg', 'opus', 'wma', 'aiff', 'aif', 'amr', 'ape', 'wv', 'caf', 'mka',
]);

export const ACCEPTED_FILE_EXTENSIONS = [...AUDIO_EXTENSIONS, ...VIDEO_EXTENSIONS]
  .map((ext) => `.${ext}`)
  .join(',');

export const DEFAULT_SETTINGS: ConversionSettings = {
  format: 'mp3',
  bitrate: '192k',
  sampleRate: 'original',
  channels: 'original',
  outputDir: null,
};

export const DEFAULT_EDIT_PARAMS: AudioEditParams = {
  trimStart: 0,
  trimEnd: 0,
  volumeDb: 0,
  fadeIn: 0,
  fadeOut: 0,
};

export function getFormatInfo(format: OutputFormat): FormatInfo {
  return OUTPUT_FORMATS.find((f) => f.id === format) || OUTPUT_FORMATS[0];
}

export function getFileExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

export function stripFileExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export function isVideoFilename(name: string): boolean {
  return VIDEO_EXTENSIONS.has(getFileExt(name));
}

export function hasCustomEdits(edit: AudioEditParams, duration: number): boolean {
  const hasStart = edit.trimStart > 0.05;
  const hasEnd = edit.trimEnd > 0 && duration > 0 && edit.trimEnd < duration - 0.1;
  return (
    hasStart ||
    hasEnd ||
    Math.abs(edit.volumeDb) >= 0.1 ||
    edit.fadeIn > 0.05 ||
    edit.fadeOut > 0.05
  );
}
