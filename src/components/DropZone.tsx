import { useRef } from 'react';
import { UploadCloud, Music, Film, Plus } from 'lucide-react';
import { ACCEPTED_FILE_EXTENSIONS } from '../engine/formatConfig';
import type { RuntimePlatform } from '../engine/converter';

interface DropZoneProps {
  compact: boolean;
  isDragging: boolean;
  platform: RuntimePlatform;
  onPickNative: () => void;
  onFilesSelected: (files: FileList | File[]) => void;
}

export function DropZone({
  compact,
  isDragging,
  platform,
  onPickNative,
  onFilesSelected,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    if (platform === 'windows' && window.electronAPI) {
      onPickNative();
    } else {
      inputRef.current?.click();
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={`audio/*,video/*,${ACCEPTED_FILE_EXTENSIONS}`}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {compact ? (
        <button
          type="button"
          onClick={handleClick}
          className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border-2 border-dashed transition-all cursor-pointer ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/90 scale-[1.01]'
              : 'border-emerald-200 bg-white/75 hover:border-emerald-400 hover:bg-emerald-50/50'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-sm font-semibold text-slate-700 truncate">
                继续添加音频或视频文件
              </p>
              <p className="text-xs text-slate-400 truncate">
                {platform === 'windows'
                  ? '点击选择或直接拖拽到窗口任意位置'
                  : '点击从手机文件中选择音频或视频'}
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-medium shadow-xs shrink-0">
            添加文件
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={`group w-full rounded-3xl border-2 border-dashed p-7 sm:p-10 text-center transition-all duration-200 cursor-pointer ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/95 shadow-lg shadow-emerald-500/15 scale-[1.01]'
              : 'border-emerald-200/90 bg-white/80 hover:border-emerald-400 hover:bg-white/95 hover:shadow-md hover:shadow-emerald-500/10'
          }`}
        >
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100 border border-emerald-200/60 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
            <UploadCloud className="w-8 h-8 text-emerald-600" />
          </div>

          <h2 className="text-base sm:text-lg font-bold text-slate-800 mb-1.5">
            {isDragging
              ? '松开鼠标即可添加文件'
              : platform === 'windows'
              ? '拖拽音频或视频到这里，或点击选择文件'
              : '点击选择手机中的音频或视频文件'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mb-5 leading-relaxed">
            支持批量极速转换、视频一键提取纯音频，以及可视化裁剪、音量增益与淡入淡出
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              <Music className="w-3.5 h-3.5" />
              MP3 · WAV · FLAC · M4A · OGG · OPUS · AIFF · WMA
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200/70">
              <Film className="w-3.5 h-3.5" />
              MP4 · MOV · MKV · WEBM 提取音频
            </span>
          </div>
        </button>
      )}
    </>
  );
}
