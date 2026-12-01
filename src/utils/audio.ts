export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

interface ParsedWav {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  pcmData: Uint8Array;
}

function parseWavBytes(wavBytes: Uint8Array): ParsedWav {
  const view = new DataView(
    wavBytes.buffer,
    wavBytes.byteOffset,
    wavBytes.byteLength
  );

  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataStart = 44;
  let dataLength = Math.max(0, wavBytes.byteLength - 44);

  if (
    wavBytes.byteLength >= 12 &&
    wavBytes[0] === 0x52 &&
    wavBytes[1] === 0x49 &&
    wavBytes[2] === 0x46 &&
    wavBytes[3] === 0x46
  ) {
    let offset = 12;
    while (offset + 8 <= wavBytes.byteLength) {
      const id = String.fromCharCode(
        wavBytes[offset],
        wavBytes[offset + 1],
        wavBytes[offset + 2],
        wavBytes[offset + 3]
      );
      const chunkSize = view.getUint32(offset + 4, true);

      if (id === "fmt " && offset + 8 + 16 <= wavBytes.byteLength) {
        numChannels = view.getUint16(offset + 10, true);
        sampleRate = view.getUint32(offset + 12, true);
        bitsPerSample = view.getUint16(offset + 22, true);
      } else if (id === "data") {
        dataStart = offset + 8;
        dataLength = Math.min(chunkSize, wavBytes.byteLength - dataStart);
        break;
      }

      offset += 8 + chunkSize + (chunkSize % 2);
    }
  }

  return {
    sampleRate,
    numChannels,
    bitsPerSample,
    pcmData: wavBytes.subarray(dataStart, dataStart + dataLength),
  };
}

function createWavHeader(
  pcmByteLength: number,
  sampleRate: number,
  numChannels: number,
  bitsPerSample: number
): Uint8Array {
  const header = new Uint8Array(44);
  const view = new DataView(header.buffer);
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  // "RIFF"
  header.set([0x52, 0x49, 0x46, 0x46], 0);
  view.setUint32(4, 36 + pcmByteLength, true);
  // "WAVE"
  header.set([0x57, 0x41, 0x56, 0x45], 8);
  // "fmt "
  header.set([0x66, 0x6d, 0x74, 0x20], 12);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  // "data"
  header.set([0x64, 0x61, 0x74, 0x61], 36);
  view.setUint32(40, pcmByteLength, true);

  return header;
}

export function buildWavFromChunks(
  base64Chunks: string[],
  barCount = 56
): { blob: Blob; durationSeconds: number; waveform: number[] } {
  const parsedChunks = base64Chunks.map((b64) =>
    parseWavBytes(base64ToUint8Array(b64))
  );

  const first = parsedChunks[0] ?? {
    sampleRate: 24000,
    numChannels: 1,
    bitsPerSample: 16,
    pcmData: new Uint8Array(0),
  };

  let totalPcmBytes = 0;
  for (const chunk of parsedChunks) {
    totalPcmBytes += chunk.pcmData.byteLength;
  }

  const header = createWavHeader(
    totalPcmBytes,
    first.sampleRate,
    first.numChannels,
    first.bitsPerSample
  );

  const blobParts: BlobPart[] = [header as unknown as BlobPart];
  for (const chunk of parsedChunks) {
    blobParts.push(chunk.pcmData as unknown as BlobPart);
  }
  const blob = new Blob(blobParts, { type: "audio/wav" });

  const bytesPerSample = Math.max(1, first.bitsPerSample / 8) * first.numChannels;
  const totalSamples = Math.floor(totalPcmBytes / bytesPerSample);
  const byteRate = first.sampleRate * bytesPerSample;
  const durationSeconds = byteRate > 0 ? totalPcmBytes / byteRate : 0;

  // Fast, memory-safe waveform sampling across all PCM chunks
  const rawBars = new Array<number>(barCount).fill(0);
  if (totalSamples > 0 && parsedChunks.length > 0) {
    const samplesPerBar = Math.max(1, Math.floor(totalSamples / barCount));
    const stride = Math.max(1, Math.floor(samplesPerBar / 64));

    let globalSampleIdx = 0;
    for (const chunk of parsedChunks) {
      const pcm = chunk.pcmData;
      const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
      const chunkSamples = Math.floor(pcm.byteLength / bytesPerSample);

      for (let s = 0; s < chunkSamples; s += stride) {
        const barIdx = Math.min(
          barCount - 1,
          Math.floor((globalSampleIdx + s) / samplesPerBar)
        );
        const bytePos = s * bytesPerSample;
        if (bytePos + 1 < pcm.byteLength) {
          const sample = Math.abs(view.getInt16(bytePos, true)) / 32768;
          if (sample > rawBars[barIdx]) {
            rawBars[barIdx] = sample;
          }
        }
      }

      globalSampleIdx += chunkSamples;
    }
  }

  const maxPeak = Math.max(...rawBars, 0.01);
  const waveform = rawBars.map((val) =>
    Number(Math.max(0.14, Math.min(1, val / maxPeak)).toFixed(3))
  );

  return { blob, durationSeconds, waveform };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  }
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
