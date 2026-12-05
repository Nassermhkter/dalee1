import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveApiUrl } from '../../lib/http.ts';

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50/70 text-slate-400 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-7 h-7 mb-1.5 opacity-60" />
        {fallbackLabel && (
          <span className="text-xs font-medium text-slate-500 px-3 text-center line-clamp-1">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  const resolvedSrc = src.startsWith('/api/') ? resolveApiUrl(src) : src;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
