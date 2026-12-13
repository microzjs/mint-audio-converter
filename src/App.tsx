import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Trash2,
  Download,
  Sparkles,
  CheckCheck,
  Music,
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
  const [isFullscreen, setIsFullscreen] = useState(false);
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
    }, 3400);
  }, []);

  // Sync Windows fullscreen state
  useEffect(() => {
    if (!window.electronAPI?.getWindowState || !window.electronAPI?.onWindowState) return;
    window.electronAPI
      .getWindowState()
      .then((st) => setIsFullscreen(st.isFullscreen))
      .catch(() => {});
    const unsubscribe = window.electronAPI.onWindowState((st) => {
      setIsFullscreen(st.isFullscreen);
    });
    return unsubscribe;
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    window.electronAPI?.toggleFullscreen?.().then((next) => {
      setIsFullscreen(next);
    });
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
      audio.onended = () => setPlayingTaskId(null);
      audio.onerror = () => {
        setPlayingTaskId(null);
        showToast('error', '该文件暂时不能直接试听，转成 MP3 后就可以播放');
      };
      audio
        .play()
        .then(() => setPlayingTaskId(task.id))
        .catch(() => {
          setPlayingTaskId(null);
          showToast('error', '该文件暂时不能直接试听，转成 MP3 后就可以播放');
        });
    },
    [playingTaskId, showToast, stopPreviewPlayback]
  );

  // Add native Windows files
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
      showToast('info', `已加入 ${newTasks.length} 个文件，点下方绿色按钮即可开始转换`);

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
      showToast('info', `已加入 ${newTasks.length} 个文件，点下方绿色按钮开始转换`);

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
      showToast('success', '已更换保存文件夹');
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
        const msg = err instanceof Error ? err.message : '转换时出现问题，请重试';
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
        showToast('info', '正在转换中，请稍等一下');
        return;
      }
      setIsBatchRunning(true);
      const ok = await runSingleTask(task, settings);
      setIsBatchRunning(false);
      if (ok) {
        showToast(
          'success',
          platform === 'android'
            ? '已经转好了！已保存到手机 文档/MintAudio'
            : platform === 'windows'
            ? '已经转好了！点击“打开文件夹”即可看到'
            : '已经转好了！点击“保存音频”即可下载'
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
      showToast('success', `全部转换完成，共转好 ${successCount} 个文件！`);
    }
  }, [runSingleTask, settings, showToast, tasks]);

  const handleStopAll = useCallback(async () => {
    batchStopRef.current = true;
    if (activeTaskIdRef.current) {
      await cancelTask(activeTaskIdRef.current);
    }
    setIsBatchRunning(false);
    showToast('info', '已停止转换');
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
      showToast('success', `正在保存 ${ready.length} 个音频文件`);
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
      showToast('success', '剪辑和音量设置已保存');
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
        <div className="fixed inset-0 z-40 bg-emerald-500/18 backdrop-blur-[2px] border-4 border-dashed border-emerald-600 m-4 rounded-3xl pointer-events-none flex items-center justify-center">
          <div className="px-8 py-6 rounded-3xl bg-white shadow-2xl border-2 border-emerald-300 text-emerald-900 font-extrabold text-2xl flex items-center gap-3">
            <Sparkles className="w-7 h-7 text-emerald-600" />
            松开鼠标，立即加入文件
          </div>
        </div>
      )}

      <Header
        platform={platform}
        version={typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.1.0'}
        taskCount={tasks.length}
        doneCount={doneCount}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
      />

      {/* Adaptive Responsive Container: Single-column on Android/Mobile, Full-width Dual-column on Desktop/Fullscreen */}
      <main className="flex-1 w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-32">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
          {/* Left Panel (Step 1 + Step 2) */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-24">
            <DropZone
              compact={tasks.length > 0}
              isDragging={isDragging}
              platform={platform}
              onPickNative={handlePickNative}
              onFilesSelected={handleFilesSelected}
            />

            <SettingsBar
              settings={settings}
              platform={platform}
              disabled={isBatchRunning}
              onChange={setSettings}
              onPickOutputDir={handlePickOutputDir}
            />
          </div>

          {/* Right Panel (Step 3: File Queue / Simple 3-step Guide) */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            {tasks.length > 0 ? (
              <section className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full bg-emerald-600 text-white text-base font-extrabold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                      已选文件列表（共 {tasks.length} 个）
                    </h2>
                  </div>

                  {!isBatchRunning && (
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-base font-bold text-slate-700 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      全部清空
                    </button>
                  )}
                </div>

                <div className="space-y-3.5">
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
            ) : (
              <section className="mint-card rounded-3xl p-6 sm:p-8 lg:p-10 space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Music className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      三步就能转好音频，非常简单
                    </h2>
                    <p className="text-base text-slate-600 mt-0.5">
                      全程不花流量、不用注册账号、不用联网
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/80 p-5 space-y-2">
                    <span className="inline-flex w-9 h-9 rounded-full bg-emerald-600 text-white text-lg font-extrabold items-center justify-center">
                      1
                    </span>
                    <h3 className="text-lg font-extrabold text-slate-900">选文件</h3>
                    <p className="text-base text-slate-700 leading-relaxed">
                      点击“点这里选文件”，选好歌曲、录音或视频，一次可以选好几个。
                    </p>
                  </div>

                  <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/80 p-5 space-y-2">
                    <span className="inline-flex w-9 h-9 rounded-full bg-emerald-600 text-white text-lg font-extrabold items-center justify-center">
                      2
                    </span>
                    <h3 className="text-lg font-extrabold text-slate-900">选格式</h3>
                    <p className="text-base text-slate-700 leading-relaxed">
                      一般直接选默认的 <strong>MP3</strong> 就行，手机、广场舞音箱、U盘都能放。
                    </p>
                  </div>

                  <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/80 p-5 space-y-2">
                    <span className="inline-flex w-9 h-9 rounded-full bg-emerald-600 text-white text-lg font-extrabold items-center justify-center">
                      3
                    </span>
                    <h3 className="text-lg font-extrabold text-slate-900">点转换</h3>
                    <p className="text-base text-slate-700 leading-relaxed">
                      点底部大绿色按钮开始转换，几秒钟转好后就能直接试听或打开文件夹。
                    </p>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Large Sticky Bottom Action Bar */}
      {tasks.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t-2 border-emerald-200 shadow-[0_-8px_28px_rgba(16,185,129,0.12)] safe-bottom px-4 sm:px-6 lg:px-10 pt-3.5">
          <div className="w-full max-w-[1760px] mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="text-base sm:text-lg font-bold text-slate-800 text-center sm:text-left">
              {isBatchRunning ? (
                <span className="text-emerald-800">正在转换中，请稍等片刻…</span>
              ) : pendingCount > 0 ? (
                <span>
                  还有 <strong className="text-emerald-700 text-xl">{pendingCount}</strong> 个文件等待转换
                  {doneCount > 0 && (
                    <span className="text-slate-600 ml-2">（已转好 {doneCount} 个）</span>
                  )}
                </span>
              ) : (
                <span className="text-emerald-800">
                  全部 {doneCount} 个文件都已经转好了！
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {platform === 'web' && doneCount > 0 && !isBatchRunning && (
                <button
                  type="button"
                  onClick={handleDownloadAllWeb}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-lg font-extrabold cursor-pointer"
                >
                  <Download className="w-5 h-5" />
                  全部保存 ({doneCount})
                </button>
              )}

              {isBatchRunning ? (
                <button
                  type="button"
                  onClick={handleStopAll}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-lg sm:text-xl font-extrabold shadow-md cursor-pointer"
                >
                  <Square className="w-5 h-5 fill-current" />
                  停止转换
                </button>
              ) : pendingCount > 0 ? (
                <button
                  type="button"
                  onClick={handleConvertAll}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-9 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-lg sm:text-xl font-extrabold shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
                >
                  <Play className="w-6 h-6 fill-current" />
                  开始转换（共 {pendingCount} 个）
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg sm:text-xl font-extrabold shadow-md cursor-pointer"
                >
                  <CheckCheck className="w-6 h-6" />
                  全部完成 · 清空列表
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Senior-Friendly Trim & Volume Modal */}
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
