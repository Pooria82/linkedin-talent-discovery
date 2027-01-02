import { cn } from '../../lib/helpers/cn';
import { FlutedGlassCanvas } from './FlutedGlassCanvas';

interface FlutedPrismArtProps {
  variant?: 'banner' | 'studio' | 'lost';
  className?: string;
}

/**
 * Optical artwork wrapper combining the devicePixelRatio-aware Canvas 2D fluted
 * reeded-glass renderer with a subtle CSS caustic drift layer (automatically
 * disabled under prefers-reduced-motion: reduce).
 */
export function FlutedPrismArt({ variant = 'banner', className }: FlutedPrismArtProps) {
  const canvasVariant = variant === 'studio' ? 'studio-banner' : 'prism-sculpture';
  return (
    <div className={cn('prism-art', `prism-art--${variant}`, className)} aria-hidden="true">
      <FlutedGlassCanvas variant={canvasVariant} />
      <div className="prism-art__caustic" />
    </div>
  );
}
