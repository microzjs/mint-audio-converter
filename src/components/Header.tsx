import { ShieldCheck, Maximize2, Minimize2 } from 'lucide-react';
import type { RuntimePlatform } from '../engine/converter';

interface HeaderProps {
  platform: RuntimePlatform;
  version: string;
  taskCount: number;
  doneCount: number;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function Header({
  platform,
  version,
  taskCount,
  doneCount,
  isFullscreen,
  onToggleFullscreen,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 safe-top bg-[#effaf4]/95 backdrop-blur-md border-b border-emerald-200/80 shadow-xs">
      <div className="w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-10 py-3 sm:py-3.5 flex items-center justify-between gap-3">
        {/* Always clearly visible software name, version & icon (even in Windows Fullscreen) */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
            <img src="./icon.svg" alt="薄荷音频转换" className="w-full h-full rounded-2xl" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight text-slate-900 truncate">
                薄荷音频转换
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-sm sm:text-base font-extrabold bg-white text-emerald-800 border-2 border-emerald-300 shadow-2xs">
                v{version}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200/80">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                不用联网 · 放心使用
              </span>
            </div>
            <p className="text-sm sm:text-[15px] text-slate-600 truncate mt-0.5">
              选文件 → 选格式 → 点转换，轻松把歌曲或视频变成想要的音频
            </p>
          </div>
        </div>

        {/* Right controls: Progress summary + Windows Fullscreen button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {taskCount > 0 && (
            <div className="hidden md:flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-emerald-200 text-base font-bold text-slate-800">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              已完成 {doneCount} / {taskCount}
            </div>
          )}

          {platform === 'windows' ? (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-base font-bold border transition-all cursor-pointer ${
                isFullscreen
                  ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-sm'
                  : 'bg-white text-slate-800 border-emerald-300 hover:bg-emerald-50'
              }`}
              title={isFullscreen ? '退出全屏（也可按 Esc 或 F11 键）' : '全屏显示（也可按 F11 键）'}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-5 h-5" />
                  <span>退出全屏</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-5 h-5 text-emerald-600" />
                  <span>全屏显示</span>
                </>
              )}
            </button>
          ) : (
            <div className="sm:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-sm font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              离线版
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
