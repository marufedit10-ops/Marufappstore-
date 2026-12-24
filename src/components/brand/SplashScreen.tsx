import { useEffect, useState } from 'react';
import { BRAND } from '../../config/brand';
import { useAuth } from '../../contexts/AuthContext';

const SPLASH_SESSION_KEY = 'maruf_splash_shown_v1';
const MIN_VISIBLE_MS = 750;
const MAX_WAIT_MS = 2400;
const FADE_DURATION_MS = 380;

function hasShownThisSession(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return sessionStorage.getItem(SPLASH_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function SplashScreen() {
  const { authReady } = useAuth();
  const [phase, setPhase] = useState<'visible' | 'leaving' | 'done'>(() =>
    hasShownThisSession() ? 'done' : 'visible',
  );
  const [imgSrc, setImgSrc] = useState<string>(BRAND.logoReferenceUrl);
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);

  useEffect(() => {
    if (phase === 'done') return;
    const minTimer = window.setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    const maxTimer = window.setTimeout(() => setMaxElapsed(true), MAX_WAIT_MS);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'visible') return;
    if ((minElapsed && authReady) || maxElapsed) {
      setPhase('leaving');
      try {
        sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }
  }, [authReady, maxElapsed, minElapsed, phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const hideTimer = window.setTimeout(() => setPhase('done'), FADE_DURATION_MS);
    return () => window.clearTimeout(hideTimer);
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading MARUF APP STORE"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 maruf-splash-backdrop transition-opacity duration-300 ${
        phase === 'leaving' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle 3D Liquid Glass Ambient Planes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(244,207,106,0.18)_0%,rgba(255,255,255,0.04)_42%,transparent_72%)] blur-3xl"
      />

      <div className="relative flex flex-col items-center text-center gap-6">
        {/* Official MARUF APP STORE Launcher Icon with 3D glass ring reveal */}
        <div className="maruf-splash-logo relative w-28 h-28 sm:w-32 sm:h-32 rounded-[30px] p-1.5 border border-[#F4CF6A]/45 bg-gradient-to-br from-white/[0.14] via-[#121216]/90 to-[#050507] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.92),0_0_40px_-12px_rgba(244,207,106,0.45)]">
          <img
            src={imgSrc}
            alt="MARUF APP STORE official icon"
            onError={() => {
              if (imgSrc !== BRAND.logoAssetUrl) setImgSrc(BRAND.logoAssetUrl);
            }}
            className="w-full h-full object-cover rounded-[24px]"
          />
        </div>

        <div className="maruf-splash-text space-y-2">
          <div className="leading-none">
            <p className="font-display text-2xl sm:text-3xl font-bold tracking-[0.1em] text-[#F7F7FA]">
              MARUF
            </p>
            <p className="font-display text-xs sm:text-sm font-semibold tracking-[0.26em] text-[#F4CF6A] mt-1">
              APP STORE
            </p>
          </div>
          <p className="text-xs sm:text-sm text-[#A8A8B3] tracking-[0.08em] pt-1">
            Discover. Explore. Experience.
          </p>
        </div>

        {/* Minimal Gold Loading Bar */}
        <div className="w-40 h-[3px] rounded-full bg-white/[0.1] overflow-hidden mt-1" aria-hidden="true">
          <div className="maruf-splash-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#B88318] via-[#F8DF8A] to-[#D9A438]" />
        </div>
      </div>
    </div>
  );
}
