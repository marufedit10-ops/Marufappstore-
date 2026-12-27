import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';

export type DetectedOrientation = 'portrait' | 'landscape' | 'square';

interface SmartMediaImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackSubLabel?: string;
  onAspectDetected?: (orientation: DetectedOrientation, ratio: number) => void;
  loading?: 'lazy' | 'eager';
}

/**
 * Resilient media image component with:
 * - immediate cached-image handling (checks img.complete so already-cached URLs never stick at opacity-0)
 * - automatic reset when `src` actually changes (ideal for live developer previews)
 * - referrerPolicy="no-referrer" and natural aspect ratio detection
 * - refined liquid-glass fallback when an external image URL fails to load
 */
export function SmartMediaImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  fallbackSubLabel,
  onAspectDetected,
  loading = 'lazy',
}: SmartMediaImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(src ? 'loading' : 'error');

  const reportAspect = (img: HTMLImageElement) => {
    if (!onAspectDetected) return;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      const ratio = img.naturalWidth / img.naturalHeight;
      const orientation: DetectedOrientation =
        ratio < 0.85 ? 'portrait' : ratio > 1.15 ? 'landscape' : 'square';
      onAspectDetected(orientation, ratio);
    }
  };

  useEffect(() => {
    if (!src) {
      setStatus('error');
      return;
    }
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        setStatus('loaded');
        reportAspect(el);
      } else {
        setStatus('error');
      }
      return;
    }
    setStatus('loading');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  if (!src || status === 'error') {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center bg-gradient-to-br from-[#1C1C22] via-[#131317] to-[#0B0B0E] media-fallback-surface"
        role="img"
        aria-label={alt}
      >
        <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#C9A962]">
          <ImageOff className="w-4.5 h-4.5" aria-hidden="true" />
        </div>
        {fallbackLabel && (
          <p className="text-xs font-medium text-[#F5F5F7]/85 line-clamp-1 max-w-[85%]">
            {fallbackLabel}
          </p>
        )}
        {fallbackSubLabel && (
          <p className="text-[11px] text-[#71717A] line-clamp-1 max-w-[85%]">
            {fallbackSubLabel}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      {status === 'loading' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-transparent animate-pulse"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={loading}
        decoding="async"
        onLoad={(e) => {
          setStatus('loaded');
          reportAspect(e.currentTarget);
        }}
        onError={() => setStatus('error')}
        className={`${className} transition-opacity duration-200 ${
          status === 'loaded' ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </>
  );
}
