import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Trash2,
  Download,
  Sparkles,
  CheckCheck,
  Wand2,
} from 'lucide-react';
import { Header } from './components/Header';
import { DropZone } from './components/DropZone';
import { SettingsBar } from './components/SettingsBar';
import { FileCard } from './components/FileCard';
import { AudioEditorModal } from './components/AudioEditorModal';
import { ToastContainer, type ToastMessage } from './components/Toast';
import type { AudioEditParams, AudioTask, ConversionSettings } from './engine/types';
import {
  DEFAULT_EDIT_PARAMS,
  DEFAULT_SETTINGS,
  getFileExt,
  isVideoFilename,
} from './engine/formatConfig';
import {
  cancelTask,
  convertTask,
  detectPlatform,
  shareAndroidFile,
  triggerWebDownload,
} from './engine/converter';
import { probeWebMediaDuration } from './engine/audioUtils';

function createTaskId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const platform = useMemo(() => detectPlatform(), []);
  const [settings, setSettings] = useState<ConversionSettings>(DEFAULT_SETTINGS);
  const [tasks, setTasks] = useState<AudioTask[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [playingTaskId, setPlayingTaskId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dragCounterRef = useRef(0);
  const batchStopRef = useRef(false);
  const activeTaskIdRef = useRef<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const toastIdRef = useRef(1);

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  // Cleanup audio player on unmount
  useEffect(() => {
    return () => {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
      }
    };
  }, []);

  const stopPreviewPlayback = useCallback(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    setPlayingTaskId(null);
  }, []);

  const handleTogglePlay = useCallback(
    (task: AudioTask) => {
      const url = task.outputUrl || task.previewUrl;
      if (!url) return;

      if (playingTaskId === task.id && audioPlayerRef.current) {
        stopPreviewPlayback();
        return;
      }

      stopPreviewPlayback();
      const audio = new Audio(url);
      audioPlayerRef.current = audio;
      audio.onended = () => {
        setPlayingTaskId(null);
      };
      audio.onerror = () => {
        setPlayingTaskId(null);
        showToast('error', '该文件格式暂不支持直接试听，转换后即可播放');
      };
      audio
        .play()
        .then(() => setPlayingTaskId(task.id))
        .catch(() => {
          setPlayingTaskId(null);
          showToast('error', '该文件格式暂不支持直接试听，转换后即可播放');
        });
    },
    [playingTaskId, showToast, stopPreviewPlayback]
  );

  // Add native Windows files (from dialog or Electron drag-drop)
  const addNativePaths = useCallback(
    async (items: Array<{ path: string; name: string; size: number }>) => {
      if (!window.electronAPI || items.length === 0) return;

      const newTasks: AudioTask[] = items.map((item) => ({
        id: createTaskId(),
        name: item.name,
        sourceExt: getFileExt(item.name),
        isVideo: isVideoFilename(item.name),
        size: item.size,
        duration: 0,
        filePath: item.path,
        previewUrl: window.electronAPI!.getMediaUrl(item.path),
        edit: { ...DEFAULT_EDIT_PARAMS },
        status: 'idle',
        progress: 0,
      }));

      setTasks((prev) => [...prev, ...newTasks]);
      showToast('info', `已添加 ${newTasks.length} 个文件`);

      // Probe metadata asynchronously via native FFmpeg
      for (const t of newTasks) {
        if (!t.filePath) continue;
        window.electronAPI
          .probeFile(t.filePath)
          .then((meta) => {
            setTasks((prev) =>
              prev.map((item) =>
                item.id === t.id
                  ? {
                      ...item,
                      duration: meta.duration || item.duration,
                      sampleRate: meta.sampleRate || undefined,
                      channels: meta.channels || undefined,
                      bitrate: meta.bitrate || undefined,
                      codec: meta.codec || undefined,
                    }
                  : item
              )
            );
          })
          .catch(() => {});
      }
    },
    [showToast]
  );

  // Add File objects (Android / Web / Drag-drop)
  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      // On Windows Electron, resolve real native disk paths from dropped files
      if (platform === 'windows' && window.electronAPI) {
        const nativeItems: Array<{ path: string; name: string; size: number }> = [];
        for (const f of files) {
          try {
            const p = window.electronAPI.getPathForFile(f);
            if (p) {
              nativeItems.push({ path: p, name: f.name, size: f.size });
            }
          } catch {}
        }
        if (nativeItems.length > 0) {
          await addNativePaths(nativeItems);
          return;
        }
      }

      const newTasks: AudioTask[] = files.map((file) => {
        const previewUrl = URL.createObjectURL(file);
        return {
          id: createTaskId(),
          name: file.name,
          sourceExt: getFileExt(file.name),
          isVideo: isVideoFilename(file.name),
          size: file.size,
          duration: 0,
          file,
          previewUrl,
          edit: { ...DEFAULT_EDIT_PARAMS },
          status: 'idle',
          progress: 0,
        };
      });

      setTasks((prev) => [...prev, ...newTasks]);
      showToast('info', `已添加 ${newTasks.length} 个文件`);

      // Probe durations asynchronously
      for (const t of newTasks) {
        if (!t.previewUrl) continue;
        probeWebMediaDuration(t.previewUrl, t.isVideo)
          .then((dur) => {
            if (dur > 0) {
              setTasks((prev) =>
                prev.map((item) => (item.id === t.id ? { ...item, duration: dur } : item))
              );
            }
          })
          .catch(() => {});
      }
    },
    [addNativePaths, platform, showToast]
  );

  const handlePickNative = useCallback(async () => {
    if (!window.electronAPI) return;
    const picked = await window.electronAPI.pickFiles();
    if (picked.length > 0) {
      await addNativePaths(picked);
    }
  }, [addNativePaths]);

  const handlePickOutputDir = useCallback(async () => {
    if (!window.electronAPI) return;
    const dir = await window.electronAPI.pickOutputDir();
    if (dir) {
      setSettings((prev) => ({ ...prev, outputDir: dir }));
      showToast('info', '已更新输出保存目录');
    }
  }, [showToast]);

  // Global drag-and-drop listeners
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current += 1;
      if (e.dataTransfer?.types?.includes('Files')) {
        setIsDragging(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
      if (dragCounterRef.current === 0) {
        setIsDragging(false);
      }
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsDragging(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        handleFilesSelected(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleFilesSelected]);

  // Core single task runner
  const runSingleTask = useCallback(
    async (task: AudioTask, activeSettings: ConversionSettings): Promise<boolean> => {
      activeTaskIdRef.current = task.id;
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? { ...item, status: 'converting', progress: 1, error: undefined }
            : item
        )
      );

      try {
        const res = await convertTask(task, activeSettings, (progress) => {
          setTasks((prev) =>
            prev.map((item) => (item.id === task.id ? { ...item, progress } : item))
          );
        });

        setTasks((prev) =>
          prev.map((item) => {
            if (item.id !== task.id) return item;
            if (item.outputUrl && item.outputUrl.startsWith('blob:')) {
              URL.revokeObjectURL(item.outputUrl);
            }
            return {
              ...item,
              status: 'done',
              progress: 100,
              error: undefined,
              outputFormat: activeSettings.format,
              outputName: res.outputName,
              outputSize: res.outputSize,
              outputPath: res.outputPath,
              outputBlob: res.outputBlob,
              outputUrl: res.outputUrl,
              savedToDevice: res.savedToDevice,
            };
          })
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '转换发生未知错误';
        setTasks((prev) =>
          prev.map((item) =>
            item.id === task.id
              ? {
                  ...item,
                  status: msg.includes('取消') ? 'idle' : 'error',
                  progress: 0,
                  error: msg.includes('取消') ? undefined : msg,
                }
              : item
          )
        );
        return false;
      } finally {
        activeTaskIdRef.current = null;
      }
    },
    []
  );

  const handleConvertOne = useCallback(
    async (task: AudioTask) => {
      if (isBatchRunning) {
        showToast('info', '正在执行批量转换，请稍候');
        return;
      }
      setIsBatchRunning(true);
      const ok = await runSingleTask(task, settings);
      setIsBatchRunning(false);
      if (ok) {
        showToast(
          'success',
          platform === 'android'
            ? '转换完成，已保存至 文档/MintAudio'
            : platform === 'windows'
            ? '转换完成！点击“打开位置”查看文件'
            : '转换完成！点击“保存”下载音频'
        );
      }
    },
    [isBatchRunning, platform, runSingleTask, settings, showToast]
  );

  const handleConvertAll = useCallback(async () => {
    const queue = tasks.filter((t) => t.status === 'idle' || t.status === 'error');
    if (queue.length === 0) return;

    batchStopRef.current = false;
    setIsBatchRunning(true);
    let successCount = 0;

    for (const item of queue) {
      if (batchStopRef.current) break;
      const ok = await runSingleTask(item, settings);
      if (ok) successCount += 1;
    }

    setIsBatchRunning(false);
    if (!batchStopRef.current && successCount > 0) {
      showToast('success', `已完成 ${successCount} 个音频转换`);
    }
  }, [runSingleTask, settings, showToast, tasks]);

  const handleStopAll = useCallback(async () => {
    batchStopRef.current = true;
    if (activeTaskIdRef.current) {
      await cancelTask(activeTaskIdRef.current);
    }
    setIsBatchRunning(false);
    showToast('info', '已停止当前转换任务');
  }, [showToast]);

  const handleCancelOne = useCallback(
    async (task: AudioTask) => {
      batchStopRef.current = true;
      await cancelTask(task.id);
      setIsBatchRunning(false);
      showToast('info', '已取消转换');
    },
    [showToast]
  );

  const handleDownloadOrOpen = useCallback(
    async (task: AudioTask) => {
      if (platform === 'windows' && window.electronAPI && task.outputPath) {
        await window.electronAPI.showItemInFolder(task.outputPath);
      } else if (task.outputBlob && task.outputName) {
        triggerWebDownload(task.outputBlob, task.outputName);
      }
    },
    [platform]
  );

  const handleShareAndroid = useCallback(
    async (task: AudioTask) => {
      if (!task.outputBlob || !task.outputName) return;
      try {
        await shareAndroidFile(task.outputBlob, task.outputName, task.outputPath);
      } catch {
        showToast('info', '已取消分享');
      }
    },
    [showToast]
  );

  const handleDownloadAllWeb = useCallback(() => {
    const ready = tasks.filter((t) => t.status === 'done' && t.outputBlob && t.outputName);
    ready.forEach((t, idx) => {
      window.setTimeout(() => {
        if (t.outputBlob && t.outputName) {
          triggerWebDownload(t.outputBlob, t.outputName);
        }
      }, idx * 240);
    });
    if (ready.length > 0) {
      showToast('success', `已开始保存 ${ready.length} 个音频文件`);
    }
  }, [showToast, tasks]);

  const handleRemoveTask = useCallback(
    (taskId: string) => {
      if (playingTaskId === taskId) {
        stopPreviewPlayback();
      }
      setTasks((prev) => {
        const target = prev.find((t) => t.id === taskId);
        if (target?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(target.previewUrl);
        if (target?.outputUrl?.startsWith('blob:')) URL.revokeObjectURL(target.outputUrl);
        return prev.filter((t) => t.id !== taskId);
      });
    },
    [playingTaskId, stopPreviewPlayback]
  );

  const handleClearAll = useCallback(() => {
    stopPreviewPlayback();
    setTasks((prev) => {
      prev.forEach((t) => {
        if (t.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(t.previewUrl);
        if (t.outputUrl?.startsWith('blob:')) URL.revokeObjectURL(t.outputUrl);
      });
      return [];
    });
  }, [stopPreviewPlayback]);

  const handleSaveEdit = useCallback(
    (taskId: string, edit: AudioEditParams) => {
      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId
            ? {
                ...item,
                edit,
                status: item.status === 'done' ? 'idle' : item.status,
                progress: item.status === 'done' ? 0 : item.progress,
              }
            : item
        )
      );
      showToast('success', '已保存裁剪与音效设置');
    },
    [showToast]
  );

  const editingTask = useMemo(
    () => tasks.find((t) => t.id === editingTaskId) || null,
    [editingTaskId, tasks]
  );

  const pendingCount = useMemo(
    () => tasks.filter((t) => t.status === 'idle' || t.status === 'error').length,
    [tasks]
  );
  const doneCount = useMemo(
    () => tasks.filter((t) => t.status === 'done').length,
    [tasks]
  );

  return (
    <div className="min-h-screen mint-bg flex flex-col">
      <ToastContainer toasts={toasts} />

      {/* Full-window drag overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-40 bg-emerald-500/12 backdrop-blur-[2px] border-4 border-dashed border-emerald-500 m-3 rounded-3xl pointer-events-none flex items-center justify-center">
          <div className="px-6 py-4 rounded-2xl bg-white/95 shadow-xl border border-emerald-200 text-emerald-700 font-bold text-base flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-500" />
            松开即可导入音频或视频文件
          </div>
        </div>
      )}

      <Header platform={platform} taskCount={tasks.length} doneCount={doneCount} />

      <main className="flex-1 px-4 sm:px-6 pt-3 pb-28">
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Output Format & Quality Settings */}
          <SettingsBar
            settings={settings}
            platform={platform}
            disabled={isBatchRunning}
            onChange={setSettings}
            onPickOutputDir={handlePickOutputDir}
          />

          {/* Dropzone / Add files */}
          <DropZone
            compact={tasks.length > 0}
            isDragging={isDragging}
            platform={platform}
            onPickNative={handlePickNative}
            onFilesSelected={handleFilesSelected}
          />

          {/* Task List */}
          {tasks.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700">
                  <span>转换队列</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold">
                    {tasks.length}
                  </span>
                </div>
                {!isBatchRunning && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    清空列表
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {tasks.map((task) => (
                  <FileCard
                    key={task.id}
                    task={task}
                    targetFormat={settings.format}
                    platform={platform}
                    isPlaying={playingTaskId === task.id}
                    onTogglePlay={handleTogglePlay}
                    onOpenEditor={(t) => setEditingTaskId(t.id)}
                    onConvertOne={handleConvertOne}
                    onCancelOne={handleCancelOne}
                    onDownloadOrOpen={handleDownloadOrOpen}
                    onShareAndroid={handleShareAndroid}
                    onRemove={handleRemoveTask}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Feature Highlights when Empty */}
          {tasks.length === 0 && (
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="mint-card rounded-2xl p-4">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-2.5">
                  <Wand2 className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">极速批量互转</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  支持 MP3、WAV、FLAC、M4A、OGG、OPUS、AIFF 互转，自定义码率与采样率。
                </p>
              </div>
              <div className="mint-card rounded-2xl p-4">
                <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-600 flex items-center justify-center mb-2.5">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">视频提音频 · 随手裁剪</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  拖入 MP4/MOV/MKV 直接提取纯净音频，可视化波形截取片段并调节音量淡入淡出。
                </p>
              </div>
              <div className="mint-card rounded-2xl p-4">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-2.5">
                  <CheckCheck className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">纯本地零联网</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  内置离线音频引擎，国内网络或断网环境均可秒开畅用，隐私文件不上传云端。
                </p>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Sticky Bottom Action Bar */}
      {tasks.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-white/90 backdrop-blur-md border-t border-emerald-200/70 shadow-[0_-8px_24px_rgba(16,185,129,0.08)] safe-bottom px-4 sm:px-6 pt-3">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-slate-600 min-w-0">
              {isBatchRunning ? (
                <span className="font-semibold text-emerald-700">正在离线高速转换中…</span>
              ) : pendingCount > 0 ? (
                <span>
                  待转换 <strong className="text-slate-800">{pendingCount}</strong> 个
                  {doneCount > 0 && (
                    <span className="text-emerald-600 ml-1.5">· 已完成 {doneCount} 个</span>
                  )}
                </span>
              ) : (
                <span className="font-semibold text-emerald-700">
                  全部 {doneCount} 个文件已转换完成
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {platform === 'web' && doneCount > 0 && !isBatchRunning && (
                <button
                  type="button"
                  onClick={handleDownloadAllWeb}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  全部保存 ({doneCount})
                </button>
              )}

              {isBatchRunning ? (
                <button
                  type="button"
                  onClick={handleStopAll}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-xs sm:text-sm font-semibold shadow-md shadow-rose-500/20 cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                  停止转换
                </button>
              ) : pendingCount > 0 ? (
                <button
                  type="button"
                  onClick={handleConvertAll}
                  className="inline-flex items-center gap-1.5 px-5 sm:px-6 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-500/30 transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  开始全部转换 ({pendingCount})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                >
                  <CheckCheck className="w-4 h-4" />
                  完成并清空
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Waveform Trim & Effects Editor Modal */}
      {editingTask && (
        <AudioEditorModal
          task={editingTask}
          onClose={() => setEditingTaskId(null)}
          onSave={handleSaveEdit}
        />
      )}
    </div>
  );
}
