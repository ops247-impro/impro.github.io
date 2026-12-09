import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  db,
  handleFirestoreError,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
} from './firebase';
import {
  BLUEPRINT_LIMITS,
  BLUEPRINT_PATTERNS,
  type Category,
  type CategoryInput,
  type LinkItem,
  type LinkItemInput,
  type PhotoAsset,
  type PhotoAssetInput,
  type SiteConfig,
  type SiteConfigInput,
} from '../types/portal';
import { normalizeGooglePhotosUrl, resolveEntityIcon } from './googlePhotos';

function clampInt(val: number, min: number, max: number): number {
  const num = Math.round(Number(val));
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function sanitizeId(raw: string, fallbackPrefix: string, maxLen: number): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
  if (cleaned && BLUEPRINT_PATTERNS.ID.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}_${Date.now()}`.slice(0, maxLen);
}

function sanitizeSlug(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.SLUG_MAX);
  if (cleaned && BLUEPRINT_PATTERNS.SLUG.test(cleaned)) {
    return cleaned;
  }
  return fallback;
}

function sanitizeOptionalHttpsUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, BLUEPRINT_LIMITS.URL_MAX);
  if (!trimmed) return '';
  if (!BLUEPRINT_PATTERNS.HTTPS_REQUIRED_URL.test(trimmed)) {
    throw new Error('圖片網址必須使用 https:// 開頭');
  }
  return normalizeGooglePhotosUrl(trimmed, 256);
}

export async function verifyAdminAccess(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    // Permission denied means user is not an admin
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return false;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribePublicPortal(callbacks: {
  onCategories: (items: Category[]) => void;
  onLinks: (items: LinkItem[]) => void;
  onPhotoAssets: (items: PhotoAsset[]) => void;
  onSiteConfig: (config: SiteConfig | null) => void;
  onError?: (err: Error) => void;
}): () => void {
  const unsubscribers: Unsubscribe[] = [];

  const categoriesQuery = query(
    collection(db, 'categories'),
    where('isVisible', '==', true),
    limit(50)
  );
  unsubscribers.push(
    onSnapshot(
      categoriesQuery,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
        callbacks.onCategories(list);
      },
      (error) => {
        callbacks.onError?.(error);
        handleFirestoreError(error, OperationType.LIST, 'categories');
      }
    )
  );

  const linksQuery = query(
    collection(db, 'links'),
    where('isActive', '==', true),
    limit(200)
  );
  unsubscribers.push(
    onSnapshot(
      linksQuery,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LinkItem, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
        callbacks.onLinks(list);
      },
      (error) => {
        callbacks.onError?.(error);
        handleFirestoreError(error, OperationType.LIST, 'links');
      }
    )
  );

  const assetsQuery = query(
    collection(db, 'photoAssets'),
    where('isActive', '==', true),
    limit(200)
  );
  unsubscribers.push(
    onSnapshot(
      assetsQuery,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PhotoAsset, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
        callbacks.onPhotoAssets(list);
      },
      (error) => {
        callbacks.onError?.(error);
        handleFirestoreError(error, OperationType.LIST, 'photoAssets');
      }
    )
  );

  unsubscribers.push(
    onSnapshot(
      doc(db, 'siteConfig', 'main'),
      (snapshot) => {
        callbacks.onSiteConfig(snapshot.exists() ? (snapshot.data() as SiteConfig) : null);
      },
      (error) => {
        callbacks.onError?.(error);
        handleFirestoreError(error, OperationType.GET, 'siteConfig/main');
      }
    )
  );

  return () => {
    unsubscribers.forEach((unsub) => unsub());
  };
}

export function subscribeAdminPortal(callbacks: {
  onCategories: (items: Category[]) => void;
  onLinks: (items: LinkItem[]) => void;
  onPhotoAssets: (items: PhotoAsset[]) => void;
  onSiteConfig: (config: SiteConfig | null) => void;
}): () => void {
  const unsubscribers: Unsubscribe[] = [];

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'categories'), limit(100)),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
        callbacks.onCategories(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'categories')
    )
  );

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'links'), limit(400)),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LinkItem, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
        callbacks.onLinks(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'links')
    )
  );

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'photoAssets'), limit(400)),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PhotoAsset, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
        callbacks.onPhotoAssets(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'photoAssets')
    )
  );

  unsubscribers.push(
    onSnapshot(
      doc(db, 'siteConfig', 'main'),
      (snapshot) => {
        callbacks.onSiteConfig(snapshot.exists() ? (snapshot.data() as SiteConfig) : null);
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'siteConfig/main')
    )
  );

  return () => {
    unsubscribers.forEach((unsub) => unsub());
  };
}

export async function saveCategory(input: CategoryInput, uid: string): Promise<string> {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX);
  if (!name) throw new Error('分類名稱不可為空');

  const slug = sanitizeSlug(input.slug || name, `cat-${Date.now()}`);
  const id = input.id
    ? sanitizeId(input.id, 'cat', BLUEPRINT_LIMITS.CATEGORY_ID_MAX)
    : sanitizeId(slug, 'cat', BLUEPRINT_LIMITS.CATEGORY_ID_MAX);

  const payload = {
    name,
    slug,
    description: input.description.trim().slice(0, BLUEPRINT_LIMITS.CATEGORY_DESC_MAX),
    iconUrl: sanitizeOptionalHttpsUrl(input.iconUrl),
    sortOrder: clampInt(input.sortOrder, BLUEPRINT_LIMITS.SORT_MIN, BLUEPRINT_LIMITS.SORT_MAX),
    isVisible: Boolean(input.isVisible),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  const docRef = doc(db, 'categories', id);
  const path = `categories/${id}`;

  try {
    if (input.id) {
      await updateDoc(docRef, payload);
    } else {
      const existing = await getDoc(docRef);
      if (existing.exists()) {
        const uniqueId = sanitizeId(`${id}_${Date.now().toString(36)}`, 'cat', BLUEPRINT_LIMITS.CATEGORY_ID_MAX);
        await setDoc(doc(db, 'categories', uniqueId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        return uniqueId;
      }
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveLinkItem(input: LinkItemInput, uid: string): Promise<string> {
  const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX);
  if (!title) throw new Error('網站名稱不可為空');

  const url = input.url.trim().slice(0, BLUEPRINT_LIMITS.URL_MAX);
  if (!BLUEPRINT_PATTERNS.HTTP_URL.test(url)) {
    throw new Error('網站網址必須以 http:// 或 https:// 開頭');
  }

  const categoryId = input.categoryId.trim();
  if (!BLUEPRINT_PATTERNS.ID.test(categoryId)) {
    throw new Error('請選擇有效的導覽分類');
  }

  const id = input.id
    ? sanitizeId(input.id, 'link', BLUEPRINT_LIMITS.LINK_ID_MAX)
    : sanitizeId(`link_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, 'link', BLUEPRINT_LIMITS.LINK_ID_MAX);

  const payload = {
    categoryId,
    title,
    url,
    description: input.description.trim().slice(0, BLUEPRINT_LIMITS.LINK_DESC_MAX),
    iconUrl: sanitizeOptionalHttpsUrl(input.iconUrl),
    photoKeyword: input.photoKeyword.trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.KEYWORD_MAX),
    sortOrder: clampInt(input.sortOrder, BLUEPRINT_LIMITS.SORT_MIN, BLUEPRINT_LIMITS.SORT_MAX),
    isFeatured: Boolean(input.isFeatured),
    isActive: Boolean(input.isActive),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  const docRef = doc(db, 'links', id);
  const path = `links/${id}`;

  try {
    if (input.id) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeLinkItem(linkId: string): Promise<void> {
  const path = `links/${linkId}`;
  try {
    await deleteDoc(doc(db, 'links', linkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePhotoAsset(input: PhotoAssetInput, uid: string): Promise<string> {
  const label = input.label.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX);
  if (!label) throw new Error('圖示名稱不可為空');

  const rawKeyword = input.keyword
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.ASSET_KEYWORD_MAX);
  if (!rawKeyword || !BLUEPRINT_PATTERNS.ASSET_KEYWORD.test(rawKeyword)) {
    throw new Error('配對關鍵字僅限英數字、底線與連字號（例如 asus、dell-idrac）');
  }

  const imageUrl = sanitizeOptionalHttpsUrl(input.imageUrl);
  if (!imageUrl || imageUrl.length < 10) {
    throw new Error('請輸入有效的 Google 相冊圖片 https:// 網址');
  }

  const sourceAlbumUrl = sanitizeOptionalHttpsUrl(input.sourceAlbumUrl);

  const id = input.id
    ? sanitizeId(input.id, 'asset', BLUEPRINT_LIMITS.LINK_ID_MAX)
    : sanitizeId(`asset_${rawKeyword}_${Date.now().toString(36)}`, 'asset', BLUEPRINT_LIMITS.LINK_ID_MAX);

  const payload = {
    label,
    keyword: rawKeyword,
    imageUrl,
    sourceAlbumUrl,
    sortOrder: clampInt(input.sortOrder, BLUEPRINT_LIMITS.SORT_MIN, BLUEPRINT_LIMITS.SORT_MAX),
    isActive: Boolean(input.isActive),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  const docRef = doc(db, 'photoAssets', id);
  const path = `photoAssets/${id}`;

  try {
    if (input.id) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removePhotoAsset(assetId: string): Promise<void> {
  const path = `photoAssets/${assetId}`;
  try {
    await deleteDoc(doc(db, 'photoAssets', assetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchCreatePhotoAssets(
  entries: Array<{ label: string; keyword: string; imageUrl: string; sourceAlbumUrl: string }>,
  uid: string
): Promise<number> {
  if (entries.length === 0) return 0;
  const batch = writeBatch(db);
  let count = 0;

  for (let i = 0; i < Math.min(entries.length, 50); i += 1) {
    const entry = entries[i];
    const keyword = entry.keyword
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, BLUEPRINT_LIMITS.ASSET_KEYWORD_MAX) || `icon-${i + 1}`;
    const imageUrl = sanitizeOptionalHttpsUrl(entry.imageUrl);
    if (!imageUrl || imageUrl.length < 10) continue;

    const id = sanitizeId(`asset_${keyword}_${Date.now().toString(36)}_${i}`, 'asset', BLUEPRINT_LIMITS.LINK_ID_MAX);
    batch.set(doc(db, 'photoAssets', id), {
      label: entry.label.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX) || keyword.toUpperCase(),
      keyword,
      imageUrl,
      sourceAlbumUrl: sanitizeOptionalHttpsUrl(entry.sourceAlbumUrl),
      sortOrder: (i + 1) * 10,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    count += 1;
  }

  try {
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'photoAssets');
  }
}

export async function autoAssignGooglePhotoIcons(
  categories: Category[],
  links: LinkItem[],
  photoAssets: PhotoAsset[],
  uid: string,
  overwriteExisting = false
): Promise<{ updatedCategories: number; updatedLinks: number }> {
  const batch = writeBatch(db);
  let updatedCategories = 0;
  let updatedLinks = 0;

  for (const cat of categories) {
    if (!overwriteExisting && cat.iconUrl.trim()) continue;
    const resolved = resolveEntityIcon(
      { iconUrl: '', name: cat.name, slug: cat.slug },
      photoAssets
    );
    if (resolved.source === 'auto-matched-photo' && resolved.src) {
      batch.update(doc(db, 'categories', cat.id), {
        iconUrl: resolved.src,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
      updatedCategories += 1;
    }
  }

  for (const link of links) {
    if (!overwriteExisting && link.iconUrl.trim()) continue;
    const resolved = resolveEntityIcon(
      {
        iconUrl: '',
        photoKeyword: link.photoKeyword,
        title: link.title,
        url: link.url,
      },
      photoAssets
    );
    if (resolved.source === 'auto-matched-photo' && resolved.src) {
      batch.update(doc(db, 'links', link.id), {
        iconUrl: resolved.src,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
      updatedLinks += 1;
    }
  }

  if (updatedCategories === 0 && updatedLinks === 0) {
    return { updatedCategories: 0, updatedLinks: 0 };
  }

  try {
    await batch.commit();
    return { updatedCategories, updatedLinks };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories/links');
  }
}

export async function saveSiteConfig(input: SiteConfigInput, uid: string): Promise<void> {
  const siteTitle = input.siteTitle.trim().slice(0, BLUEPRINT_LIMITS.SITE_TITLE_MAX);
  if (!siteTitle) throw new Error('網站標題不可為空');

  const payload = {
    siteTitle,
    siteSubtitle: input.siteSubtitle.trim().slice(0, BLUEPRINT_LIMITS.SITE_SUBTITLE_MAX),
    logoUrl: sanitizeOptionalHttpsUrl(input.logoUrl),
    googlePhotosAlbumUrl: sanitizeOptionalHttpsUrl(input.googlePhotosAlbumUrl),
    seeded: Boolean(input.seeded),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  try {
    await setDoc(doc(db, 'siteConfig', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteConfig/main');
  }
}

export async function seedDefaultPortalData(uid: string): Promise<void> {
  const configRef = doc(db, 'siteConfig', 'main');
  try {
    const existingConfig = await getDoc(configRef);
    if (existingConfig.exists() && existingConfig.data()?.seeded === true) {
      return;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'siteConfig/main');
  }

  const defaultCategories = [
    {
      id: 'asus',
      name: 'ASUS',
      slug: 'asus',
      description: 'ASUS 伺服器、主機板韌體驅動與企業硬體管理資源',
      sortOrder: 10,
    },
    {
      id: 'dell',
      name: 'DELL',
      slug: 'dell',
      description: 'Dell PowerEdge、iDRAC 與官方技術支援門戶',
      sortOrder: 20,
    },
    {
      id: 'ibm',
      name: 'IBM',
      slug: 'ibm',
      description: 'IBM Power、企業系統文件與支援中心',
      sortOrder: 30,
    },
    {
      id: 'network',
      name: 'Network',
      slug: 'network',
      description: '交換器、防火牆、VPN 與網路監控工具入口',
      sortOrder: 40,
    },
    {
      id: 'storage',
      name: 'Storage',
      slug: 'storage',
      description: 'NAS、SAN 儲存陣列與雲端備份管理控制台',
      sortOrder: 50,
    },
    {
      id: 'support',
      name: 'Support',
      slug: 'support',
      description: '保固查詢、知識庫、韌體下載與系統診斷工具',
      sortOrder: 60,
    },
    {
      id: 'contact',
      name: 'Contact',
      slug: 'contact',
      description: '廠商聯繫窗口、報修系統與個人聯絡方式',
      sortOrder: 70,
    },
  ];

  const defaultLinks = [
    {
      id: 'asus-support',
      categoryId: 'asus',
      title: 'ASUS 官方支援與下載中心',
      url: 'https://www.asus.com/tw/support/',
      description: '查詢華碩產品驅動程式、BIOS 韌體與技術手冊。',
      photoKeyword: 'asus',
      sortOrder: 10,
      isFeatured: true,
    },
    {
      id: 'asus-server',
      categoryId: 'asus',
      title: 'ASUS Server & Workstation',
      url: 'https://servers.asus.com/',
      description: '企業級伺服器產品規格、相容性清單與管理軟體。',
      photoKeyword: 'asus',
      sortOrder: 20,
      isFeatured: false,
    },
    {
      id: 'dell-support',
      categoryId: 'dell',
      title: 'Dell Support 服務標籤查詢',
      url: 'https://www.dell.com/support/home/',
      description: '輸入 Service Tag 快速查詢保固狀態、iDRAC 與韌體更新。',
      photoKeyword: 'dell',
      sortOrder: 10,
      isFeatured: true,
    },
    {
      id: 'ibm-support',
      categoryId: 'ibm',
      title: 'IBM Support Portal',
      url: 'https://www.ibm.com/support/pages/',
      description: 'IBM 企業系統技術文件、Fix Central 修正套件與支援單入口。',
      photoKeyword: 'ibm',
      sortOrder: 10,
      isFeatured: true,
    },
    {
      id: 'network-cloudflare',
      categoryId: 'network',
      title: 'Cloudflare DNS & Radar',
      url: 'https://radar.cloudflare.com/',
      description: '全球網路流量觀測、DNS 狀態與安全趨勢分析。',
      photoKeyword: 'network',
      sortOrder: 10,
      isFeatured: true,
    },
    {
      id: 'storage-synology',
      categoryId: 'storage',
      title: 'Synology 下載與知識中心',
      url: 'https://www.synology.com/zh-tw/support/download',
      description: 'DSM 系統更新檔、套件中心與儲存相容性列表。',
      photoKeyword: 'storage',
      sortOrder: 10,
      isFeatured: true,
    },
    {
      id: 'support-speedtest',
      categoryId: 'support',
      title: 'Speedtest 網路測速診斷',
      url: 'https://www.speedtest.net/',
      description: '即時檢測連線延遲、下載與上傳頻寬表現。',
      photoKeyword: 'support',
      sortOrder: 10,
      isFeatured: false,
    },
    {
      id: 'contact-portal',
      categoryId: 'contact',
      title: 'GitHub 技術筆記與專案',
      url: 'https://github.com/',
      description: '維運腳本、架構紀錄與個人開源專案連結。',
      photoKeyword: 'contact',
      sortOrder: 10,
      isFeatured: false,
    },
  ];

  const batch = writeBatch(db);

  for (const cat of defaultCategories) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      iconUrl: '',
      sortOrder: cat.sortOrder,
      isVisible: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  }

  for (const link of defaultLinks) {
    batch.set(doc(db, 'links', link.id), {
      categoryId: link.categoryId,
      title: link.title,
      url: link.url,
      description: link.description,
      iconUrl: '',
      photoKeyword: link.photoKeyword,
      sortOrder: link.sortOrder,
      isFeatured: link.isFeatured,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  }

  batch.set(configRef, {
    siteTitle: 'ImPro',
    siteSubtitle: '艾普先進科技股份有限公司 — 伺服器、儲存設備、網路設備及資訊設備專業維護',
    logoUrl: '',
    googlePhotosAlbumUrl: '',
    seeded: true,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedDefaultPortalData');
  }
}
