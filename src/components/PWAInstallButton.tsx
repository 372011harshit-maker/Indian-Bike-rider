import React, { useState } from 'react';
import { Download, Smartphone, Wifi, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install Android App"
        className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap shrink-0 sm:min-h-[42px] sm:px-3 ${
          isInstallable
            ? 'bg-orange-600 text-white hover:bg-orange-500 shadow-lg shadow-orange-950/40'
            : 'border border-emerald-500/50 bg-emerald-950/40 text-emerald-300 hover:border-emerald-400 hover:bg-emerald-900/50'
        }`}
      >
        {isInstallable ? (
          <Download className="h-4 w-4 shrink-0" />
        ) : (
          <Smartphone className="h-4 w-4 shrink-0 text-emerald-400" />
        )}
        <span className="hidden sm:inline">{isInstallable ? 'Install App' : 'Android App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-emerald-400" />
                <h3 className="font-display text-base font-bold text-white">
                  {isIOS ? 'Install on iPhone / iPad' : 'Install as Android App'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                1. Open this app in <strong className="text-white">Safari</strong>.<br />
                2. Tap <strong className="text-white">Share</strong> and choose{' '}
                <strong className="text-white">Add to Home Screen</strong> for full-screen gameplay.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-zinc-300">
                <p>
                  1. Open this link directly in <strong className="text-white">Google Chrome</strong> on Android.
                </p>
                <p>
                  2. Tap the <strong className="text-white">⋮ Menu</strong> at the top-right and select{' '}
                  <strong className="text-emerald-300">Install app</strong> or{' '}
                  <strong className="text-emerald-300">Add to Home screen</strong>.
                </p>
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
                  <Wifi className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Full-screen landscape app with offline play & saved progress.</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 min-h-[44px] w-full rounded-xl bg-orange-600 py-2.5 text-sm font-semibold text-white hover:bg-orange-500"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
