import { RotateCcw } from "lucide-react";

interface StudioHeaderProps {
  onNewScript: () => void;
  hasText: boolean;
}

export function StudioHeader({ onNewScript, hasText }: StudioHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-8 px-6 py-4">
        <a
          href="#speech-editor"
          className="text-lg font-semibold tracking-tight text-zinc-950 whitespace-nowrap shrink-0"
        >
          AdamVoice
        </a>

        <nav
          aria-label="Studio sections"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600"
        >
          <a
            href="#speech-editor"
            className="hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Text to Speech
          </a>
          <a
            href="#auto-tags"
            className="hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Auto Tags
          </a>
          <a
            href="#adam-voice"
            className="hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Adam Voice
          </a>
          <a
            href="#history"
            className="hover:text-zinc-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            History
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewScript}
            disabled={!hasText}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Script</span>
          </button>
        </div>
      </div>
    </header>
  );
}
