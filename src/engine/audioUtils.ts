export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatTimePrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = seconds - mins * 60;
  const secStr = secs.toFixed(1).padStart(4, '0');
  return `${String(mins).padStart(2, '0')}:${secStr}`;
}

export function parseTimeInput(input: string, maxDuration: number): number | null {
  const clean = input.trim();
  if (!clean) return null;
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  let sec = 0;
  if (parts.length === 1) {
    sec = parts[0];
  } else if (parts.length === 2) {
    sec = parts[0] * 60 + parts[1];
  } else if (parts.length === 3) {
    sec = parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else {
    return null;
  }
  if (maxDuration > 0) {
    sec = Math.min(maxDuration, Math.max(0, sec));
  }
  return sec;
}

export function probeWebMediaDuration(url: string, isVideo: boolean): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(isVideo ? 'video' : 'audio');
    el.preload = 'metadata';
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(0);
    }, 5000);

    const cleanup = () => {
      window.clearTimeout(timer);
      el.removeAttribute('src');
      el.load();
    };

    el.onloadedmetadata = () => {
      const dur = Number.isFinite(el.duration) ? el.duration : 0;
      cleanup();
      resolve(dur);
    };
    el.onerror = () => {
      cleanup();
      resolve(0);
    };
    el.src = url;
  });
}

/**
 * Decodes waveform amplitude peaks (0..1) for the interactive audio trimmer.
 * Gracefully falls back to a smooth deterministic placeholder wave if the file
 * is too large or in an uncommon container the browser WebAudio decoder skips.
 */
export async function extractWaveformPeaks(
  source: { file?: File; filePath?: string },
  bars = 96
): Promise<number[]> {
  try {
    let arrayBuffer: ArrayBuffer | null = null;
    if (source.file) {
      if (source.file.size <= 60 * 1024 * 1024) {
        arrayBuffer = await source.file.arrayBuffer();
      }
    } else if (source.filePath && window.electronAPI) {
      const chunk = await window.electronAPI.readPreviewChunk(source.filePath);
      if (chunk) {
        arrayBuffer = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer;
      }
    }

    if (!arrayBuffer) {
      return generateFallbackWave(bars);
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const channelData = audioBuffer.getChannelData(0);
      const blockSize = Math.max(1, Math.floor(channelData.length / bars));
      const peaks: number[] = [];
      let maxPeak = 0.001;

      for (let i = 0; i < bars; i++) {
        const start = i * blockSize;
        const end = Math.min(channelData.length, start + blockSize);
        let peak = 0;
        const step = Math.max(1, Math.floor((end - start) / 120));
        for (let j = start; j < end; j += step) {
          const v = Math.abs(channelData[j]);
          if (v > peak) peak = v;
        }
        peaks.push(peak);
        if (peak > maxPeak) maxPeak = peak;
      }

      return peaks.map((p) => Math.max(0.08, p / maxPeak));
    } finally {
      await ctx.close().catch(() => {});
    }
  } catch {
    return generateFallbackWave(bars);
  }
}

function generateFallbackWave(bars: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < bars; i++) {
    const t = i / bars;
    const wave =
      0.38 +
      0.26 * Math.sin(t * Math.PI * 5.2) +
      0.16 * Math.cos(t * Math.PI * 13.7) +
      0.1 * Math.sin(t * Math.PI * 23.1);
    result.push(Math.min(0.95, Math.max(0.14, Math.abs(wave))));
  }
  return result;
}
