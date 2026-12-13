import {
  Music,
  Film,
  Scissors,
  Play,
  Pause,
  Download,
  FolderOpen,
  Share2,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Loader2,
  X,
} from 'lucide-react';
import type { AudioTask, OutputFormat } from '../engine/types';
import { formatBytes, formatDuration } from '../engine/audioUtils';
import { hasCustomEdits } from '../engine/formatConfig';
import type { RuntimePlatform } from '../engine/converter';

interface FileCardProps {
  task: AudioTask;
  targetFormat: OutputFormat;
  platform: RuntimePlatform;
  isPlaying: boolean;
  onTogglePlay: (task: AudioTask) => void;
  onOpenEditor: (task: AudioTask) => void;
  onConvertOne: (task: AudioTask) => void;
  onCancelOne: (task: AudioTask) => void;
  onDownloadOrOpen: (task: AudioTask) => void;
  onShareAndroid: (task: AudioTask) => void;
  onRemove: (taskId: string) => void;
}

export function FileCard({
  task,
  targetFormat,
  platform,
  isPlaying,
  onTogglePlay,
  onOpenEditor,
  onConvertOne,
  onCancelOne,
  onDownloadOrOpen,
  onShareAndroid,
  onRemove,
}: FileCardProps) {
  const edited = hasCustomEdits(task.edit, task.duration);
  const canPlay = Boolean(task.outputUrl || task.previewUrl);

  return (
    <div
      className={`mint-card rounded-2xl p-3.5 sm:p-4 transition-all ${
        task.status === 'converting'
          ? 'ring-2 ring-emerald-400/60 bg-white'
          : task.status === 'done'
          ? 'border-emerald-300/70'
          : task.status === 'error'
          ? 'border-rose-200 bg-rose-50/30'
          : ''
      }`}
    >
      <div className="flex items-start sm:items-center gap-3">
        {/* Icon + Play trigger */}
        <button
          type="button"
          disabled={!canPlay}
          onClick={() => onTogglePlay(task)}
          title={isPlaying ? '暂停试听' : '试听音频'}
          className={`relative w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:cursor-default ${
            isPlaying
              ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
              : task.isVideo
              ? 'bg-teal-50 text-teal-600 hover:bg-teal-100'
              : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
          }`}
        >
          {isPlaying ? (
            <Pause className="w-5 h-5" />
          ) : canPlay ? (
            <Play className="w-5 h-5 translate-x-0.5" />
          ) : task.isVideo ? (
            <Film className="w-5 h-5" />
          ) : (
            <Music className="w-5 h-5" />
          )}
        </button>

        {/* Main Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-800 truncate" title={task.name}>
              {task.name}
            </h3>
            {task.isVideo && (
              <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-teal-100/80 text-teal-700 text-[10px] font-semibold">
                提取音频
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
            <span className="uppercase font-semibold text-slate-600">
              {task.sourceExt || 'MEDIA'}
            </span>
            <span className="text-emerald-500 font-bold">→</span>
            <span className="uppercase font-bold text-emerald-700">
              {task.outputFormat || targetFormat}
            </span>
            <span className="text-slate-300">·</span>
            <span>{formatBytes(task.size)}</span>
            {task.duration > 0 && (
              <>
                <span className="text-slate-300">·</span>
                <span>{formatDuration(task.duration)}</span>
              </>
            )}
            {task.status === 'done' && task.outputSize && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-emerald-700 font-medium">
                  输出 {formatBytes(task.outputSize)}
                </span>
              </>
            )}
          </div>

          {/* Edit summary chips */}
          {edited && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {(task.edit.trimStart > 0.05 ||
                (task.edit.trimEnd > 0 && task.duration > 0 && task.edit.trimEnd < task.duration - 0.1)) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium">
                  <Scissors className="w-3 h-3" />
                  {formatDuration(task.edit.trimStart)} -{' '}
                  {formatDuration(task.edit.trimEnd || task.duration)}
                </span>
              )}
              {Math.abs(task.edit.volumeDb) >= 0.1 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-[11px] font-medium">
                  <Volume2 className="w-3 h-3" />
                  {task.edit.volumeDb > 0 ? `+${task.edit.volumeDb}` : task.edit.volumeDb} dB
                </span>
              )}
              {(task.edit.fadeIn > 0 || task.edit.fadeOut > 0) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-[11px] font-medium">
                  淡入{task.edit.fadeIn}s / 淡出{task.edit.fadeOut}s
                </span>
              )}
            </div>
          )}

          {/* Error message */}
          {task.status === 'error' && task.error && (
            <p className="mt-1.5 flex items-center gap-1 text-xs text-rose-600">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{task.error}</span>
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {task.status !== 'converting' && (
            <button
              type="button"
              onClick={() => onOpenEditor(task)}
              title="裁剪与音效"
              className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                edited
                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200/80'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">裁剪/音效</span>
            </button>
          )}

          {task.status === 'idle' && (
            <button
              type="button"
              onClick={() => onConvertOne(task)}
              className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              转换
            </button>
          )}

          {task.status === 'converting' && (
            <button
              type="button"
              onClick={() => onCancelOne(task)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-medium cursor-pointer"
              title="取消转换"
            >
              <X className="w-3.5 h-3.5" />
              取消
            </button>
          )}

          {task.status === 'error' && (
            <button
              type="button"
              onClick={() => onConvertOne(task)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              重试
            </button>
          )}

          {task.status === 'done' && (
            <>
              {platform === 'windows' && (
                <button
                  type="button"
                  onClick={() => onDownloadOrOpen(task)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>打开位置</span>
                </button>
              )}

              {platform === 'android' && (
                <button
                  type="button"
                  onClick={() => onShareAndroid(task)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>分享</span>
                </button>
              )}

              {platform === 'web' && (
                <button
                  type="button"
                  onClick={() => onDownloadOrOpen(task)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>保存</span>
                </button>
              )}
            </>
          )}

          {task.status !== 'converting' && (
            <button
              type="button"
              onClick={() => onRemove(task.id)}
              title="移除"
              className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Progress / Done Strip */}
      {task.status === 'converting' && (
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              正在离线转换中…
            </span>
            <span className="font-bold text-emerald-700 tabular-nums">{task.progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-200"
              style={{ width: `${Math.max(4, task.progress)}%` }}
            />
          </div>
        </div>
      )}

      {task.status === 'done' && (
        <div className="mt-2.5 pt-2 border-t border-emerald-100/80 flex items-center justify-between text-[11px] text-emerald-700">
          <span className="inline-flex items-center gap-1 font-medium truncate">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {platform === 'android'
                ? `已保存至 文档/MintAudio/${task.outputName}`
                : task.outputPath
                ? `已保存至 ${task.outputPath}`
                : `已就绪：${task.outputName}`}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onConvertOne(task)}
            className="shrink-0 ml-2 text-slate-400 hover:text-emerald-700 cursor-pointer"
          >
            重新转换
          </button>
        </div>
      )}
    </div>
  );
}
