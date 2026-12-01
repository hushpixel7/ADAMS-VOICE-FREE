import { Download, Pause, Play, Volume2 } from "lucide-react";
import type { GeneratedTake } from "../types.ts";
import { downloadAudioUrl, formatTime } from "../utils/audio.ts";

interface AudioPlayerBarProps {
  take: GeneratedTake | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  onTogglePlay: () => void;
  onSeek: (ratio: number) => void;
  onChangePlaybackRate: (rate: number) => void;
}

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.3];

export function AudioPlayerBar({
  take,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  onTogglePlay,
  onSeek,
  onChangePlaybackRate,
}: AudioPlayerBarProps) {
  if (!take) {
    return null;
  }

  const effectiveDuration = duration > 0 ? duration : take.durationSeconds;
  const progress =
    effectiveDuration > 0
      ? Math.min(1, Math.max(0, currentTime / effectiveDuration))
      : 0;

  return (
    <div
      role="region"
      aria-label="Audio playback"
      className="sticky bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-4 px-6 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause audio" : "Play audio"}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-950 text-white hover:bg-zinc-800 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5" aria-hidden="true" />
            )}
          </button>

          <div className="min-w-0 max-w-[200px] hidden sm:block">
            <p className="text-xs font-semibold text-zinc-950 truncate">
              Adam · {take.styleLabel}
            </p>
            <p className="text-xs text-zinc-500 truncate">{take.text}</p>
          </div>
        </div>

        <div className="flex flex-1 items-center gap-3 min-w-[200px]">
          <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0">
            {formatTime(currentTime)}
          </span>

          <div
            role="slider"
            tabIndex={0}
            aria-label="Audio progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(effectiveDuration)}
            aria-valuenow={Math.round(currentTime)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              onSeek(Math.min(1, Math.max(0, ratio)));
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") {
                onSeek(Math.min(1, progress + 0.05));
              } else if (e.key === "ArrowLeft") {
                onSeek(Math.max(0, progress - 0.05));
              }
            }}
            className="flex h-9 flex-1 cursor-pointer items-center gap-[2px] rounded-md px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            {take.waveform.map((amplitude, idx) => {
              const barRatio = (idx + 0.5) / take.waveform.length;
              const isPlayed = barRatio <= progress;
              return (
                <span
                  key={idx}
                  style={{ height: `${Math.round(amplitude * 100)}%` }}
                  className={`flex-1 rounded-xs transition-colors ${
                    isPlayed ? "bg-zinc-950" : "bg-zinc-200 hover:bg-zinc-300"
                  }`}
                />
              );
            })}
          </div>

          <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0">
            {formatTime(effectiveDuration)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => onChangePlaybackRate(rate)}
                className={`rounded-md px-2 py-1 font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  playbackRate === rate
                    ? "bg-white text-zinc-950 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              downloadAudioUrl(take.audioUrl, `adam-${take.styleId}-${take.id}.wav`)
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-900 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download WAV</span>
          </button>

          <Volume2 className="hidden lg:block h-4 w-4 text-zinc-400" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
