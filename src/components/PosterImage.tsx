import React, { useState } from 'react';
import { Film } from 'lucide-react';
import { isSafeHttpUrl } from '../utils/vodParser';

interface PosterImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
  priority?: boolean;
}

export const PosterImage: React.FC<PosterImageProps> = ({
  src,
  alt,
  title,
  className = '',
  priority = false,
}) => {
  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const validUrl = isSafeHttpUrl(src) && !hasError;

  if (!validUrl) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#191D28] via-[#11131B] to-[#0B0C11] p-4 text-center ${className}`}
      >
        <Film className="mb-2 h-8 w-8 text-slate-500" aria-hidden="true" />
        <span className="line-clamp-3 text-xs font-medium text-slate-300">
          {title || alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#12141C] ${className}`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-[#181B26]"
        />
      )}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onLoad={() => setLoaded(true)}
        onError={() => setHasError(true)}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
