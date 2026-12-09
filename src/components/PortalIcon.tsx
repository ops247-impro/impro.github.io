import { useState } from 'react';
import {
  Cpu,
  HardDrive,
  Headphones,
  Mail,
  Network,
  Server,
  Shield,
  Globe,
} from 'lucide-react';
import type { PhotoAsset } from '../types/portal';
import { resolveEntityIcon } from '../lib/googlePhotos';

interface PortalIconProps {
  iconUrl?: string;
  photoKeyword?: string;
  title?: string;
  name?: string;
  slug?: string;
  url?: string;
  photoAssets: PhotoAsset[];
  sizeClass?: string;
  roundedClass?: string;
}

function getCategoryGlyph(key: string) {
  const k = key.toLowerCase();
  if (k.includes('asus')) return Cpu;
  if (k.includes('dell')) return Server;
  if (k.includes('ibm')) return Shield;
  if (k.includes('network')) return Network;
  if (k.includes('storage')) return HardDrive;
  if (k.includes('support')) return Headphones;
  if (k.includes('contact')) return Mail;
  return Globe;
}

export function PortalIcon({
  iconUrl,
  photoKeyword,
  title,
  name,
  slug,
  url,
  photoAssets,
  sizeClass = 'w-10 h-10',
  roundedClass = 'rounded-lg',
}: PortalIconProps) {
  const resolved = resolveEntityIcon(
    { iconUrl, photoKeyword, title, name, slug, url },
    photoAssets
  );

  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  const activeSrc = !primaryFailed
    ? resolved.src
    : !fallbackFailed
      ? resolved.fallbackFavicon
      : null;

  const label = name || title || slug || 'Site';
  const Glyph = getCategoryGlyph(`${slug ?? ''} ${name ?? ''} ${title ?? ''} ${photoKeyword ?? ''}`);

  if (activeSrc) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center`}
      >
        <img
          src={activeSrc}
          alt={label}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => {
            if (!primaryFailed) {
              setPrimaryFailed(true);
            } else {
              setFallbackFailed(true);
            }
          }}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} ${roundedClass} shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200`}
      aria-hidden="true"
    >
      <Glyph className="w-5 h-5 stroke-[1.75]" />
    </div>
  );
}
