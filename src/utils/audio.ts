export function base64ToWavBlob(base64Audio: string, mimeType = "audio/wav"): Blob {
  const binary = atob(base64Audio);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function analyzeAudioBlob(
  blob: Blob,
  barCount = 56
): Promise<{ durationSeconds: number; waveform: number[] }> {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const channelData = audioBuffer.getChannelData(0);
      const step = Math.max(1, Math.floor(channelData.length / barCount));
      const rawBars: number[] = [];

      for (let i = 0; i < barCount; i++) {
        const start = i * step;
        const end = Math.min(start + step, channelData.length);
        let peak = 0;
        for (let j = start; j < end; j++) {
          const abs = Math.abs(channelData[j]);
          if (abs > peak) peak = abs;
        }
        rawBars.push(peak);
      }

      const maxPeak = Math.max(...rawBars, 0.01);
      const waveform = rawBars.map((val) =>
        Number(Math.max(0.14, Math.min(1, val / maxPeak)).toFixed(3))
      );

      return {
        durationSeconds: audioBuffer.duration,
        waveform,
      };
    } finally {
      await ctx.close().catch(() => undefined);
    }
  } catch {
    const fallbackWaveform = Array.from({ length: barCount }, (_, idx) =>
      Number((0.25 + 0.55 * Math.abs(Math.sin(idx * 0.45))).toFixed(3))
    );
    return {
      durationSeconds: 0,
      waveform: fallbackWaveform,
    };
  }
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function downloadWavUrl(audioUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = audioUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
