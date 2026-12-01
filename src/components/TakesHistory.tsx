import { Download, FileAudio, Pause, Play, RotateCw, Trash2 } from "lucide-react";
import type { GeneratedTake } from "../types.ts";
import { downloadAudioUrl, formatTime } from "../utils/audio.ts";

interface TakesHistoryProps {
  takes: GeneratedTake[];
  activeTakeId: string | null;
  isPlaying: boolean;
  onSelectTake: (take: GeneratedTake) => void;
  onLoadScript: (take: GeneratedTake) => void;
  onDeleteTake: (id: string) => void;
  onLoadSample: () => void;
}

export function TakesHistory({
  takes,
  activeTakeId,
  isPlaying,
  onSelectTake,
  onLoadScript,
  onDeleteTake,
  onLoadSample,
}: TakesHistoryProps) {
  return (
    <section
      id="history"
      aria-labelledby="history-heading"
      className="rounded-xl border border-zinc-200 bg-white p-5"
    >
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-zinc-100">
        <h2 id="history-heading" className="text-sm font-semibold text-zinc-950">
          Generated takes
        </h2>
        <span className="font-mono text-xs text-zinc-500 tabular-nums">
          {takes.length} {takes.length === 1 ? "take" : "takes"}
        </span>
      </div>

      {takes.length === 0 ? (
        <div className="py-7 text-center">
          <FileAudio
            className="mx-auto h-6 w-6 text-zinc-300"
            aria-hidden="true"
          />
          <p className="mt-2.5 text-sm font-medium text-zinc-800">
            No audio generated yet
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Type any script and click Generate Speech for unlimited WAV takes.
          </p>
          <button
            type="button"
            onClick={onLoadSample}
            className="mt-3.5 inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 transition-colors"
          >
            Load sample script
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {takes.map((take) => {
            const isCurrent = take.id === activeTakeId;
            const isCurrentPlaying = isCurrent && isPlaying;
            return (
              <li
                key={take.id}
                className={`py-3 first:pt-3 last:pb-1 transition-colors ${
                  isCurrent ? "bg-zinc-50/70 -mx-2 px-2 rounded-lg" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectTake(take)}
                    aria-label={isCurrentPlaying ? "Pause take" : "Play take"}
                    className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-full border transition-colors shrink-0 ${
                      isCurrent
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50"
                    }`}
                  >
                    {isCurrentPlaying ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5 translate-x-0.5" aria-hidden="true" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-zinc-800 line-clamp-2 leading-relaxed">
                      {take.text}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 font-mono tabular-nums">
                      <span>{take.styleLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{take.wordCount.toLocaleString()} words</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTime(take.durationSeconds)}</span>
                      {take.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{take.tags.length} tags</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => onLoadScript(take)}
                    title="Reuse script in editor"
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 transition-colors"
                  >
                    <RotateCw className="h-3 w-3" aria-hidden="true" />
                    <span>Reuse</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadAudioUrl(
                        take.audioUrl,
                        `adam-${take.styleId}-${take.id}.wav`
                      )
                    }
                    title="Download WAV"
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 transition-colors"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>WAV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTake(take.id)}
                    aria-label="Delete take"
                    title="Delete take"
                    className="inline-flex items-center rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
