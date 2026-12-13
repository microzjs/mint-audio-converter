import { useState } from 'react';
import { SlidersHorizontal, FolderOpen, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  BITRATE_OPTIONS,
  CHANNEL_OPTIONS,
  OUTPUT_FORMATS,
  SAMPLE_RATE_OPTIONS,
  getFormatInfo,
} from '../engine/formatConfig';
import type { ChannelOption, ConversionSettings, OutputFormat, SampleRateOption } from '../engine/types';
import type { RuntimePlatform } from '../engine/converter';

interface SettingsBarProps {
  settings: ConversionSettings;
  platform: RuntimePlatform;
  disabled: boolean;
  onChange: (next: ConversionSettings) => void;
  onPickOutputDir: () => void;
}

const PRIMARY_FORMATS: Array<{ id: OutputFormat; label: string; simpleDesc: string }> = [
  { id: 'mp3', label: 'MP3', simpleDesc: '最通用 · 都能播放' },
  { id: 'wav', label: 'WAV', simpleDesc: '原声高音质' },
  { id: 'm4a', label: 'M4A', simpleDesc: '手机常用格式' },
  { id: 'flac', label: 'FLAC', simpleDesc: '无损音乐' },
];

const EXTRA_FORMATS = OUTPUT_FORMATS.filter(
  (f) => !PRIMARY_FORMATS.some((p) => p.id === f.id)
);

export function SettingsBar({
  settings,
  platform,
  disabled,
  onChange,
  onPickOutputDir,
}: SettingsBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const currentFmt = getFormatInfo(settings.format);
  const isExtraSelected = EXTRA_FORMATS.some((f) => f.id === settings.format);

  const handleFormatSelect = (format: OutputFormat) => {
    const info = getFormatInfo(format);
    onChange({
      ...settings,
      format,
      bitrate: info.defaultBitrate || settings.bitrate,
    });
  };

  return (
    <section className="mint-card rounded-3xl p-4 sm:p-5 space-y-4">
      {/* Step 2 Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-emerald-600 text-white text-base font-extrabold flex items-center justify-center shrink-0">
            2
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            选要转成的格式
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm sm:text-base font-bold transition-colors cursor-pointer ${
            showAdvanced || isExtraSelected
              ? 'bg-emerald-100 text-emerald-900'
              : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>{showAdvanced ? '收起高级设置' : '更多格式与设置'}</span>
          {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* 4 Large Easy-to-Tap Common Format Buttons */}
      <div className="grid grid-cols-2 gap-3">
        {PRIMARY_FORMATS.map((fmt) => {
          const active = settings.format === fmt.id;
          return (
            <button
              key={fmt.id}
              type="button"
              disabled={disabled}
              onClick={() => handleFormatSelect(fmt.id)}
              className={`flex flex-col items-center justify-center py-3.5 px-3 rounded-2xl border-2 transition-all cursor-pointer disabled:opacity-60 ${
                active
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-600/25'
                  : 'bg-white border-emerald-200 text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/70'
              }`}
            >
              <span className="text-xl font-extrabold tracking-wide">{fmt.label}</span>
              <span
                className={`text-sm font-medium mt-1 ${
                  active ? 'text-emerald-50' : 'text-slate-600'
                }`}
              >
                {fmt.simpleDesc}
              </span>
            </button>
          );
        })}
      </div>

      {/* Clear Output Save Location Bar */}
      {platform === 'windows' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-100 text-sm sm:text-base">
          <div className="flex items-center gap-2 min-w-0 text-slate-700">
            <FolderOpen className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate font-medium" title={settings.outputDir || '与原文件放在同一个文件夹'}>
              保存位置：{settings.outputDir || '与原文件同一文件夹'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {settings.outputDir && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange({ ...settings, outputDir: null })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                恢复默认
              </button>
            )}
            <button
              type="button"
              disabled={disabled}
              onClick={onPickOutputDir}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 hover:bg-emerald-200/80 text-sm sm:text-base font-bold cursor-pointer"
            >
              更换文件夹
            </button>
          </div>
        </div>
      ) : platform === 'android' ? (
        <div className="pt-2 border-t border-emerald-100 text-sm sm:text-base text-slate-700 font-medium">
          转好后自动保存到手机 <strong className="text-emerald-800">文档 / MintAudio</strong>，也可直接点“分享”发给微信。
        </div>
      ) : null}

      {/* Optional Advanced Settings (Collapsed by Default for Seniors) */}
      {showAdvanced && (
        <div className="pt-4 border-t border-emerald-200/80 space-y-4">
          {/* Extra Formats */}
          <div className="space-y-2">
            <span className="text-sm sm:text-base font-bold text-slate-800">其他专业格式</span>
            <div className="grid grid-cols-3 gap-2.5">
              {EXTRA_FORMATS.map((fmt) => {
                const active = settings.format === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleFormatSelect(fmt.id)}
                    className={`py-2.5 px-3 rounded-xl border-2 text-base font-bold transition-all cursor-pointer disabled:opacity-60 ${
                      active
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white border-emerald-200 text-slate-800 hover:bg-emerald-50'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Bitrate */}
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-slate-700">
                音质清晰度 {currentFmt.lossless && <span className="text-emerald-700">（无损无需调）</span>}
              </span>
              <select
                disabled={disabled || currentFmt.lossless}
                value={settings.bitrate}
                onChange={(e) => onChange({ ...settings, bitrate: e.target.value })}
                className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2.5 text-base text-slate-800 font-medium focus:outline-none focus:border-emerald-500 disabled:opacity-50"
              >
                {BITRATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Sample Rate */}
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-slate-700">采样率</span>
              <select
                disabled={disabled}
                value={settings.sampleRate}
                onChange={(e) =>
                  onChange({ ...settings, sampleRate: e.target.value as SampleRateOption })
                }
                className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2.5 text-base text-slate-800 font-medium focus:outline-none focus:border-emerald-500 disabled:opacity-50"
              >
                {SAMPLE_RATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Channels */}
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-slate-700">声道</span>
              <select
                disabled={disabled}
                value={settings.channels}
                onChange={(e) =>
                  onChange({ ...settings, channels: e.target.value as ChannelOption })
                }
                className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2.5 text-base text-slate-800 font-medium focus:outline-none focus:border-emerald-500 disabled:opacity-50"
              >
                {CHANNEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}
    </section>
  );
}
