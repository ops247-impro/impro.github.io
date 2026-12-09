import type { PhotoAsset } from '../types/portal';

/**
 * Normalizes Google Photos CDN URLs (lh3.googleusercontent.com) for crisp icon loading.
 */
export function normalizeGooglePhotosUrl(rawUrl: string, size = 256): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return trimmed;

    if (parsed.hostname.endsWith('googleusercontent.com')) {
      // Strip existing size suffix such as =w1200-h800-no or =s0 and apply clean square icon sizing
      const cleanBase = trimmed.replace(/=[a-zA-Z0-9_-]+$/, '');
      return `${cleanBase}=w${size}-h${size}-no`;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

/**
 * Detects whether a URL is a Google Photos share webpage rather than a direct CDN image URL.
 */
export function isGooglePhotosSharePageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim().toLowerCase();
  return (
    trimmed.startsWith('https://photos.app.goo.gl/') ||
    trimmed.startsWith('https://photos.google.com/')
  );
}

/**
 * Extracts unique Google Photos CDN image URLs (lh3.googleusercontent.com) from pasted text,
 * URL lists, or copied Google Photos album HTML source.
 */
export function extractGooglePhotosUrlsFromText(input: string): string[] {
  const matches = input.match(/https:\/\/lh3\.googleusercontent\.com\/[a-zA-Z0-9_\-/=%.~]+/g) ?? [];
  const uniqueMap = new Map<string, string>();

  for (const raw of matches) {
    // Skip tiny UI profile icons (=s32, =s48, =w24, etc.) if present in album HTML
    if (/=(s|w)(16|24|32|36|40|48)\b/.test(raw)) continue;

    const base = raw.replace(/=[a-zA-Z0-9_-]+$/, '');
    if (base.length < 42) continue;

    if (!uniqueMap.has(base)) {
      uniqueMap.set(base, normalizeGooglePhotosUrl(base, 256));
    }
  }

  return Array.from(uniqueMap.values());
}

export function extractDomainHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function getGoogleFaviconUrl(url: string, size = 128): string | null {
  const host = extractDomainHostname(url);
  if (!host) return null;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=${size}`;
}

export interface ResolvedIcon {
  src: string | null;
  fallbackFavicon: string | null;
  source: 'google-photos' | 'auto-matched-photo' | 'favicon' | 'monogram';
}

/**
 * Resolves icon priority for categories and links:
 * 1. Explicit Google Photos / HTTPS iconUrl
 * 2. Automatic keyword/title/domain match from the owner's Google Photos asset index
 * 3. High-res domain favicon
 * 4. Clean monogram fallback
 */
export function resolveEntityIcon(
  entity: {
    iconUrl?: string;
    photoKeyword?: string;
    title?: string;
    name?: string;
    slug?: string;
    url?: string;
  },
  photoAssets: PhotoAsset[]
): ResolvedIcon {
  const explicitUrl = entity.iconUrl?.trim() ?? '';
  const fallbackFavicon = entity.url ? getGoogleFaviconUrl(entity.url) : null;

  if (explicitUrl && explicitUrl.startsWith('https://') && !isGooglePhotosSharePageUrl(explicitUrl)) {
    return {
      src: normalizeGooglePhotosUrl(explicitUrl, 256),
      fallbackFavicon,
      source: 'google-photos',
    };
  }

  const activeAssets = photoAssets.filter((a) => a.isActive);
  if (activeAssets.length > 0) {
    const candidates = [
      entity.photoKeyword ?? '',
      entity.slug ?? '',
      entity.name ?? '',
      entity.title ?? '',
      entity.url ? extractDomainHostname(entity.url) : '',
    ]
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    const matched = activeAssets.find((asset) => {
      const kw = asset.keyword.toLowerCase();
      const label = asset.label.toLowerCase();
      return candidates.some(
        (cand) =>
          cand === kw ||
          cand.includes(kw) ||
          kw.includes(cand) ||
          cand.includes(label)
      );
    });

    if (matched) {
      return {
        src: normalizeGooglePhotosUrl(matched.imageUrl, 256),
        fallbackFavicon,
        source: 'auto-matched-photo',
      };
    }
  }

  if (fallbackFavicon) {
    return {
      src: fallbackFavicon,
      fallbackFavicon: null,
      source: 'favicon',
    };
  }

  return {
    src: null,
    fallbackFavicon: null,
    source: 'monogram',
  };
}
