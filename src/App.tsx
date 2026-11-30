import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Eraser,
  Loader2,
  Tags,
  Volume2,
  X,
} from "lucide-react";
import { AdamVoicePanel } from "./components/AdamVoicePanel.tsx";
import { AudioPlayerBar } from "./components/AudioPlayerBar.tsx";
import { OfflineIndicator } from "./components/OfflineIndicator.tsx";
import { PWAInstallButton } from "./components/PWAInstallButton.tsx";
import { StudioHeader } from "./components/StudioHeader.tsx";
import { TakesHistory } from "./components/TakesHistory.tsx";
import {
  ADAM_STYLES,
  EXPRESSIVE_TAGS,
  SAMPLE_SCRIPTS,
} from "./constants/studio.ts";
import type {
  AdamStyleId,
  AutoTagResponse,
  GeneratedTake,
  GenerateTtsResponse,
} from "./types.ts";
import { analyzeAudioBlob, base64ToWavBlob } from "./utils/audio.ts";

const INITIAL_SCRIPT = SAMPLE_SCRIPTS[0].text;

export default function App() {
  const [text, setText] = useState<string>(INITIAL_SCRIPT);
  const [selectedStyle, setSelectedStyle] = useState<AdamStyleId>("narrator");
  const [autoTagOnGenerate, setAutoTagOnGenerate] = useState<boolean>(true);
  const [isTagging, setIsTagging] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastTagSummary, setLastTagSummary] = useState<string | null>(null);

  const [takes, setTakes] = useState<GeneratedTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const createdUrlsRef = useRef<Set<string>>(new Set());

  const activeTake = useMemo(
    () => takes.find((item) => item.id === activeTakeId) ?? null,
    [takes, activeTakeId]
  );

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const tagMatches =
      text.match(
        /(\[(pause|warm|serious|excited|whisper|dramatic|calm)\]|<(breath|laugh|gasp)>)/gi
      ) ?? [];
    return {
      words,
      chars,
      tagCount: tagMatches.length,
    };
  }, [text]);

  useEffect(() => {
    const createdUrls = createdUrlsRef.current;
    return () => {
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
      createdUrls.clear();
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
    };
  }, []);

  const playTakeAudio = useCallback(
    async (take: GeneratedTake) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (activeTakeId === take.id) {
        if (audio.paused) {
          await audio.play().catch(() => undefined);
        } else {
          audio.pause();
        }
        return;
      }

      setActiveTakeId(take.id);
      setCurrentTime(0);
      setDuration(take.durationSeconds);
      audio.src = take.audioUrl;
      audio.playbackRate = playbackRate;
      await audio.play().catch(() => undefined);
    },
    [activeTakeId, playbackRate]
  );

  const handleTogglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !activeTake) return;
    if (audio.paused) {
      await audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
  }, [activeTake]);

  const handleSeek = useCallback(
    (ratio: number) => {
      const audio = audioRef.current;
      if (!audio || !activeTake) return;
      const targetDuration =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : activeTake.durationSeconds;
      if (targetDuration > 0) {
        audio.currentTime = ratio * targetDuration;
        setCurrentTime(audio.currentTime);
      }
    },
    [activeTake]
  );

  const handleInsertTag = useCallback(
    (tag: string) => {
      const el = textareaRef.current;
      if (!el) {
        setText((prev) => (prev ? `${prev} ${tag}` : tag));
        return;
      }

      const start = el.selectionStart ?? text.length;
      const end = el.selectionEnd ?? text.length;
      const before = text.slice(0, start);
      const after = text.slice(end);
      const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
      const needsTrailingSpace = after.length > 0 && !/^\s/.test(after);
      const insertion = `${needsLeadingSpace ? " " : ""}${tag}${
        needsTrailingSpace ? " " : ""
      }`;

      const nextText = `${before}${insertion}${after}`;
      setText(nextText);
      setLastTagSummary(null);

      requestAnimationFrame(() => {
        el.focus();
        const cursor = before.length + insertion.length;
        el.setSelectionRange(cursor, cursor);
      });
    },
    [text]
  );

  const handleStripTags = useCallback(() => {
    const cleaned = text
      .replace(
        /\s*(\[(pause|warm|serious|excited|whisper|dramatic|calm)\]|<(breath|laugh|gasp)>)\s*/gi,
        " "
      )
      .replace(/\s{2,}/g, " ")
      .trim();
    setText(cleaned);
    setLastTagSummary(null);
  }, [text]);

  const handleAutoTag = useCallback(async () => {
    if (!text.trim() || isTagging || isGenerating) return;
    setErrorMessage(null);
    setIsTagging(true);

    try {
      const res = await fetch("/api/auto-tag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.trim(),
          styleId: selectedStyle,
        }),
      });

      const payload = (await res.json()) as AutoTagResponse & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || "Failed to apply Auto Tags.");
      }

      setText(payload.taggedText);
      if (payload.tagsApplied.length > 0) {
        setLastTagSummary(`Applied ${payload.tagsApplied.join(" ")}`);
      } else {
        setLastTagSummary("Script already has balanced pacing tags.");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not apply Auto Tags."
      );
    } finally {
      setIsTagging(false);
    }
  }, [text, selectedStyle, isTagging, isGenerating]);

  const handleGenerateSpeech = useCallback(async () => {
    if (!text.trim() || isGenerating || isTagging) return;
    setErrorMessage(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.trim(),
          styleId: selectedStyle,
          autoTagBeforeGenerate: autoTagOnGenerate,
        }),
      });

      const payload = (await res.json()) as GenerateTtsResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error || "Speech generation failed.");
      }

      if (payload.appliedText && payload.appliedText !== text.trim()) {
        setText(payload.appliedText);
        if (payload.detectedTags.length > 0) {
          setLastTagSummary(
            `Auto-tagged with ${payload.detectedTags.join(" ")}`
          );
        }
      }

      const wavBlob = base64ToWavBlob(payload.audioBase64, payload.mimeType);
      const audioUrl = URL.createObjectURL(wavBlob);
      createdUrlsRef.current.add(audioUrl);

      const { durationSeconds, waveform } = await analyzeAudioBlob(wavBlob);
      const styleMeta =
        ADAM_STYLES.find((s) => s.id === selectedStyle) ?? ADAM_STYLES[0];

      const newTake: GeneratedTake = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        text: payload.appliedText || text.trim(),
        styleId: selectedStyle,
        styleLabel: styleMeta.label,
        tags: payload.detectedTags,
        audioUrl,
        durationSeconds,
        createdAt: Date.now(),
        waveform,
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);
      setCurrentTime(0);
      setDuration(durationSeconds);

      const audio = audioRef.current;
      if (audio) {
        audio.src = audioUrl;
        audio.playbackRate = playbackRate;
        await audio.play().catch(() => undefined);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to generate speech."
      );
    } finally {
      setIsGenerating(false);
    }
  }, [
    text,
    selectedStyle,
    autoTagOnGenerate,
    isGenerating,
    isTagging,
    playbackRate,
  ]);

  const handleDeleteTake = useCallback(
    (id: string) => {
      setTakes((prev) => {
        const target = prev.find((t) => t.id === id);
        if (target) {
          URL.revokeObjectURL(target.audioUrl);
          createdUrlsRef.current.delete(target.audioUrl);
        }
        return prev.filter((t) => t.id !== id);
      });

      if (activeTakeId === id) {
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
        }
        setActiveTakeId(null);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
      }
    },
    [activeTakeId]
  );

  const handleNewScript = useCallback(() => {
    setText("");
    setErrorMessage(null);
    setLastTagSummary(null);
    textareaRef.current?.focus();
  }, []);

  const handleLoadSample = useCallback(
    (sampleIndex = 0) => {
      const sample = SAMPLE_SCRIPTS[sampleIndex] ?? SAMPLE_SCRIPTS[0];
      setText(sample.text);
      setSelectedStyle(sample.styleId);
      setErrorMessage(null);
      setLastTagSummary(null);
      textareaRef.current?.focus();
    },
    []
  );

  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-950">
      <audio ref={audioRef} preload="metadata" />

      <StudioHeader onNewScript={handleNewScript} hasText={text.length > 0} />

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-6 py-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 text-balance">
              Text to Speech with Adam
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Unlimited free speech generation · Automatic expressive tags · Instant WAV export
            </p>
          </div>
          <div className="shrink-0">
            <PWAInstallButton />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-sm text-red-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="rounded-md p-1 text-red-600 hover:bg-red-100 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
          {/* Primary Focal Anchor: Text-to-Speech Editor + Auto Tags */}
          <section
            id="speech-editor"
            aria-label="Text to speech script editor"
            className="rounded-xl border border-zinc-200 bg-white"
          >
            {/* Auto Tags Toolbar */}
            <div
              id="auto-tags"
              className="border-b border-zinc-200 px-5 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoTag}
                    disabled={!text.trim() || isTagging || isGenerating}
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-900 bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
                  >
                    {isTagging ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Tags className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{isTagging ? "Tagging..." : "Auto-Tag Script"}</span>
                  </button>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100/80 transition-colors select-none">
                    <input
                      type="checkbox"
                      checked={autoTagOnGenerate}
                      onChange={(e) => setAutoTagOnGenerate(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-zinc-300 accent-zinc-950"
                    />
                    <span className="whitespace-nowrap">Auto-tag on generate</span>
                  </label>
                </div>

                {stats.tagCount > 0 && (
                  <button
                    type="button"
                    onClick={handleStripTags}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear tags</span>
                  </button>
                )}
              </div>

              {/* Expressive tag insertion bar */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs text-zinc-400 whitespace-nowrap">
                  Insert tag:
                </span>
                {EXPRESSIVE_TAGS.map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    title={item.description}
                    onClick={() => handleInsertTag(item.tag)}
                    className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50 hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-900"
                  >
                    {item.tag}
                  </button>
                ))}
              </div>

              {lastTagSummary && (
                <p className="mt-2.5 text-xs text-zinc-500 font-mono">
                  {lastTagSummary}
                </p>
              )}
            </div>

            {/* Script Textarea */}
            <div className="p-5">
              <label htmlFor="tts-script-input" className="sr-only">
                Speech script
              </label>
              <textarea
                id="tts-script-input"
                ref={textareaRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (lastTagSummary) setLastTagSummary(null);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    void handleGenerateSpeech();
                  }
                }}
                placeholder="Start typing or paste your script here... Click Auto-Tag Script to add natural breaths, pauses, and vocal emotion automatically."
                rows={10}
                className="min-h-[260px] w-full resize-y border-0 bg-transparent text-[15px] leading-relaxed text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
              />

              {/* Sample prompts row */}
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                <span className="text-xs text-zinc-400 whitespace-nowrap">
                  Samples:
                </span>
                {SAMPLE_SCRIPTS.map((sample, index) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(index)}
                    className="text-xs font-medium text-zinc-600 hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                  >
                    {sample.title}
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Footer */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 bg-zinc-50/50 px-5 py-4 rounded-b-xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 font-mono tabular-nums">
                <span>{stats.words} words</span>
                <span aria-hidden="true">·</span>
                <span>{stats.chars} chars</span>
                <span aria-hidden="true">·</span>
                <span>{stats.tagCount} tags</span>
                <span aria-hidden="true">·</span>
                <span className="font-sans text-zinc-600">Unlimited free</span>
              </div>

              <button
                type="button"
                onClick={handleGenerateSpeech}
                disabled={!text.trim() || isGenerating || isTagging}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Generating Adam...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>Generate Speech</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Right Rail: Adam Voice Settings + Unlimited History */}
          <aside className="flex flex-col gap-6">
            <AdamVoicePanel
              selectedStyle={selectedStyle}
              onSelectStyle={setSelectedStyle}
            />

            <TakesHistory
              takes={takes}
              activeTakeId={activeTakeId}
              isPlaying={isPlaying}
              onSelectTake={(take) => void playTakeAudio(take)}
              onLoadScript={(take) => {
                setText(take.text);
                setSelectedStyle(take.styleId);
                textareaRef.current?.focus();
              }}
              onDeleteTake={handleDeleteTake}
              onLoadSample={() => handleLoadSample(0)}
            />
          </aside>
        </div>
      </main>

      <AudioPlayerBar
        take={activeTake}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        playbackRate={playbackRate}
        onTogglePlay={() => void handleTogglePlay()}
        onSeek={handleSeek}
        onChangePlaybackRate={setPlaybackRate}
      />
      <OfflineIndicator />
    </div>
  );
}
