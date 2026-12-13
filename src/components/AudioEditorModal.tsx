import { useEffect, useRef, useState } from 'react';
import { X, Play, Pause, RotateCcw, Scissors, Volume2, Sparkles, Check, Minus, Plus } from 'lucide-react';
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

  useEffect(() => {
    let cancelled = false;
    extractWaveformPeaks({ file: task.file, filePath: task.filePath }, 72).then((p) => {
      if (!cancelled) setPeaks(p);
    });
    return () => {
      cancelled = true;
    };
  }, [task.file, task.filePath]);

  useEffect(() => {
    if (!task.previewUrl) return;
    const audio = new Audio(task.previewUrl);
    audioRef.current = audio;

    const onEnded = () => setIsPlaying(false);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.pause();
      audio.removeEventListener('ended', onEnded);
      audioRef.current = null;
    };
  }, [task.previewUrl]);

  useEffect(() => {
    if (audioRef.current) {
      const linear = Math.pow(10, volumeDb / 20);
      audioRef.current.volume = Math.min(1, Math.max(0.05, linear));
    }
  }, [volumeDb]);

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

  const volumeLabel =
    volumeDb === 0
      ? '原声大小'
      : volumeDb > 0
      ? `声音调大 ${volumeDb} 档`
      : `声音调小 ${Math.abs(volumeDb)} 档`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs p-0 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-emerald-200 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-emerald-100 flex items-center justify-between gap-3 bg-emerald-50/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Scissors className="w-5 h-5 text-emerald-700 shrink-0" />
              <h2 className="text-xl font-extrabold text-slate-900">剪辑与调声音</h2>
            </div>
            <p className="text-sm sm:text-base text-slate-600 truncate mt-0.5">{task.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-base font-bold cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
            <span>关闭</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Waveform Trimmer */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="font-extrabold text-slate-900">截取保留哪一段</span>
              <span className="text-emerald-800 font-bold tabular-nums">
                {duration > 0
                  ? `保留 ${formatTimePrecise(selectedLen)} / 总长 ${formatTimePrecise(duration)}`
                  : '可输入起止时间（如 00:10）'}
              </span>
            </div>

            {duration > 0 && (
              <div
                ref={waveRef}
                onPointerMove={handlePointerMove}
                onPointerUp={() => setDraggingHandle(null)}
                onPointerCancel={() => setDraggingHandle(null)}
                onClick={handleWaveClick}
                className="relative h-28 rounded-2xl bg-emerald-50 border-2 border-emerald-200 overflow-hidden select-none touch-none px-2 flex items-center gap-[2px] cursor-pointer"
              >
                <div
                  className="absolute inset-y-0 left-0 bg-slate-900/18 pointer-events-none z-10"
                  style={{ width: `${startPct}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0 bg-slate-900/18 pointer-events-none z-10"
                  style={{ width: `${Math.max(0, 100 - endPct)}%` }}
                />
                <div
                  className="absolute inset-y-0 border-y-2 border-emerald-600 bg-emerald-400/10 pointer-events-none z-10"
                  style={{ left: `${startPct}%`, width: `${Math.max(0, endPct - startPct)}%` }}
                />

                {(peaks.length > 0 ? peaks : Array.from({ length: 56 }, () => 0.35)).map((v, idx) => {
                  const pct = (idx / Math.max(1, peaks.length - 1)) * 100;
                  const inside = pct >= startPct && pct <= endPct;
                  return (
                    <div
                      key={idx}
                      className={`flex-1 rounded-full ${
                        inside ? 'bg-emerald-600/90' : 'bg-emerald-300/50'
                      }`}
                      style={{ height: `${Math.round(v * 76)}%` }}
                    />
                  );
                })}

                <div
                  className="absolute inset-y-1 w-1 bg-teal-800 z-20 pointer-events-none"
                  style={{ left: `${playPct}%` }}
                />

                {/* Large Drag Handles */}
                <div
                  role="slider"
                  aria-label="开始时间"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                    setDraggingHandle('start');
                  }}
                  style={{ left: `${startPct}%` }}
                  className="absolute inset-y-0 -translate-x-1/2 w-8 z-30 flex items-center justify-center cursor-ew-resize"
                >
                  <div className="w-4 h-16 rounded-full bg-emerald-700 border-2 border-white shadow-md" />
                </div>

                <div
                  role="slider"
                  aria-label="结束时间"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                    setDraggingHandle('end');
                  }}
                  style={{ left: `${endPct}%` }}
                  className="absolute inset-y-0 -translate-x-1/2 w-8 z-30 flex items-center justify-center cursor-ew-resize"
                >
                  <div className="w-4 h-16 rounded-full bg-teal-700 border-2 border-white shadow-md" />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {task.previewUrl && (
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-bold shadow-xs cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  <span>{isPlaying ? '暂停试听' : '试听这段'}</span>
                </button>
              )}

              <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                <label className="flex-1 flex items-center gap-2 bg-slate-50 border-2 border-emerald-200 rounded-2xl px-3 py-2 text-base">
                  <span className="text-slate-600 font-bold shrink-0">开始</span>
                  <input
                    type="text"
                    value={startText}
                    onChange={(e) => setStartText(e.target.value)}
                    onBlur={commitStartText}
                    className="w-full bg-transparent text-slate-900 font-mono font-bold text-base focus:outline-none"
                  />
                </label>
                <span className="text-slate-400 font-bold">到</span>
                <label className="flex-1 flex items-center gap-2 bg-slate-50 border-2 border-emerald-200 rounded-2xl px-3 py-2 text-base">
                  <span className="text-slate-600 font-bold shrink-0">结束</span>
                  <input
                    type="text"
                    value={endText}
                    onChange={(e) => setEndText(e.target.value)}
                    onBlur={commitEndText}
                    className="w-full bg-transparent text-slate-900 font-mono font-bold text-base focus:outline-none"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Volume Gain */}
          <div className="space-y-3 pt-5 border-t border-emerald-100">
            <div className="flex items-center justify-between gap-2 text-base">
              <span className="inline-flex items-center gap-2 font-extrabold text-slate-900">
                <Volume2 className="w-5 h-5 text-emerald-700" />
                调整声音大小
              </span>
              <span className="font-extrabold text-emerald-800">{volumeLabel}</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setVolumeDb((v) => Math.max(-12, v - 2))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-100 text-slate-800 text-base font-bold cursor-pointer shrink-0"
              >
                <Minus className="w-4 h-4" />
                调小
              </button>

              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={volumeDb}
                onChange={(e) => setVolumeDb(Number(e.target.value))}
                className="w-full mint-slider"
              />

              <button
                type="button"
                onClick={() => setVolumeDb((v) => Math.min(12, v + 2))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-100 text-slate-800 text-base font-bold cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                调大
              </button>
            </div>
          </div>

          {/* Fade In / Fade Out */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-emerald-100">
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-base font-extrabold text-slate-900">
                <Sparkles className="w-4 h-4 text-emerald-700" />
                开头声音渐强（淡入）
              </span>
              <div className="flex flex-wrap gap-2">
                {FADE_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setFadeIn(sec)}
                    className={`px-3.5 py-2 rounded-xl text-base font-bold cursor-pointer transition-colors ${
                      fadeIn === sec
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-800 hover:bg-emerald-50'
                    }`}
                  >
                    {sec === 0 ? '关闭' : `${sec}秒`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-base font-extrabold text-slate-900">
                <Sparkles className="w-4 h-4 text-teal-700" />
                结尾声音渐弱（淡出）
              </span>
              <div className="flex flex-wrap gap-2">
                {FADE_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setFadeOut(sec)}
                    className={`px-3.5 py-2 rounded-xl text-base font-bold cursor-pointer transition-colors ${
                      fadeOut === sec
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-slate-800 hover:bg-teal-50'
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
        <div className="px-5 py-4 border-t border-emerald-100 bg-slate-50 flex items-center justify-between gap-3 safe-bottom">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-base font-bold text-slate-700 hover:bg-white border border-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            恢复原样
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-extrabold shadow-md cursor-pointer"
          >
            <Check className="w-5 h-5" />
            保存修改
          </button>
        </div>
      </div>
    </div>
  );
}
