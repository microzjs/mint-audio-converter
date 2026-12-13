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

export function SettingsBar({
  settings,
  platform,
  disabled,
  onChange,
  onPickOutputDir,
}: SettingsBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const currentFmt = getFormatInfo(settings.format);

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
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-800">输出格式</span>
          <span className="text-xs text-slate-400 hidden sm:inline">
            {currentFmt.desc}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
            showAdvanced
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-slate-100/80 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          参数设置
          {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Format Pills */}
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
        {OUTPUT_FORMATS.map((fmt) => {
          const active = settings.format === fmt.id;
          return (
            <button
              key={fmt.id}
              type="button"
              disabled={disabled}
              onClick={() => handleFormatSelect(fmt.id)}
              className={`relative flex flex-col items-center justify-center py-2.5 px-2 rounded-2xl border transition-all cursor-pointer disabled:opacity-60 ${
                active
                  ? 'bg-gradient-to-b from-emerald-500 to-teal-600 border-emerald-500 text-white shadow-md shadow-emerald-500/25 -translate-y-0.5'
                  : 'bg-white/90 border-emerald-100 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50'
              }`}
            >
              <span className="text-xs sm:text-sm font-bold tracking-wide">{fmt.label}</span>
              <span
                className={`text-[10px] mt-0.5 ${
                  active ? 'text-emerald-100' : 'text-slate-400'
                }`}
              >
                {fmt.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Summary Line when collapsed */}
      {!showAdvanced && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              音质：
              <strong className="font-medium text-slate-700">
                {currentFmt.lossless ? '无损原生' : settings.bitrate.replace('k', ' kbps')}
              </strong>
            </span>
            <span>
              采样率：
              <strong className="font-medium text-slate-700">
                {settings.sampleRate === 'original' ? '保持原样' : `${settings.sampleRate} Hz`}
              </strong>
            </span>
            <span>
              声道：
              <strong className="font-medium text-slate-700">
                {settings.channels === 'original'
                  ? '保持原样'
                  : settings.channels === '2'
                  ? '立体声'
                  : '单声道'}
              </strong>
            </span>
          </div>

          {platform === 'windows' && (
            <button
              type="button"
              disabled={disabled}
              onClick={onPickOutputDir}
              className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800 font-medium cursor-pointer max-w-[260px]"
              title={settings.outputDir || '默认保存到与源文件相同的文件夹'}
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {settings.outputDir ? `保存至：${settings.outputDir}` : '保存至：与原文件同目录'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Expanded Advanced Settings */}
      {showAdvanced && (
        <div className="pt-3 border-t border-emerald-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Bitrate */}
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">
              比特率 {currentFmt.lossless && <span className="text-emerald-600">（无损格式自动忽略）</span>}
            </span>
            <select
              disabled={disabled || currentFmt.lossless}
              value={settings.bitrate}
              onChange={(e) => onChange({ ...settings, bitrate: e.target.value })}
              className="w-full rounded-xl border border-emerald-200/80 bg-white px-3 py-2 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 disabled:opacity-50"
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
            <span className="text-xs font-medium text-slate-600">采样率</span>
            <select
              disabled={disabled}
              value={settings.sampleRate}
              onChange={(e) =>
                onChange({ ...settings, sampleRate: e.target.value as SampleRateOption })
              }
              className="w-full rounded-xl border border-emerald-200/80 bg-white px-3 py-2 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 disabled:opacity-50"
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
            <span className="text-xs font-medium text-slate-600">声道模式</span>
            <select
              disabled={disabled}
              value={settings.channels}
              onChange={(e) =>
                onChange({ ...settings, channels: e.target.value as ChannelOption })
              }
              className="w-full rounded-xl border border-emerald-200/80 bg-white px-3 py-2 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 disabled:opacity-50"
            >
              {CHANNEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* Output directory on Windows */}
          {platform === 'windows' && (
            <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-100/70">
              <div className="flex items-center gap-2 min-w-0 text-xs text-slate-600">
                <FolderOpen className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="shrink-0 font-medium">输出目录：</span>
                <span className="truncate text-slate-500">
                  {settings.outputDir || '与源文件所在文件夹相同'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {settings.outputDir && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange({ ...settings, outputDir: null })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    恢复默认
                  </button>
                )}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={onPickOutputDir}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-medium cursor-pointer"
                >
                  更改文件夹
                </button>
              </div>
            </div>
          )}

          {platform === 'android' && (
            <div className="sm:col-span-3 pt-2 border-t border-emerald-100/70 text-xs text-slate-500">
              转换完成后将自动保存至手机 <strong className="text-emerald-700">文档/MintAudio</strong> 目录，并支持一键分享。
            </div>
          )}
        </div>
      )}
    </section>
  );
}
