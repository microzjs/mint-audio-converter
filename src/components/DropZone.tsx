import { useRef } from 'react';
import { FolderPlus, PlusCircle } from 'lucide-react';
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
    <section className="mint-card rounded-3xl p-4 sm:p-5 space-y-3">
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

      <div className="flex items-center gap-2.5">
        <span className="w-8 h-8 rounded-full bg-emerald-600 text-white text-base font-extrabold flex items-center justify-center shrink-0">
          1
        </span>
        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
          选择要转换的歌曲或视频
        </h2>
      </div>

      {compact ? (
        <button
          type="button"
          onClick={handleClick}
          className={`w-full flex items-center justify-center gap-3 px-5 py-4 rounded-2xl border-2 border-dashed transition-all cursor-pointer ${
            isDragging
              ? 'border-emerald-600 bg-emerald-100/80'
              : 'border-emerald-400 bg-emerald-50/70 hover:bg-emerald-100/70'
          }`}
        >
          <PlusCircle className="w-6 h-6 text-emerald-700 shrink-0" />
          <span className="text-lg font-bold text-emerald-900">
            继续添加歌曲或视频
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={`group w-full rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all duration-200 cursor-pointer ${
            isDragging
              ? 'border-emerald-600 bg-emerald-100/90 scale-[1.01]'
              : 'border-emerald-300 bg-emerald-50/50 hover:border-emerald-500 hover:bg-emerald-50'
          }`}
        >
          <div className="mx-auto w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/25 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
            <FolderPlus className="w-9 h-9" />
          </div>

          <div className="inline-flex items-center justify-center px-7 py-3 rounded-2xl bg-emerald-600 group-hover:bg-emerald-700 text-white text-lg sm:text-xl font-extrabold shadow-sm mb-3">
            点这里选文件
          </div>

          <p className="text-base text-slate-700 font-medium leading-relaxed">
            {platform === 'windows'
              ? '也可以直接把歌曲或视频拖到这个窗口里'
              : '支持选择手机里的音频、录音或视频文件'}
          </p>
        </button>
      )}
    </section>
  );
}
