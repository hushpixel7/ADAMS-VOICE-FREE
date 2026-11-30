import { useState } from "react";
import { Check, Mic } from "lucide-react";
import { ADAM_AVATAR_PATH, ADAM_STYLES } from "../constants/studio.ts";
import type { AdamStyleId } from "../types.ts";

interface AdamVoicePanelProps {
  selectedStyle: AdamStyleId;
  onSelectStyle: (style: AdamStyleId) => void;
}

export function AdamVoicePanel({
  selectedStyle,
  onSelectStyle,
}: AdamVoicePanelProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <section
      id="adam-voice"
      aria-labelledby="adam-voice-heading"
      className="rounded-xl border border-zinc-200 bg-white p-5"
    >
      <div className="flex items-center gap-3.5 pb-4 border-b border-zinc-100">
        {!imageError ? (
          <img
            src={ADAM_AVATAR_PATH}
            alt="Adam voice actor studio portrait"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="h-12 w-12 rounded-lg object-cover border border-zinc-200 shrink-0"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 shrink-0"
          >
            <Mic className="h-5 w-5" />
          </div>
        )}

        <div className="min-w-0">
          <h2
            id="adam-voice-heading"
            className="text-base font-semibold text-zinc-950 truncate"
          >
            Adam
          </h2>
          <p className="text-xs text-zinc-500">
            Deep baritone · Narrative · Unlimited free
          </p>
        </div>
      </div>

      <div className="pt-4">
        <p className="mb-2.5 text-xs font-medium text-zinc-700">
          Delivery style
        </p>
        <div className="grid grid-cols-1 gap-2">
          {ADAM_STYLES.map((style) => {
            const isSelected = selectedStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => onSelectStyle(style.id)}
                className={`flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                  isSelected
                    ? "border-zinc-900 bg-zinc-50 text-zinc-950"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50/60"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-zinc-950 whitespace-nowrap">
                    {style.label}
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500 leading-snug">
                    {style.summary}
                  </div>
                </div>
                {isSelected && (
                  <Check
                    className="mt-0.5 h-4 w-4 text-zinc-950 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
