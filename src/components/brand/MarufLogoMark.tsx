import { BRAND } from '../../config/brand';

interface MarufLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Renders the official MARUF APP STORE emblem converted from the canonical brand source,
 * preserving its exact original appearance, gold framing, and 1:1 proportions.
 */
export function MarufLogoMark({ size = 36, className = '' }: MarufLogoMarkProps) {
  return (
    <img
      src={BRAND.logoAssetUrl}
      width={size}
      height={size}
      alt="MARUF APP STORE official emblem"
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 rounded-[22%] object-contain select-none ${className}`}
      decoding="async"
    />
  );
}
