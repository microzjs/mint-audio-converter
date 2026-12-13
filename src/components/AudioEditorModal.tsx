import { useEffect, useRef, useState } from 'react';
import { X, Play, Pause, RotateCcw, Scissors, Volume2, Sparkles, Check } from 'lucide-react';
import type { AudioEditParams, AudioTask } from '../engine/types';
import {
  extractWaveformPeaks,
  formatTimePrecise,
  parseTimeInput,
} from '../engine/audioUtils';
import { DEFAULT_EDIT_PARAMS } from '../engine/formatConfig';

interface AudioEditorModalProps {
  task: AudioTask;
  onClose: () => void;
  onSave: (taskId: string, edit: AudioEditParams) => void;
}

const FADE_OPTIONS = [0, 1, 2, 3, 5];

export function AudioEditorModal({ task, onClose, onSave }: AudioEditorModalProps) {
  const duration = task.duration > 0 ? task.duration : 0;
  const [trimStart, setTrimStart] = useState(task.edit.trimStart || 0);
  const [trimEnd, setTrimEnd] = useState(
    task.edit.trimEnd > 0 ? task.edit.trimEnd : duration
  );
  const [startText, setStartText] = useState(formatTimePrecise(task.edit.trimStart || 0));
  const [endText, setEndText] = useState(
    formatTimePrecise(task.edit.trimEnd > 0 ? task.edit.trimEnd : duration)
  );
  const [volumeDb, setVolumeDb] = useState(task.edit.volumeDb || 0);
  const [fadeIn, setFadeIn] = useState(task.edit.fadeIn || 0);
  const [fadeOut, setFadeOut] = useState(task.edit.fadeOut || 0);

  const [peaks, setPeaks] = useState<number[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playTime, setPlayTime] = useState(trimStart);
  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | null>(null);

  const waveRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Load waveform peaks
  useEffect(() => {
    let cancelled = false;
    extractWaveformPeaks({ file: task.file, filePath: task.filePath }, 88).then((p) => {
      if (!cancelled) setPeaks(p);
    });
    return () => {
      cancelled = true;
    };
  }, [task.file, task.filePath]);

  // Setup local preview audio element
  useEffect(() => {
    if (!task.previewUrl) return;
    const audio = new Audio(task.previewUrl);
    audioRef.current = audio;

    const onTimeUpdate = () => {
      const cur = audio.currentTime;
      setPlayTime(cur);
      const effectiveEnd = trimEnd > 0 ? trimEnd : audio.duration || 0;
      if (effectiveEnd > 0 && cur >= effectiveEnd) {
        audio.pause();
        audio.currentTime = trimStart;
        setIsPlaying(false);
      }
    };
    const onEnded = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.previewUrl]);

  // Live preview volume approximation
  useEffect(() => {
    if (audioRef.current) {
      const linear = Math.pow(10, volumeDb / 20);
      audioRef.current.volume = Math.min(1, Math.max(0.05, linear));
    }
  }, [volumeDb]);

  // Stop at updated trimEnd during playback
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTimeUpdate = () => {
      setPlayTime(audio.currentTime);
      if (trimEnd > 0 && audio.currentTime >= trimEnd) {
        audio.pause();
        audio.currentTime = trimStart;
        setIsPlaying(false);
      }
    };
    audio.addEventListener('timeupdate', onTimeUpdate);
    return () => audio.removeEventListener('timeupdate', onTimeUpdate);
  }, [trimStart, trimEnd]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      if (audio.currentTime < trimStart || (trimEnd > 0 && audio.currentTime >= trimEnd - 0.05)) {
        audio.currentTime = trimStart;
      }
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const clientXToSeconds = (clientX: number): number => {
    const rect = waveRef.current?.getBoundingClientRect();
    if (!rect || duration <= 0) return 0;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return ratio * duration;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingHandle || duration <= 0) return;
    const sec = clientXToSeconds(e.clientX);
    if (draggingHandle === 'start') {
      const next = Math.min(Math.max(0, sec), Math.max(0, trimEnd - 0.2));
      setTrimStart(next);
      setStartText(formatTimePrecise(next));
    } else {
      const next = Math.max(Math.min(duration, sec), Math.min(duration, trimStart + 0.2));
      setTrimEnd(next);
      setEndText(formatTimePrecise(next));
    }
  };

  const handleWaveClick = (e: React.MouseEvent) => {
    if (draggingHandle || duration <= 0 || !audioRef.current) return;
    const sec = clientXToSeconds(e.clientX);
    const clamped = Math.min(trimEnd || duration, Math.max(trimStart, sec));
    audioRef.current.currentTime = clamped;
    setPlayTime(clamped);
  };

  const commitStartText = () => {
    const parsed = parseTimeInput(startText, duration);
    if (parsed !== null) {
      const maxStart = trimEnd > 0 ? Math.max(0, trimEnd - 0.2) : duration;
      const clamped = Math.min(parsed, maxStart);
      setTrimStart(clamped);
      setStartText(formatTimePrecise(clamped));
    } else {
      setStartText(formatTimePrecise(trimStart));
    }
  };

  const commitEndText = () => {
    const parsed = parseTimeInput(endText, duration);
    if (parsed !== null) {
      const clamped = Math.max(parsed, Math.min(duration, trimStart + 0.2));
      setTrimEnd(clamped);
      setEndText(formatTimePrecise(clamped));
    } else {
      setEndText(formatTimePrecise(trimEnd));
    }
  };

  const handleReset = () => {
    setTrimStart(0);
    setTrimEnd(duration);
    setStartText(formatTimePrecise(0));
    setEndText(formatTimePrecise(duration));
    setVolumeDb(DEFAULT_EDIT_PARAMS.volumeDb);
    setFadeIn(0);
    setFadeOut(0);
  };

  const handleConfirm = () => {
    const isFullEnd = duration > 0 && trimEnd >= duration - 0.08;
    onSave(task.id, {
      trimStart: trimStart > 0.05 ? Number(trimStart.toFixed(2)) : 0,
      trimEnd: isFullEnd ? 0 : Number(trimEnd.toFixed(2)),
      volumeDb,
      fadeIn,
      fadeOut,
    });
    onClose();
  };

  const startPct = duration > 0 ? (trimStart / duration) * 100 : 0;
  const endPct = duration > 0 ? ((trimEnd || duration) / duration) * 100 : 100;
  const playPct = duration > 0 ? (playTime / duration) * 100 : 0;
  const selectedLen = Math.max(0, (trimEnd || duration) - trimStart);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-emerald-100 flex items-center justify-between gap-3 bg-gradient-to-r from-emerald-50/70 to-teal-50/50">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Scissors className="w-4 h-4 text-emerald-600 shrink-0" />
              <h2 className="text-base font-bold text-slate-800">裁剪与音效调整</h2>
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">{task.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white/80 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Waveform Trimmer */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">截取片段</span>
              <span className="text-emerald-700 font-medium tabular-nums">
                {duration > 0
                  ? `已选时长 ${formatTimePrecise(selectedLen)} / 总计 ${formatTimePrecise(duration)}`
                  : '支持直接输入起止时间（秒或 分:秒）'}
              </span>
            </div>

            {duration > 0 && (
              <div
                ref={waveRef}
                onPointerMove={handlePointerMove}
                onPointerUp={() => setDraggingHandle(null)}
                onPointerCancel={() => setDraggingHandle(null)}
                onClick={handleWaveClick}
                className="relative h-24 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 overflow-hidden select-none touch-none px-1.5 flex items-center gap-[2px] cursor-pointer"
              >
                {/* Dimmed outside regions */}
                <div
                  className="absolute inset-y-0 left-0 bg-slate-900/12 pointer-events-none z-10"
                  style={{ width: `${startPct}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0 bg-slate-900/12 pointer-events-none z-10"
                  style={{ width: `${Math.max(0, 100 - endPct)}%` }}
                />

                {/* Selected highlight frame */}
                <div
                  className="absolute inset-y-0 border-y-2 border-emerald-500/70 bg-emerald-400/10 pointer-events-none z-10"
                  style={{ left: `${startPct}%`, width: `${Math.max(0, endPct - startPct)}%` }}
                />

                {/* Bars */}
                {(peaks.length > 0 ? peaks : Array.from({ length: 64 }, () => 0.3)).map((v, idx) => {
                  const pct = (idx / Math.max(1, peaks.length - 1)) * 100;
                  const inside = pct >= startPct && pct <= endPct;
                  return (
                    <div
                      key={idx}
                      className={`flex-1 rounded-full transition-colors ${
                        inside ? 'bg-emerald-500/85' : 'bg-emerald-300/45'
                      }`}
                      style={{ height: `${Math.round(v * 76)}%` }}
                    />
                  );
                })}

                {/* Playhead */}
                <div
                  className="absolute inset-y-1 w-0.5 bg-teal-700 z-20 pointer-events-none"
                  style={{ left: `${playPct}%` }}
                />

                {/* Start Handle */}
                <div
                  role="slider"
                  aria-label="开始时间"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                    setDraggingHandle('start');
                  }}
                  style={{ left: `${startPct}%` }}
                  className="absolute inset-y-0 -translate-x-1/2 w-5 z-30 flex items-center justify-center cursor-ew-resize group"
                >
                  <div className="w-2.5 h-12 rounded-full bg-emerald-600 border-2 border-white shadow-md group-hover:scale-110 transition-transform" />
                </div>

                {/* End Handle */}
                <div
                  role="slider"
                  aria-label="结束时间"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                    setDraggingHandle('end');
                  }}
                  style={{ left: `${endPct}%` }}
                  className="absolute inset-y-0 -translate-x-1/2 w-5 z-30 flex items-center justify-center cursor-ew-resize group"
                >
                  <div className="w-2.5 h-12 rounded-full bg-teal-600 border-2 border-white shadow-md group-hover:scale-110 transition-transform" />
                </div>
              </div>
            )}

            {/* Playback & Precise Time Inputs */}
            <div className="flex flex-wrap items-center gap-2.5">
              {task.previewUrl && (
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? '暂停' : '试听选段'}
                </button>
              )}

              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <label className="flex-1 flex items-center gap-1.5 bg-slate-50 border border-emerald-200/70 rounded-xl px-2.5 py-1.5 text-xs">
                  <span className="text-slate-400 shrink-0">起点</span>
                  <input
                    type="text"
                    value={startText}
                    onChange={(e) => setStartText(e.target.value)}
                    onBlur={commitStartText}
                    className="w-full bg-transparent text-slate-700 font-mono text-xs focus:outline-none"
                  />
                </label>
                <span className="text-slate-300">-</span>
                <label className="flex-1 flex items-center gap-1.5 bg-slate-50 border border-emerald-200/70 rounded-xl px-2.5 py-1.5 text-xs">
                  <span className="text-slate-400 shrink-0">终点</span>
                  <input
                    type="text"
                    value={endText}
                    onChange={(e) => setEndText(e.target.value)}
                    onBlur={commitEndText}
                    className="w-full bg-transparent text-slate-700 font-mono text-xs focus:outline-none"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Volume Gain */}
          <div className="space-y-2.5 pt-4 border-t border-emerald-100">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Volume2 className="w-4 h-4 text-emerald-600" />
                音量增益
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-emerald-700">
                  {volumeDb > 0 ? `+${volumeDb} dB` : `${volumeDb} dB`}
                </span>
                {volumeDb !== 0 && (
                  <button
                    type="button"
                    onClick={() => setVolumeDb(0)}
                    className="text-[11px] text-slate-400 hover:text-emerald-600 cursor-pointer"
                  >
                    归零
                  </button>
                )}
              </div>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={volumeDb}
              onChange={(e) => setVolumeDb(Number(e.target.value))}
              className="w-full mint-slider"
            />
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>-12 dB（更柔和）</span>
              <span>0 dB（原音量）</span>
              <span>+12 dB（更响亮）</span>
            </div>
          </div>

          {/* Fade In / Fade Out */}
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-emerald-100">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                淡入时长
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FADE_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setFadeIn(sec)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      fadeIn === sec
                        ? 'bg-emerald-500 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    {sec === 0 ? '关闭' : `${sec}秒`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                淡出时长
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FADE_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setFadeOut(sec)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      fadeOut === sec
                        ? 'bg-teal-500 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-700'
                    }`}
                  >
                    {sec === 0 ? '关闭' : `${sec}秒`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-emerald-100 bg-slate-50/70 flex items-center justify-between gap-2 safe-bottom">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重置全部
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-white cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Check className="w-4 h-4" />
              应用设置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
