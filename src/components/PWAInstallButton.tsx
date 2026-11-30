import { useState } from "react";
import { Download, MonitorSmartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall.ts";

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } =
    usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-900 hover:border-zinc-300 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
      >
        <Download className="h-3.5 w-3.5 text-zinc-700" aria-hidden="true" />
        <span>Install App</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-900">
                  <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3
                  id="pwa-install-title"
                  className="text-base font-semibold text-zinc-950"
                >
                  Install AdamVoice
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install instructions"
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-zinc-600 leading-relaxed">
                <li>
                  1. Tap the <strong className="text-zinc-950">Share</strong>{" "}
                  button in Safari&apos;s toolbar.
                </li>
                <li>
                  2. Scroll down and tap{" "}
                  <strong className="text-zinc-950">Add to Home Screen</strong>.
                </li>
                <li>
                  3. Tap <strong className="text-zinc-950">Add</strong> to launch
                  AdamVoice as a standalone app.
                </li>
              </ol>
            ) : isInIframe ? (
              <ol className="mt-4 space-y-2 text-sm text-zinc-600 leading-relaxed">
                <li>
                  1. Browsers block app installation inside an embedded preview.
                  Click <strong className="text-zinc-950">Publish</strong> in
                  the top-right bar of AI Studio and open the published app link
                  in a new tab.
                </li>
                <li>
                  2. On that standalone tab, click{" "}
                  <strong className="text-zinc-950">Install App</strong> or use
                  Chrome&apos;s{" "}
                  <strong className="text-zinc-950">
                    ⋮ menu → Cast, save, and share → Install page as app
                  </strong>
                  .
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-sm text-zinc-600 leading-relaxed">
                <li>
                  1. Click the{" "}
                  <strong className="text-zinc-950">Install icon</strong> in the
                  right side of your browser&apos;s address bar.
                </li>
                <li>
                  2. Or open Chrome&apos;s{" "}
                  <strong className="text-zinc-950">
                    ⋮ menu → Cast, save, and share → Install page as app
                  </strong>
                  .
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-5 w-full rounded-lg bg-zinc-950 py-2.5 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
