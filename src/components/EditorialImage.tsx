import { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface EditorialImageProps {
  src?: string;
  alt: string;
  category: string;
  title: string;
  className?: string;
}

export function EditorialImage({ src, alt, category, title, className = '' }: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col justify-between bg-gradient-to-br from-[#E9EEF5] via-[#DFE6F0] to-[#D2DCE9] p-5 text-[#1E293B] ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
          <span>{category}</span>
          <Newspaper className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
        </div>
        <p className="font-editorial line-clamp-2 text-lg font-semibold leading-snug text-[#0F172A]">
          {title}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
