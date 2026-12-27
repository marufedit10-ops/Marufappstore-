import { useEffect, useRef, useState } from 'react';
import {
  Aperture,
  Waves,
  Shield,
  Feather,
  Compass,
  Grid2x2,
  BookOpen,
  Layers,
  Terminal,
  Cpu,
  Gamepad2,
  Music,
  Camera,
  Wrench,
  Sparkles,
} from 'lucide-react';

const GLYPH_MAP = {
  aperture: Aperture,
  waves: Waves,
  shield: Shield,
  feather: Feather,
  compass: Compass,
  grid: Grid2x2,
  book: BookOpen,
  layers: Layers,
  terminal: Terminal,
  cpu: Cpu,
  gamepad: Gamepad2,
  music: Music,
  camera: Camera,
  wrench: Wrench,
  sparkles: Sparkles,
} as const;

export const ICON_GLYPH_OPTIONS = Object.keys(GLYPH_MAP) as Array<keyof typeof GLYPH_MAP>;

interface AppIconTileProps {
  glyph: string;
  iconUrl?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  goldAccent?: boolean;
}

export function AppIconTile({
  glyph,
  iconUrl,
  name,
  size = 'md',
  goldAccent = false,
}: AppIconTileProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgState, setImgState] = useState<'loading' | 'loaded' | 'error'>(
    iconUrl ? 'loading' : 'error',
  );

  useEffect(() => {
    if (!iconUrl) {
      setImgState('error');
      return;
    }
    const el = imgRef.current;
    if (el && el.complete) {
      setImgState(el.naturalWidth > 0 ? 'loaded' : 'error');
      return;
    }
    setImgState('loading');
  }, [iconUrl]);

  const Icon = GLYPH_MAP[glyph as keyof typeof GLYPH_MAP] || Layers;
  const dims =
    size === 'sm'
      ? 'w-9 h-9 sm:w-11 sm:h-11 rounded-[10px] sm:rounded-[12px]'
      : size === 'lg'
        ? 'w-12 h-12 sm:w-16 sm:h-16 rounded-[14px] sm:rounded-[18px]'
        : size === 'xl'
          ? 'w-16 h-16 sm:w-[88px] sm:h-[88px] rounded-[16px] sm:rounded-[22px]'
          : 'w-11 h-11 sm:w-[54px] sm:h-[54px] rounded-[12px] sm:rounded-[15px]';
  const iconDims =
    size === 'sm'
      ? 'w-4 h-4 sm:w-5 sm:h-5'
      : size === 'lg'
        ? 'w-5.5 h-5.5 sm:w-7 sm:h-7'
        : size === 'xl'
          ? 'w-7 h-7 sm:w-9 sm:h-9'
          : 'w-5 h-5 sm:w-6 sm:h-6';

  const frameBorder = goldAccent
    ? 'border-[#C9A962]/35 shadow-[0_8px_24px_-12px_rgba(201,169,98,0.45),inset_0_1px_0_rgba(255,255,255,0.26)]'
    : 'border-white/14 shadow-[0_8px_20px_-14px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.22)]';

  if (iconUrl && imgState !== 'error') {
    return (
      <div className={`${dims} relative shrink-0 overflow-hidden border bg-[#141418] ${frameBorder}`}>
        {imgState === 'loading' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-white/[0.08] via-white/[0.02] to-transparent animate-pulse"
          />
        )}
        <img
          ref={imgRef}
          src={iconUrl}
          alt={name ? `${name} icon` : 'App icon'}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onLoad={() => setImgState('loaded')}
          onError={() => setImgState('error')}
          className={`w-full h-full object-cover transition-opacity duration-200 ${
            imgState === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/12"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 flex items-center justify-center border ${frameBorder} bg-gradient-to-br from-white/[0.11] via-white/[0.035] to-black/75`}
      aria-hidden="true"
    >
      <Icon
        className={`${iconDims} ${goldAccent ? 'text-[#DFC27D]' : 'text-[#F5F5F7]'}`}
        strokeWidth={1.6}
      />
    </div>
  );
}
