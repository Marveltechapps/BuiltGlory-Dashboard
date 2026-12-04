import { useState, type ImgHTMLAttributes, type ReactNode } from 'react';

/**
 * An <img> that swaps to the design's placeholder when the URL fails to load,
 * so a dead photo link shows the building tile instead of the browser's broken-image icon.
 */
export function SafeImg({ fallback, src, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { fallback: ReactNode }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return <>{fallback}</>;
  return <img {...rest} src={src} onError={() => setFailed(src)} />;
}
