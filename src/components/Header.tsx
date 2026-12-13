import { ShieldCheck, Sparkles, Monitor, Smartphone, Globe } from 'lucide-react';
import type { RuntimePlatform } from '../engine/converter';

interface HeaderProps {
  platform: RuntimePlatform;
  taskCount: number;
  doneCount: number;
}

export function Header({ platform, taskCount, doneCount }: HeaderProps) {
  const platformBadge =
    platform === 'windows'
      ? { icon: Monitor, label: 'Windows 极速引擎' }
      : platform === 'android'
      ? { icon: Smartphone, label: 'Android 离线引擎' }
      : { icon: Globe, label: '本地离线引擎' };

  const PlatformIcon = platformBadge.icon;

  return (
    <header className="safe-top px-4 sm:px-6 pt-4 pb-2">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
            <img src="./icon.svg" alt="薄荷音频转换" className="w-full h-full rounded-2xl" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-800 truncate">
                薄荷音频转换
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100/80 text-emerald-700">
                <Sparkles className="w-3 h-3" />
                Mint Audio
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate">
              清爽极速 · 音视频提取与裁剪 · 纯本地免联网
            </p>
          </div>
        </div>

        {/* Status pills */}
        <div className="flex items-center gap-2 shrink-0">
          {taskCount > 0 && (
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-emerald-200/70 text-xs font-medium text-slate-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              已完成 {doneCount}/{taskCount}
            </div>
          )}
          <div
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/85 border border-emerald-200/80 text-[11px] sm:text-xs font-medium text-emerald-700 shadow-xs"
            title="所有音频处理均在您的设备本地完成，无需联网，文件绝不上传"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <PlatformIcon className="w-3.5 h-3.5 text-teal-600 hidden sm:block shrink-0" />
            <span className="hidden sm:inline">{platformBadge.label}</span>
            <span className="sm:hidden">离线可用</span>
          </div>
        </div>
      </div>
    </header>
  );
}
