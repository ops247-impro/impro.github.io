import type { Timestamp } from 'firebase/firestore';

export const BLUEPRINT_LIMITS = {
  CATEGORY_ID_MAX: 64,
  LINK_ID_MAX: 128,
  NAME_MAX: 60,
  SLUG_MAX: 60,
  CATEGORY_DESC_MAX: 200,
  TITLE_MAX: 80,
  URL_MAX: 1024,
  LINK_DESC_MAX: 240,
  KEYWORD_MAX: 80,
  ASSET_KEYWORD_MAX: 60,
  SITE_TITLE_MAX: 80,
  SITE_SUBTITLE_MAX: 160,
  SORT_MIN: 0,
  SORT_MAX: 9999,
} as const;

export const BLUEPRINT_PATTERNS = {
  ID: /^[a-zA-Z0-9_-]+$/,
  SLUG: /^[a-z0-9-]+$/,
  HTTP_URL: /^https?:\/\/.+/,
  HTTPS_OPTIONAL_URL: /^(https:\/\/.*)?$/,
  HTTPS_REQUIRED_URL: /^https:\/\/.+/,
  ASSET_KEYWORD: /^[a-z0-9_-]+$/,
} as const;

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconUrl: string;
  sortOrder: number;
  isVisible: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export interface LinkItem {
  id: string;
  categoryId: string;
  title: string;
  url: string;
  description: string;
  iconUrl: string;
  photoKeyword: string;
  sortOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export interface PhotoAsset {
  id: string;
  label: string;
  keyword: string;
  imageUrl: string;
  sourceAlbumUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export interface SiteConfig {
  siteTitle: string;
  siteSubtitle: string;
  logoUrl: string;
  googlePhotosAlbumUrl: string;
  seeded: boolean;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export interface CategoryInput {
  id?: string;
  name: string;
  slug: string;
  description: string;
  iconUrl: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface LinkItemInput {
  id?: string;
  categoryId: string;
  title: string;
  url: string;
  description: string;
  iconUrl: string;
  photoKeyword: string;
  sortOrder: number;
  isFeatured: boolean;
  isActive: boolean;
}

export interface PhotoAssetInput {
  id?: string;
  label: string;
  keyword: string;
  imageUrl: string;
  sourceAlbumUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SiteConfigInput {
  siteTitle: string;
  siteSubtitle: string;
  logoUrl: string;
  googlePhotosAlbumUrl: string;
  seeded: boolean;
}
