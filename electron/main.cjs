const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');

let ffmpegPath = require('ffmpeg-static');
if (ffmpegPath && ffmpegPath.includes('app.asar')) {
  ffmpegPath = ffmpegPath.replace('app.asar', 'app.asar.unpacked');
}

const activeProcesses = new Map();
let mainWindow = null;

// Register custom scheme for fast local audio playback & range-seeking
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'mint-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 820,
    minHeight: 620,
    resizable: true,
    maximizable: true,
    fullscreenable: true,
    backgroundColor: '#f3fbf7',
    title: `薄荷音频转换 v${app.getVersion()}`,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  const emitWindowState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send('window:state', {
      isFullscreen: mainWindow.isFullScreen(),
      isMaximized: mainWindow.isMaximized(),
    });
  };

  mainWindow.on('enter-full-screen', emitWindowState);
  mainWindow.on('leave-full-screen', emitWindowState);
  mainWindow.on('maximize', emitWindowState);
  mainWindow.on('unmaximize', emitWindowState);

  // Support F11 toggle and Esc exit from fullscreen for easy senior operation
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !mainWindow) return;
    if (input.key === 'F11') {
      event.preventDefault();
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    } else if (input.key === 'Escape' && mainWindow.isFullScreen()) {
      event.preventDefault();
      mainWindow.setFullScreen(false);
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  if (!app.isPackaged && process.env.NODE_ENV !== 'production') {
    mainWindow.loadURL(devUrl).catch(() => {
      mainWindow?.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function parseTimeToSeconds(timeStr) {
  const match = timeStr.match(/(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  return parseInt(match[1], 10) * 3600 + parseInt(match[2], 10) * 60 + parseFloat(match[3]);
}

function probeMediaFile(filePath) {
  return new Promise((resolve) => {
    if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
      resolve({ duration: 0, bitrate: 0, sampleRate: 0, channels: 0, codec: '' });
      return;
    }
    const proc = spawn(ffmpegPath, ['-hide_banner', '-i', filePath], { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('close', () => {
      const durMatch = stderr.match(/Duration:\s*(\d+:\d+:\d+(?:\.\d+)?)/);
      const duration = durMatch ? parseTimeToSeconds(durMatch[1]) : 0;
      const brMatch = stderr.match(/bitrate:\s*(\d+)\s*kb\/s/i);
      const bitrate = brMatch ? parseInt(brMatch[1], 10) : 0;
      const audioMatch = stderr.match(/Audio:\s*([^,\s]+)[^,\n]*,\s*(\d+)\s*Hz,\s*([^,\n]+)/i);
      const codec = audioMatch ? audioMatch[1] : '';
      const sampleRate = audioMatch ? parseInt(audioMatch[2], 10) : 0;
      const chDesc = audioMatch ? audioMatch[3].toLowerCase() : '';
      const channels = chDesc.includes('mono') ? 1 : chDesc.includes('stereo') ? 2 : 0;
      resolve({ duration, bitrate, sampleRate, channels, codec });
    });
    proc.on('error', () => {
      resolve({ duration: 0, bitrate: 0, sampleRate: 0, channels: 0, codec: '' });
    });
  });
}

function resolveUniqueOutputPath(targetDir, baseName, ext, sourcePath) {
  let candidate = path.join(targetDir, `${baseName}.${ext}`);
  let counter = 1;
  while (
    fs.existsSync(candidate) ||
    path.resolve(candidate).toLowerCase() === path.resolve(sourcePath).toLowerCase()
  ) {
    candidate = path.join(targetDir, `${baseName} (${counter}).${ext}`);
    counter += 1;
  }
  return candidate;
}

function buildFfmpegArgs({
  inputPath,
  outputPath,
  format,
  bitrate,
  sampleRate,
  channels,
  trimStart,
  trimEnd,
  volumeDb,
  fadeIn,
  fadeOut,
  duration,
}) {
  const args = ['-hide_banner', '-y'];

  const hasTrimStart = typeof trimStart === 'number' && trimStart > 0;
  const hasTrimEnd = typeof trimEnd === 'number' && trimEnd > 0 && (!duration || trimEnd < duration - 0.05);

  if (hasTrimStart) {
    args.push('-ss', trimStart.toFixed(3));
  }

  args.push('-i', inputPath);

  if (hasTrimEnd) {
    const clipLen = Math.max(0.1, trimEnd - (hasTrimStart ? trimStart : 0));
    args.push('-t', clipLen.toFixed(3));
  }

  // Strip video stream so video-to-audio extraction always produces pure audio
  args.push('-vn');

  // Audio filters: volume gain + fade-in + fade-out
  const filters = [];
  if (typeof volumeDb === 'number' && Math.abs(volumeDb) >= 0.1) {
    filters.push(`volume=${volumeDb.toFixed(1)}dB`);
  }
  const effectiveDuration =
    hasTrimEnd
      ? Math.max(0.1, trimEnd - (hasTrimStart ? trimStart : 0))
      : duration > 0
      ? Math.max(0.1, duration - (hasTrimStart ? trimStart : 0))
      : 0;

  if (typeof fadeIn === 'number' && fadeIn > 0) {
    const d = effectiveDuration > 0 ? Math.min(fadeIn, effectiveDuration / 2) : fadeIn;
    filters.push(`afade=t=in:st=0:d=${d.toFixed(2)}`);
  }
  if (typeof fadeOut === 'number' && fadeOut > 0 && effectiveDuration > 0) {
    const d = Math.min(fadeOut, effectiveDuration / 2);
    const st = Math.max(0, effectiveDuration - d);
    filters.push(`afade=t=out:st=${st.toFixed(2)}:d=${d.toFixed(2)}`);
  }

  if (filters.length > 0) {
    args.push('-af', filters.join(','));
  }

  // Sample rate & channels
  if (sampleRate && sampleRate !== 'original') {
    args.push('-ar', String(sampleRate));
  }
  if (channels && channels !== 'original') {
    args.push('-ac', String(channels));
  }

  // Codec & bitrate per output format
  switch (format) {
    case 'mp3':
      args.push('-c:a', 'libmp3lame', '-b:a', bitrate || '192k');
      break;
    case 'wav':
      args.push('-c:a', 'pcm_s16le');
      break;
    case 'flac':
      args.push('-c:a', 'flac', '-compression_level', '5');
      break;
    case 'm4a':
      args.push('-c:a', 'aac', '-b:a', bitrate || '192k', '-movflags', '+faststart');
      break;
    case 'ogg':
      args.push('-c:a', 'libvorbis', '-b:a', bitrate || '192k');
      break;
    case 'opus':
      args.push('-c:a', 'libopus', '-b:a', bitrate || '128k');
      break;
    case 'aiff':
      args.push('-c:a', 'pcm_s16be');
      break;
    default:
      args.push('-c:a', 'libmp3lame', '-b:a', bitrate || '192k');
      break;
  }

  args.push(outputPath);
  return { args, effectiveDuration };
}

app.whenReady().then(() => {
  // Stream local files cleanly via mint-media://local/?path=<encodedPath>
  protocol.handle('mint-media', (request) => {
    const urlObj = new URL(request.url);
    const filePath = urlObj.searchParams.get('path');
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Not found', { status: 404 });
    }
    return net.fetch(pathToFileURL(filePath).href, {
      headers: request.headers,
    });
  });

  ipcMain.handle('app:getInfo', () => ({
    platform: process.platform,
    version: app.getVersion(),
    isElectron: true,
    ffmpegAvailable: Boolean(ffmpegPath && fs.existsSync(ffmpegPath)),
  }));

  ipcMain.handle('dialog:pickFiles', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择音频或视频文件',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: '音频与视频文件',
          extensions: [
            'mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg', 'opus', 'wma', 'aiff', 'aif', 'amr', 'ape', 'wv', 'caf', 'mka',
            'mp4', 'mov', 'mkv', 'avi', 'webm', 'flv', 'wmv', 'm4v', 'ts', '3gp',
          ],
        },
        { name: '所有文件', extensions: ['*'] },
      ],
    });
    if (result.canceled) return [];
    return result.filePaths
      .filter((p) => fs.existsSync(p))
      .map((p) => {
        const stat = fs.statSync(p);
        return {
          path: p,
          name: path.basename(p),
          size: stat.size,
        };
      });
  });

  ipcMain.handle('dialog:pickOutputDir', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择转换结果保存目录',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('file:stat', (_event, filePath) => {
    if (!filePath || !fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    return {
      path: filePath,
      name: path.basename(filePath),
      size: stat.size,
    };
  });

  ipcMain.handle('file:probe', async (_event, filePath) => {
    return probeMediaFile(filePath);
  });

  ipcMain.handle('file:readPreviewChunk', async (_event, filePath) => {
    // Allow waveform decoding for files up to 80MB in renderer
    if (!filePath || !fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    if (stat.size > 80 * 1024 * 1024) return null;
    return fs.readFileSync(filePath);
  });

  ipcMain.handle('audio:convert', async (event, payload) => {
    const { taskId, inputPath, outputDir, format } = payload;
    if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
      throw new Error('未找到内置 FFmpeg 引擎，请重新安装软件。');
    }
    if (!inputPath || !fs.existsSync(inputPath)) {
      throw new Error('源文件不存在或已被移动。');
    }

    const targetDir = outputDir && fs.existsSync(outputDir) ? outputDir : path.dirname(inputPath);
    const parsed = path.parse(inputPath);
    const outputPath = resolveUniqueOutputPath(targetDir, parsed.name, format, inputPath);

    let duration = payload.duration || 0;
    if (!duration) {
      const info = await probeMediaFile(inputPath);
      duration = info.duration || 0;
    }

    const { args, effectiveDuration } = buildFfmpegArgs({
      ...payload,
      outputPath,
      duration,
    });

    return new Promise((resolve, reject) => {
      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      activeProcesses.set(taskId, proc);

      let stderrTail = '';
      let lastPct = 0;

      proc.stderr.on('data', (chunk) => {
        const text = chunk.toString();
        stderrTail = (stderrTail + text).slice(-2000);
        if (effectiveDuration > 0) {
          const matches = [...text.matchAll(/time=(\d+:\d+:\d+(?:\.\d+)?)/g)];
          if (matches.length > 0) {
            const currentSec = parseTimeToSeconds(matches[matches.length - 1][1]);
            const pct = Math.min(99, Math.max(1, Math.round((currentSec / effectiveDuration) * 100)));
            if (pct > lastPct) {
              lastPct = pct;
              event.sender.send('audio:progress', { taskId, progress: pct });
            }
          }
        }
      });

      proc.on('close', (code, signal) => {
        activeProcesses.delete(taskId);
        if (signal === 'SIGKILL' || signal === 'SIGTERM') {
          if (fs.existsSync(outputPath)) {
            try { fs.unlinkSync(outputPath); } catch {}
          }
          reject(new Error('已取消转换'));
          return;
        }
        if (code !== 0) {
          if (fs.existsSync(outputPath)) {
            try { fs.unlinkSync(outputPath); } catch {}
          }
          const lines = stderrTail.trim().split(/\r?\n/);
          const errLine = lines[lines.length - 1] || `FFmpeg 退出码 ${code}`;
          reject(new Error(`转换失败：${errLine}`));
          return;
        }
        const stat = fs.existsSync(outputPath) ? fs.statSync(outputPath) : { size: 0 };
        event.sender.send('audio:progress', { taskId, progress: 100 });
        resolve({
          outputPath,
          outputName: path.basename(outputPath),
          outputSize: stat.size,
        });
      });

      proc.on('error', (err) => {
        activeProcesses.delete(taskId);
        reject(new Error(`无法启动 FFmpeg：${err.message}`));
      });
    });
  });

  ipcMain.handle('audio:cancel', (_event, taskId) => {
    const proc = activeProcesses.get(taskId);
    if (proc) {
      proc.kill('SIGTERM');
      activeProcesses.delete(taskId);
      return true;
    }
    return false;
  });

  ipcMain.handle('shell:showItemInFolder', (_event, filePath) => {
    if (filePath && fs.existsSync(filePath)) {
      shell.showItemInFolder(filePath);
      return true;
    }
    return false;
  });

  ipcMain.handle('shell:openPath', async (_event, targetPath) => {
    if (targetPath && fs.existsSync(targetPath)) {
      await shell.openPath(targetPath);
      return true;
    }
    return false;
  });

  ipcMain.handle('window:getState', () => ({
    isFullscreen: Boolean(mainWindow?.isFullScreen()),
    isMaximized: Boolean(mainWindow?.isMaximized()),
  }));

  ipcMain.handle('window:toggleFullscreen', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    return next;
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  for (const proc of activeProcesses.values()) {
    try { proc.kill('SIGTERM'); } catch {}
  }
  activeProcesses.clear();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
