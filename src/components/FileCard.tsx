import {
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
      className={`mint-card rounded-3xl p-4 sm:p-5 space-y-3.5 transition-all ${
        task.status === 'converting'
          ? 'ring-2 ring-emerald-500 bg-white'
          : task.status === 'done'
          ? 'border-emerald-400 bg-white'
          : task.status === 'error'
          ? 'border-rose-300 bg-rose-50/40'
          : ''
      }`}
    >
      {/* Top Row: File Name + Clear Status Tag */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3
              className="text-lg sm:text-xl font-extrabold text-slate-900 break-all leading-snug"
              title={task.name}
            >
              {task.name}
            </h3>
            {task.isVideo && (
              <span className="shrink-0 px-2.5 py-0.5 rounded-lg bg-teal-100 text-teal-900 text-sm font-bold">
                视频提取声音
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-slate-700 font-medium">
            <span className="uppercase font-bold text-slate-800">
              {task.sourceExt || '文件'}
            </span>
            <span className="text-emerald-600 font-extrabold">转为</span>
            <span className="uppercase font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg">
              {task.outputFormat || targetFormat}
            </span>
            <span className="text-slate-300">·</span>
            <span>{formatBytes(task.size)}</span>
            {task.duration > 0 && (
              <>
                <span className="text-slate-300">·</span>
                <span>时长 {formatDuration(task.duration)}</span>
              </>
            )}
          </div>
        </div>

        {/* Status Pill */}
        <div className="shrink-0">
          {task.status === 'idle' && (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-sm font-bold">
              等待转换
            </span>
          )}
          {task.status === 'converting' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-sm font-bold">
              <Loader2 className="w-4 h-4 animate-spin" />
              转换中 {task.progress}%
            </span>
          )}
          {task.status === 'done' && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 text-white text-sm font-bold">
              <CheckCircle2 className="w-4 h-4" />
              已转好
            </span>
          )}
          {task.status === 'error' && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-sm font-bold">
              <AlertCircle className="w-4 h-4" />
              失败
            </span>
          )}
        </div>
      </div>

      {/* Custom Edit Chips */}
      {edited && (
        <div className="flex flex-wrap items-center gap-2">
          {(task.edit.trimStart > 0.05 ||
            (task.edit.trimEnd > 0 && task.duration > 0 && task.edit.trimEnd < task.duration - 0.1)) && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold">
              <Scissors className="w-4 h-4" />
              已截取 {formatDuration(task.edit.trimStart)} - {formatDuration(task.edit.trimEnd || task.duration)}
            </span>
          )}
          {Math.abs(task.edit.volumeDb) >= 0.1 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-sm font-bold">
              <Volume2 className="w-4 h-4" />
              音量{task.edit.volumeDb > 0 ? `调大 ${task.edit.volumeDb} 档` : `调小 ${Math.abs(task.edit.volumeDb)} 档`}
            </span>
          )}
          {(task.edit.fadeIn > 0 || task.edit.fadeOut > 0) && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-sm font-bold">
              淡入 {task.edit.fadeIn}秒 / 淡出 {task.edit.fadeOut}秒
            </span>
          )}
        </div>
      )}

      {/* Thick Progress Bar */}
      {task.status === 'converting' && (
        <div className="space-y-1.5">
          <div className="h-3.5 rounded-full bg-emerald-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-200"
              style={{ width: `${Math.max(5, task.progress)}%` }}
            />
          </div>
        </div>
      )}

      {/* Error Message */}
      {task.status === 'error' && task.error && (
        <p className="text-base text-rose-700 font-medium bg-rose-50 px-3 py-2 rounded-xl">
          {task.error}
        </p>
      )}

      {/* Saved Path Note when Done */}
      {task.status === 'done' && (
        <div className="text-sm sm:text-base text-emerald-900 bg-emerald-50/90 border border-emerald-200 rounded-2xl px-3.5 py-2.5 font-medium break-all">
          {platform === 'android'
            ? `已保存到手机：文档 / MintAudio / ${task.outputName}`
            : task.outputPath
            ? `已保存：${task.outputPath}`
            : `已转好：${task.outputName}`}
        </div>
      )}

      {/* Large Labeled Action Buttons (Easy for Seniors to Read & Tap) */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        {canPlay && (
          <button
            type="button"
            onClick={() => onTogglePlay(task)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-base font-bold transition-colors cursor-pointer ${
              isPlaying
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            <span>{isPlaying ? '暂停' : '试听'}</span>
          </button>
        )}

        {task.status !== 'converting' && (
          <button
            type="button"
            onClick={() => onOpenEditor(task)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 text-base font-bold transition-colors cursor-pointer"
          >
            <Scissors className="w-5 h-5" />
            <span>剪辑 / 调声音</span>
          </button>
        )}

        {task.status === 'idle' && (
          <button
            type="button"
            onClick={() => onConvertOne(task)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-bold shadow-xs cursor-pointer"
          >
            <span>立即转换</span>
          </button>
        )}

        {task.status === 'converting' && (
          <button
            type="button"
            onClick={() => onCancelOne(task)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-base font-bold cursor-pointer"
          >
            <X className="w-5 h-5" />
            <span>取消</span>
          </button>
        )}

        {task.status === 'error' && (
          <button
            type="button"
            onClick={() => onConvertOne(task)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-base font-bold cursor-pointer"
          >
            <RefreshCw className="w-5 h-5" />
            <span>重新转换</span>
          </button>
        )}

        {task.status === 'done' && (
          <>
            {platform === 'windows' && (
              <button
                type="button"
                onClick={() => onDownloadOrOpen(task)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-bold shadow-sm cursor-pointer"
              >
                <FolderOpen className="w-5 h-5" />
                <span>打开文件夹</span>
              </button>
            )}

            {platform === 'android' && (
              <button
                type="button"
                onClick={() => onShareAndroid(task)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-bold shadow-sm cursor-pointer"
              >
                <Share2 className="w-5 h-5" />
                <span>分享 / 发给微信</span>
              </button>
            )}

            {platform === 'web' && (
              <button
                type="button"
                onClick={() => onDownloadOrOpen(task)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-bold shadow-sm cursor-pointer"
              >
                <Download className="w-5 h-5" />
                <span>保存音频</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onConvertOne(task)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-base font-bold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>再转一次</span>
            </button>
          </>
        )}

        {task.status !== 'converting' && (
          <button
            type="button"
            onClick={() => onRemove(task.id)}
            className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-slate-600 hover:text-rose-700 hover:bg-rose-50 text-base font-bold transition-colors cursor-pointer"
          >
            <Trash2 className="w-5 h-5" />
            <span>删除</span>
          </button>
        )}
      </div>
    </div>
  );
}
