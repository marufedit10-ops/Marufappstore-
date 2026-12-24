import { Crown, Gamepad2 } from 'lucide-react';

/**
 * Pure CSS + SVG 3D Liquid Glass centerpiece inspired by the MARUF APP STORE visual identity.
 * Splits the golden orbit ring into back and front SVG arcs so it wraps convincingly around the 3D cube.
 */
export function MarufCubeSculpture({ compact = false }: { compact?: boolean }) {
  const scaleClass = compact ? 'scale-90 sm:scale-100' : 'scale-100 sm:scale-105 lg:scale-110';
  return (
    <div
      aria-hidden="true"
      className={`relative flex items-center justify-center select-none pointer-events-none ${
        compact ? 'w-28 h-28 sm:w-52 sm:h-52' : 'w-[104px] h-[96px] sm:w-68 sm:h-60'
      } ${scaleClass}`}
    >
      {/* Ambient gold radial bloom */}
      <div
        className="absolute inset-1 sm:inset-4 rounded-full blur-2xl sm:blur-3xl opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(242,199,94,0.46) 0%, rgba(201,152,46,0.18) 48%, transparent 72%)',
        }}
      />

      {/* BACK arc of the tilted golden orbit ring (behind the cube) */}
      <svg
        viewBox="0 0 280 180"
        className="absolute inset-0 w-full h-full z-0 maruf-orbit"
        fill="none"
      >
        <defs>
          <linearGradient id="orbit-back" x1="20" y1="90" x2="260" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E6B23D" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#FFF0B0" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#B88214" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        <g transform="rotate(-18 140 90)">
          <path
            d="M 22 90 A 118 38 0 0 1 258 90"
            stroke="url(#orbit-back)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      </svg>

      {/* Floating glass app orb top-left */}
      <div
        className="absolute -left-1 top-1 sm:left-0 sm:top-6 z-10 w-6 h-6 sm:w-12 sm:h-12 rounded-lg sm:rounded-2xl flex items-center justify-center border border-white/25 bg-gradient-to-br from-[#2B2B38]/90 to-[#0C0C12]/90 shadow-[0_12px_26px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.32)] maruf-float-slow"
        style={{ transform: 'rotate(-14deg)' }}
      >
        <Gamepad2 className="w-3 h-3 sm:w-6 sm:h-6 text-[#E2E8FF]" strokeWidth={1.8} />
      </div>

      {/* Floating glass crown orb bottom-right */}
      <div
        className="absolute -right-0.5 bottom-0.5 sm:right-1 sm:bottom-4 z-30 w-6 h-6 sm:w-11 sm:h-11 rounded-lg sm:rounded-2xl flex items-center justify-center border border-[#F4CF6A]/45 bg-gradient-to-br from-[#2E2614]/92 to-[#0D0A06]/95 shadow-[0_12px_26px_rgba(0,0,0,0.7),0_0_18px_rgba(242,199,94,0.28),inset_0_1px_0_rgba(255,235,170,0.4)] maruf-float-alt"
        style={{ transform: 'rotate(12deg)' }}
      >
        <Crown className="w-3 h-3 sm:w-5 sm:h-5 text-[#F5D373]" strokeWidth={1.8} />
      </div>

      {/* Central sculpted 3D liquid-glass cube with golden M */}
      <div
        className="relative z-10 w-14 h-14 sm:w-36 sm:h-36 rounded-[16px] sm:rounded-[30px] flex items-center justify-center border border-[#F4CF6A]/65 maruf-float"
        style={{
          background:
            'linear-gradient(145deg, rgba(64,56,40,0.92) 0%, rgba(16,15,18,0.97) 52%, rgba(8,8,10,0.99) 100%)',
          boxShadow:
            'inset 0 2px 1px rgba(255,244,204,0.48), inset 0 -10px 24px rgba(0,0,0,0.85), 0 24px 50px -12px rgba(0,0,0,0.92), 0 0 40px -8px rgba(235,186,70,0.48)',
          transform: 'rotate(-8deg)',
        }}
      >
        <div
          className="absolute inset-0 rounded-[15px] sm:rounded-[29px] overflow-hidden pointer-events-none"
          style={{
            background:
              'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 34%, transparent 56%)',
          }}
        />
        <svg
          viewBox="0 0 64 64"
          className="relative z-10 w-8 h-8 sm:w-20 sm:h-20 drop-shadow-[0_4px_14px_rgba(242,199,94,0.65)]"
          fill="none"
        >
          <defs>
            <linearGradient id="cube-gold-m" x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF4C6" />
              <stop offset="45%" stopColor="#F0BC4D" />
              <stop offset="100%" stopColor="#9C6B0E" />
            </linearGradient>
          </defs>
          <path
            d="M15 47V17L32 35L49 17V47"
            stroke="url(#cube-gold-m)"
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* FRONT arc of the tilted golden orbit ring (curves in front of the cube!) */}
      <svg
        viewBox="0 0 280 180"
        className="absolute inset-0 w-full h-full z-20 maruf-orbit"
        fill="none"
      >
        <defs>
          <linearGradient id="orbit-front" x1="20" y1="90" x2="260" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D89E28" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#FFF6CE" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#D89E28" stopOpacity="0.65" />
          </linearGradient>
          <filter id="gold-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g transform="rotate(-18 140 90)">
          <path
            d="M 22 90 A 118 38 0 0 0 258 90"
            stroke="url(#orbit-front)"
            strokeWidth="3.8"
            strokeLinecap="round"
            filter="url(#gold-glow)"
          />
        </g>
      </svg>
    </div>
  );
}

/**
 * Pure CSS + SVG 3D glowing gold folder sculpture with split front/back orbit ring.
 */
export function MarufFolderSculpture() {
  return (
    <div
      aria-hidden="true"
      className="relative w-24 h-20 sm:w-52 sm:h-40 flex items-center justify-center select-none pointer-events-none shrink-0"
    >
      <div
        className="absolute inset-1 sm:inset-2 rounded-full blur-xl sm:blur-2xl opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(242,199,94,0.42) 0%, rgba(201,152,46,0.14) 55%, transparent 75%)',
        }}
      />

      {/* BACK arc */}
      <svg viewBox="0 0 220 150" className="absolute inset-0 w-full h-full z-0" fill="none">
        <g transform="rotate(-16 110 75)">
          <path
            d="M 16 75 A 94 30 0 0 1 204 75"
            stroke="#F4CF6A"
            strokeOpacity="0.55"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      </svg>

      {/* Folder stack */}
      <div className="relative z-10 w-16 h-[52px] sm:w-32 sm:h-24 maruf-float-slow">
        <div
          className="absolute top-0 left-0 w-8 sm:w-16 h-4 sm:h-6 rounded-t-lg sm:rounded-t-xl border border-[#FFE59A]/45"
          style={{ background: 'linear-gradient(180deg, #E8B84E 0%, #9E6E12 100%)' }}
        />
        <div
          className="absolute top-2 sm:top-3 left-0 right-0 bottom-0 rounded-xl sm:rounded-2xl border border-white/30"
          style={{
            background: 'linear-gradient(145deg, rgba(255,244,210,0.5) 0%, rgba(201,152,46,0.28) 100%)',
          }}
        />
        <div
          className="absolute top-3.5 sm:top-6 left-0 right-0 bottom-0 rounded-xl sm:rounded-2xl border border-[#FFF0B8]/60 shadow-[0_18px_36px_-10px_rgba(0,0,0,0.85),inset_0_2px_1px_rgba(255,250,230,0.58)]"
          style={{
            background: 'linear-gradient(155deg, #F6D574 0%, #D9A02E 52%, #8F600B 100%)',
          }}
        />
      </div>

      {/* FRONT arc wrapping across front of folder */}
      <svg viewBox="0 0 220 150" className="absolute inset-0 w-full h-full z-20" fill="none">
        <g transform="rotate(-16 110 75)">
          <path
            d="M 16 75 A 94 30 0 0 0 204 75"
            stroke="#FFF3C4"
            strokeOpacity="0.92"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}
