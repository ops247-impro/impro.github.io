import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  ExternalLink,
  FolderKanban,
  Image as ImageIcon,
  Link2,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Wand2,
} from 'lucide-react';
import { auth, googleProvider, PRIMARY_ADMIN_EMAIL } from '../lib/firebase';
import {
  autoAssignGooglePhotoIcons,
  batchCreatePhotoAssets,
  removeCategory,
  removeLinkItem,
  removePhotoAsset,
  saveCategory,
  saveLinkItem,
  savePhotoAsset,
  saveSiteConfig,
  seedDefaultPortalData,
  subscribeAdminPortal,
  verifyAdminAccess,
} from '../lib/portalService';
import {
  extractGooglePhotosUrlsFromText,
  isGooglePhotosSharePageUrl,
} from '../lib/googlePhotos';
import { FIRESTORE_SECURITY_RULES } from '../lib/rulesSnippet';
import type {
  Category,
  CategoryInput,
  LinkItem,
  LinkItemInput,
  PhotoAsset,
  PhotoAssetInput,
  SiteConfig,
} from '../types/portal';
import { PortalIcon } from './PortalIcon';

type AdminTab = 'categories' | 'links' | 'photos' | 'rules';

interface AdminConsoleProps {
  onNavigateHome: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const EMPTY_CATEGORY: CategoryInput = {
  name: '',
  slug: '',
  description: '',
  iconUrl: '',
  sortOrder: 10,
  isVisible: true,
};

const EMPTY_LINK: LinkItemInput = {
  categoryId: '',
  title: '',
  url: '',
  description: '',
  iconUrl: '',
  photoKeyword: '',
  sortOrder: 10,
  isFeatured: false,
  isActive: true,
};

const EMPTY_ASSET: PhotoAssetInput = {
  label: '',
  keyword: '',
  imageUrl: '',
  sourceAlbumUrl: '',
  sortOrder: 10,
  isActive: true,
};

export function AdminConsole({
  onNavigateHome,
  isDark,
  onToggleTheme,
}: AdminConsoleProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('categories');
  const [categories, setCategories] = useState<Category[]>([]);
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [photoAssets, setPhotoAssets] = useState<PhotoAsset[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Category Form State
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryInput>(EMPTY_CATEGORY);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  // Link Form State
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [linkForm, setLinkForm] = useState<LinkItemInput>(EMPTY_LINK);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkFilterCatId, setLinkFilterCatId] = useState<string>('all');
  const [confirmDeleteLinkId, setConfirmDeleteLinkId] = useState<string | null>(null);

  // Photo Asset & Site Config State
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetForm, setAssetForm] = useState<PhotoAssetInput>(EMPTY_ASSET);
  const [batchPasteText, setBatchPasteText] = useState('');
  const [batchExtracted, setBatchExtracted] = useState<
    Array<{ imageUrl: string; label: string; keyword: string }>
  >([]);
  const [configTitle, setConfigTitle] = useState('InfraNav');
  const [configSubtitle, setConfigSubtitle] = useState('個人與企業基礎架構網址導覽門戶');
  const [configLogoUrl, setConfigLogoUrl] = useState('');
  const [configAlbumUrl, setConfigAlbumUrl] = useState('');

  const [rulesCopied, setRulesCopied] = useState(false);

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setIsAdmin(false);
        setAuthChecking(false);
        return;
      }
      setAuthChecking(true);
      try {
        const ok = await verifyAdminAccess(currentUser);
        setIsAdmin(ok);
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthChecking(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    const unsubscribe = subscribeAdminPortal({
      onCategories: setCategories,
      onLinks: setLinks,
      onPhotoAssets: setPhotoAssets,
      onSiteConfig: (cfg) => {
        setSiteConfig(cfg);
        if (cfg) {
          setConfigTitle(cfg.siteTitle);
          setConfigSubtitle(cfg.siteSubtitle);
          setConfigLogoUrl(cfg.logoUrl);
          setConfigAlbumUrl(cfg.googlePhotosAlbumUrl);
        }
      },
    });
    return unsubscribe;
  }, [authReady, isAdmin]);

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, c.name);
    }
    return map;
  }, [categories]);

  const filteredLinks = useMemo(() => {
    if (linkFilterCatId === 'all') return links;
    return links.filter((l) => l.categoryId === linkFilterCatId);
  }, [links, linkFilterCatId]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '登入失敗，請稍後再試';
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSeedDefaults = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await seedDefaultPortalData(user.uid);
      notify('success', '已建立預設 7 大導覽分類與範例網址');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '初始化失敗');
    } finally {
      setBusy(false);
    }
  };

  // Category Handlers
  const openCreateCategory = () => {
    setEditingCategoryId(null);
    const maxSort = categories.reduce((acc, c) => Math.max(acc, c.sortOrder), 0);
    setCategoryForm({
      ...EMPTY_CATEGORY,
      sortOrder: maxSort + 10,
    });
    setShowCategoryModal(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCategoryId(cat.id);
    setCategoryForm({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      iconUrl: cat.iconUrl,
      sortOrder: cat.sortOrder,
      isVisible: cat.isVisible,
    });
    setShowCategoryModal(true);
  };

  const handleSubmitCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (isGooglePhotosSharePageUrl(categoryForm.iconUrl)) {
      notify('error', '請貼上圖片直接網址（https://lh3.googleusercontent.com/...），而非相簿網頁連結');
      return;
    }
    setBusy(true);
    try {
      await saveCategory(
        editingCategoryId ? { ...categoryForm, id: editingCategoryId } : categoryForm,
        user.uid
      );
      setShowCategoryModal(false);
      notify('success', editingCategoryId ? '分類已更新並寫入 Firestore' : '已新增導覽分類');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '儲存分類失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    setBusy(true);
    try {
      await removeCategory(catId);
      setConfirmDeleteCatId(null);
      notify('success', '已刪除導覽分類');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '刪除分類失敗');
    } finally {
      setBusy(false);
    }
  };

  // Link Handlers
  const openCreateLink = () => {
    if (categories.length === 0) {
      notify('error', '請先建立至少一個導覽分類');
      return;
    }
    setEditingLinkId(null);
    const defaultCat = linkFilterCatId !== 'all' ? linkFilterCatId : categories[0].id;
    const maxSort = links.reduce((acc, l) => Math.max(acc, l.sortOrder), 0);
    setLinkForm({
      ...EMPTY_LINK,
      categoryId: defaultCat,
      sortOrder: maxSort + 10,
    });
    setShowLinkModal(true);
  };

  const openEditLink = (link: LinkItem) => {
    setEditingLinkId(link.id);
    setLinkForm({
      id: link.id,
      categoryId: link.categoryId,
      title: link.title,
      url: link.url,
      description: link.description,
      iconUrl: link.iconUrl,
      photoKeyword: link.photoKeyword,
      sortOrder: link.sortOrder,
      isFeatured: link.isFeatured,
      isActive: link.isActive,
    });
    setShowLinkModal(true);
  };

  const handleSubmitLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (isGooglePhotosSharePageUrl(linkForm.iconUrl)) {
      notify('error', '請使用 Google 相冊的圖片直接連結（https://lh3.googleusercontent.com/...）');
      return;
    }
    setBusy(true);
    try {
      await saveLinkItem(
        editingLinkId ? { ...linkForm, id: editingLinkId } : linkForm,
        user.uid
      );
      setShowLinkModal(false);
      notify('success', editingLinkId ? '網站卡片已更新' : '已新增網站卡片');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '儲存網站卡片失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLink = async (linkId: string) => {
    setBusy(true);
    try {
      await removeLinkItem(linkId);
      setConfirmDeleteLinkId(null);
      notify('success', '已刪除網站卡片');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '刪除網站卡片失敗');
    } finally {
      setBusy(false);
    }
  };

  // Google Photos & Config Handlers
  const handleSaveSiteConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (isGooglePhotosSharePageUrl(configLogoUrl)) {
      notify('error', 'Logo 請使用 Google 相冊圖片直接連結（https://lh3.googleusercontent.com/...）');
      return;
    }
    setBusy(true);
    try {
      await saveSiteConfig(
        {
          siteTitle: configTitle,
          siteSubtitle: configSubtitle,
          logoUrl: configLogoUrl,
          googlePhotosAlbumUrl: configAlbumUrl,
          seeded: siteConfig?.seeded ?? true,
        },
        user.uid
      );
      notify('success', '全站設定與 Google 相冊資訊已儲存');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '儲存設定失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAsset = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (isGooglePhotosSharePageUrl(assetForm.imageUrl)) {
      notify('error', '請於 Google 相冊圖片上按右鍵「複製圖片位址」（https://lh3.googleusercontent.com/...）');
      return;
    }
    setBusy(true);
    try {
      await savePhotoAsset(
        editingAssetId
          ? { ...assetForm, id: editingAssetId, sourceAlbumUrl: configAlbumUrl }
          : { ...assetForm, sourceAlbumUrl: configAlbumUrl },
        user.uid
      );
      setEditingAssetId(null);
      setAssetForm(EMPTY_ASSET);
      notify('success', 'Google 相冊圖示已儲存至圖示庫');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '儲存圖示失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleParseBatchPhotos = () => {
    const urls = extractGooglePhotosUrlsFromText(batchPasteText);
    if (urls.length === 0) {
      notify('error', '未偵測到 https://lh3.googleusercontent.com/... 圖片網址');
      return;
    }
    const defaultKeys = ['asus', 'dell', 'ibm', 'network', 'storage', 'support', 'contact'];
    setBatchExtracted(
      urls.map((imageUrl, idx) => {
        const kw = defaultKeys[idx] ?? `icon-${idx + 1}`;
        return {
          imageUrl,
          label: kw.toUpperCase(),
          keyword: kw,
        };
      })
    );
  };

  const handleCommitBatchPhotos = async () => {
    if (!user || batchExtracted.length === 0) return;
    setBusy(true);
    try {
      const count = await batchCreatePhotoAssets(
        batchExtracted.map((item) => ({
          ...item,
          sourceAlbumUrl: configAlbumUrl,
        })),
        user.uid
      );
      setBatchPasteText('');
      setBatchExtracted([]);
      notify('success', `已批次匯入 ${count} 筆 Google 相冊圖示`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '批次匯入失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleAutoMatchAll = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const result = await autoAssignGooglePhotoIcons(
        categories,
        links,
        photoAssets,
        user.uid,
        false
      );
      notify(
        'success',
        `自動配對完成：更新 ${result.updatedCategories} 個分類、${result.updatedLinks} 個網站卡片圖示`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : '自動配對失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_SECURITY_RULES);
      setRulesCopied(true);
      window.setTimeout(() => setRulesCopied(false), 2500);
    } catch {
      notify('error', '複製失敗，請手動選取規則文字複製');
    }
  };

  // Unauthenticated or Checking View
  if (!authReady || authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500 dark:text-slate-400">正在驗證管理員身份...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-6">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl font-bold font-display text-slate-900 dark:text-white">
              管理員後台登入
            </h1>
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              返回首頁
            </button>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
            請使用已授權的管理員 Google 帳號登入。系統僅使用 Firebase Authentication 與 Firestore，無需任何付費雲端服務。
          </p>
          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}
          <button
            type="button"
            onClick={handleSignIn}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            使用 Google 帳號登入
          </button>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 text-center">
            預設管理員信箱：<span className="font-mono">{PRIMARY_ADMIN_EMAIL}</span>
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-6">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          <h1 className="text-xl font-bold font-display text-red-600 dark:text-red-400 mb-3">
            無管理員存取權限
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
            目前登入的帳號（<span className="font-mono">{user.email}</span>）尚未列入系統管理員名單，因此無法寫入導覽資料。
          </p>
          <div className="text-xs font-mono bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 mb-6 break-all text-slate-600 dark:text-slate-400">
            UID: {user.uid}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              切換帳號
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 cursor-pointer"
            >
              返回首頁
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              公開首頁
            </button>
            <span className="text-base font-bold font-display truncate">
              導覽網站管理後台
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs font-mono text-slate-500 dark:text-slate-400">
              {user.email}
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="切換介面色系"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              登出
            </button>
          </div>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="status"
            className={`px-4 py-3 rounded-lg border text-sm font-medium ${
              toast.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Workspace Body */}
      <div className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6">
        {/* Sidebar Navigation */}
        <aside className="lg:w-64 shrink-0">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            <button
              type="button"
              onClick={() => setActiveTab('categories')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'categories'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
              }`}
            >
              <FolderKanban className="w-4 h-4 shrink-0" />
              <span>導覽分類管理</span>
              <span className="ml-auto text-xs font-mono tabular-nums opacity-75">
                {categories.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('links')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'links'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
              }`}
            >
              <Link2 className="w-4 h-4 shrink-0" />
              <span>網站卡片管理</span>
              <span className="ml-auto text-xs font-mono tabular-nums opacity-75">
                {links.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('photos')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'photos'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>Google 相冊圖示</span>
              <span className="ml-auto text-xs font-mono tabular-nums opacity-75">
                {photoAssets.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'rules'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>安全規則代碼</span>
            </button>
          </nav>

          {/* One-click seed card when empty */}
          {categories.length === 0 && (
            <div className="mt-4 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold mb-1.5">快速初始化資料</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
                可一鍵建立 ASUS / DELL / IBM / Network / Storage / Support / Contact 導覽分類與基礎網址。
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleSeedDefaults}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                一鍵建立預設分類
              </button>
            </div>
          )}
        </aside>

        {/* Main Panel */}
        <main className="flex-1 min-w-0">
          {/* TAB 1: CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-display">導覽分類列表</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    排序權重數字越小越靠前顯示，所有變更將即時同步至公開首頁。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateCategory}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  新增分類
                </button>
              </div>

              {categories.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                    目前尚無任何導覽分類。
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSeedDefaults}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      初始化預設 7 大分類
                    </button>
                    <button
                      type="button"
                      onClick={openCreateCategory}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      手動新增分類
                    </button>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-3 px-4 font-medium">分類圖示與名稱</th>
                        <th className="py-3 px-4 font-medium">Slug</th>
                        <th className="py-3 px-4 font-medium text-right">排序權重</th>
                        <th className="py-3 px-4 font-medium">狀態</th>
                        <th className="py-3 px-4 font-medium text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {categories.map((cat) => (
                        <tr
                          key={cat.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <PortalIcon
                                iconUrl={cat.iconUrl}
                                name={cat.name}
                                slug={cat.slug}
                                photoAssets={photoAssets}
                                sizeClass="w-9 h-9"
                              />
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {cat.name}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                                  {cat.description || '—'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                            {cat.slug}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {cat.sortOrder}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span
                              className={
                                cat.isVisible
                                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                  : 'text-slate-400'
                              }
                            >
                              {cat.isVisible ? '公開顯示' : '已隱藏'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditCategory(cat)}
                                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                aria-label={`編輯 ${cat.name}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              {confirmDeleteCatId === cat.id ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteCategory(cat.id)}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                                >
                                  確認刪除
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCatId(cat.id)}
                                  className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  aria-label={`刪除 ${cat.name}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LINKS */}
          {activeTab === 'links' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-display">網站卡片管理</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    管理各分類下的網址卡片與排序權重。未指定圖片時會自動從 Google 相冊圖示庫配對。
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={linkFilterCatId}
                    onChange={(e) => setLinkFilterCatId(e.target.value)}
                    aria-label="篩選分類"
                    className="h-9 px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
                  >
                    <option value="all">全部分類 ({links.length})</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={openCreateLink}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    新增網站卡片
                  </button>
                </div>
              </div>

              {filteredLinks.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                    目前此篩選條件下沒有網站卡片。
                  </p>
                  <button
                    type="button"
                    onClick={openCreateLink}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-blue-600 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    新增第一個網站卡片
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-3 px-4 font-medium">站點名稱與網址</th>
                        <th className="py-3 px-4 font-medium">所屬分類</th>
                        <th className="py-3 px-4 font-medium">配對關鍵字</th>
                        <th className="py-3 px-4 font-medium text-right">排序權重</th>
                        <th className="py-3 px-4 font-medium">狀態</th>
                        <th className="py-3 px-4 font-medium text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredLinks.map((link) => (
                        <tr
                          key={link.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <PortalIcon
                                iconUrl={link.iconUrl}
                                photoKeyword={link.photoKeyword}
                                title={link.title}
                                url={link.url}
                                photoAssets={photoAssets}
                                sizeClass="w-9 h-9"
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[240px]">
                                  {link.title}
                                </div>
                                <a
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline truncate max-w-[260px]"
                                >
                                  <span className="truncate">{link.url}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                            {categoryNameById.get(link.categoryId) ?? link.categoryId}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                            {link.photoKeyword || '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {link.sortOrder}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span
                              className={
                                link.isActive
                                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                  : 'text-slate-400'
                              }
                            >
                              {link.isActive ? '顯示中' : '已停用'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditLink(link)}
                                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                aria-label={`編輯 ${link.title}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              {confirmDeleteLinkId === link.id ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteLink(link.id)}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                                >
                                  確認刪除
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteLinkId(link.id)}
                                  className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  aria-label={`刪除 ${link.title}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: GOOGLE PHOTOS ICON LIBRARY & SITE CONFIG */}
          {activeTab === 'photos' && (
            <div className="space-y-6">
              {/* Site Branding & Album Config */}
              <form
                onSubmit={handleSaveSiteConfig}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="text-lg font-bold font-display">網站 Logo 與 Google 相冊設定</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      設定頂部 Logo 圖示與對應的 Google 相冊，完全於靜態前端透過 CDN 讀取，免付費伺服器。
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy || photoAssets.length === 0}
                    onClick={handleAutoMatchAll}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4" />
                    一鍵自動配對分類與卡片圖示
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      網站品牌標題
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={configTitle}
                      onChange={(e) => setConfigTitle(e.target.value)}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      首頁副標題描述
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={configSubtitle}
                      onChange={(e) => setConfigSubtitle(e.target.value)}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      頂部 Logo 圖片網址（Google 相冊 lh3.googleusercontent.com）
                    </label>
                    <input
                      type="url"
                      placeholder="https://lh3.googleusercontent.com/..."
                      value={configLogoUrl}
                      onChange={(e) => setConfigLogoUrl(e.target.value)}
                      className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      我的 Google 相冊共享連結（備忘參考）
                    </label>
                    <input
                      type="url"
                      placeholder="https://photos.app.goo.gl/..."
                      value={configAlbumUrl}
                      onChange={(e) => setConfigAlbumUrl(e.target.value)}
                      className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 cursor-pointer"
                  >
                    儲存全站設定
                  </button>
                </div>
              </form>

              {/* Batch Extractor from Google Photos Album HTML / URL List */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div>
                  <h3 className="text-base font-bold font-display">
                    Google 相冊圖片批次抓取與解析器
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    開啟您的 Google 相冊共享網頁並複製多張圖片連結（或檢視網頁原始碼貼上），系統將自動擷取所有 <span className="font-mono">lh3.googleusercontent.com</span> 圖示並依關鍵字配對給分類及網站卡片。
                  </p>
                </div>

                <textarea
                  rows={4}
                  value={batchPasteText}
                  onChange={(e) => setBatchPasteText(e.target.value)}
                  placeholder="在此貼上 Google 相冊的圖片連結清單或相簿網頁原始碼..."
                  className="w-full p-3 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleParseBatchPhotos}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    自動解析 Google 相冊圖片網址
                  </button>
                  {batchExtracted.length > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCommitBatchPhotos}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 cursor-pointer"
                    >
                      匯入 {batchExtracted.length} 張圖示到圖示庫
                    </button>
                  )}
                </div>

                {batchExtracted.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                    {batchExtracted.map((item, idx) => (
                      <div
                        key={item.imageUrl}
                        className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.label}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) => {
                              const next = [...batchExtracted];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setBatchExtracted(next);
                            }}
                            placeholder="圖示名稱"
                            className="w-full h-7 px-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <input
                            type="text"
                            value={item.keyword}
                            onChange={(e) => {
                              const next = [...batchExtracted];
                              next[idx] = { ...next[idx], keyword: e.target.value };
                              setBatchExtracted(next);
                            }}
                            placeholder="配對關鍵字 (asus, dell...)"
                            className="w-full h-7 px-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Manual Single Add + Existing Library */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                <h3 className="text-base font-bold font-display">
                  單筆新增 / 已索引的 Google 相冊圖示庫（{photoAssets.length}）
                </h3>
                <form
                  onSubmit={handleSaveAsset}
                  className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-medium mb-1">圖示名稱</label>
                    <input
                      type="text"
                      required
                      placeholder="例如：ASUS 官方標誌"
                      value={assetForm.label}
                      onChange={(e) => setAssetForm({ ...assetForm, label: e.target.value })}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">自動配對關鍵字</label>
                    <input
                      type="text"
                      required
                      placeholder="例如：asus"
                      value={assetForm.keyword}
                      onChange={(e) => setAssetForm({ ...assetForm, keyword: e.target.value })}
                      className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Google 相冊圖片網址
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="https://lh3.googleusercontent.com/..."
                      value={assetForm.imageUrl}
                      onChange={(e) => setAssetForm({ ...assetForm, imageUrl: e.target.value })}
                      className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-10 px-4 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
                  >
                    {editingAssetId ? '更新圖示' : '加入圖示庫'}
                  </button>
                </form>

                {photoAssets.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                    {photoAssets.map((asset) => (
                      <div
                        key={asset.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={asset.imageUrl}
                            alt={asset.label}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{asset.label}</div>
                            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                              keyword: {asset.keyword}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removePhotoAsset(asset.id)}
                          className="p-2 text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                          aria-label={`移除 ${asset.label}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: SECURITY RULES */}
          {activeTab === 'rules' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-display">
                    Firestore Security Rules（Spark 免費方案相容）
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    公開讀取導覽資料，僅限已驗證的管理員帳號可新增、編輯與刪除。可直接貼至 Firebase Console → Firestore Database → Rules。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyRules}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
                >
                  {rulesCopied ? (
                    <>
                      <Check className="w-4 h-4" />
                      已複製規則
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      複製 Security Rules
                    </>
                  )}
                </button>
              </div>
              <pre className="p-5 text-xs font-mono leading-relaxed overflow-x-auto bg-slate-950 text-slate-100 max-h-[600px]">
                {FIRESTORE_SECURITY_RULES}
              </pre>
            </div>
          )}
        </main>
      </div>

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h3 className="text-lg font-bold font-display mb-4">
              {editingCategoryId ? '編輯導覽分類' : '新增導覽分類'}
            </h3>
            <form onSubmit={handleSubmitCategory} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">分類名稱 *</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    placeholder="例如：ASUS"
                    value={categoryForm.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCategoryForm((prev) => ({
                        ...prev,
                        name: val,
                        slug: editingCategoryId
                          ? prev.slug
                          : val.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, ''),
                      }));
                    }}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">網址 Slug *</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    placeholder="例如：asus"
                    value={categoryForm.slug}
                    onChange={(e) =>
                      setCategoryForm({
                        ...categoryForm,
                        slug: e.target.value.toLowerCase(),
                      })
                    }
                    className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">分類簡述</label>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="此分類包含的資源與服務說明"
                  value={categoryForm.description}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, description: e.target.value })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    Google 相冊圖示網址（選填）
                  </label>
                  <input
                    type="url"
                    placeholder="https://lh3.googleusercontent.com/..."
                    value={categoryForm.iconUrl}
                    onChange={(e) =>
                      setCategoryForm({ ...categoryForm, iconUrl: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">排序權重 (0-9999)</label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    required
                    value={categoryForm.sortOrder}
                    onChange={(e) =>
                      setCategoryForm({
                        ...categoryForm,
                        sortOrder: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              {photoAssets.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                    快速從 Google 相冊圖示庫選取：
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                    {photoAssets.map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() =>
                          setCategoryForm({ ...categoryForm, iconUrl: asset.imageUrl })
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer"
                      >
                        <img
                          src={asset.imageUrl}
                          alt={asset.label}
                          referrerPolicy="no-referrer"
                          className="w-4 h-4 rounded object-cover"
                        />
                        <span>{asset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={categoryForm.isVisible}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, isVisible: e.target.checked })
                  }
                  className="rounded border-slate-300"
                />
                <span>公開顯示於首頁頂部導覽卡片列</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
                >
                  {busy ? '寫入中...' : '儲存變更'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Modal */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[92vh] overflow-y-auto">
            <h3 className="text-lg font-bold font-display mb-4">
              {editingLinkId ? '編輯網站卡片' : '新增網站卡片'}
            </h3>
            <form onSubmit={handleSubmitLink} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">網站名稱 *</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder="例如：Dell Support 查詢"
                    value={linkForm.title}
                    onChange={(e) => setLinkForm({ ...linkForm, title: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">所屬分類 *</label>
                  <select
                    required
                    value={linkForm.categoryId}
                    onChange={(e) =>
                      setLinkForm({ ...linkForm, categoryId: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">目標網址 *</label>
                <input
                  type="url"
                  required
                  maxLength={1024}
                  placeholder="https://..."
                  value={linkForm.url}
                  onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })}
                  className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">說明描述</label>
                <textarea
                  rows={2}
                  maxLength={240}
                  placeholder="簡述此網站提供的資源或功能..."
                  value={linkForm.description}
                  onChange={(e) =>
                    setLinkForm({ ...linkForm, description: e.target.value })
                  }
                  className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Google 相冊自動配對關鍵字
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="例如：dell、idrac"
                    value={linkForm.photoKeyword}
                    onChange={(e) =>
                      setLinkForm({ ...linkForm, photoKeyword: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">排序權重 (0-9999)</label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    required
                    value={linkForm.sortOrder}
                    onChange={(e) =>
                      setLinkForm({ ...linkForm, sortOrder: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  指定圖示網址（留空則自動透過 Google 相冊圖示庫與 Favicon 抓取）
                </label>
                <input
                  type="url"
                  placeholder="https://lh3.googleusercontent.com/..."
                  value={linkForm.iconUrl}
                  onChange={(e) => setLinkForm({ ...linkForm, iconUrl: e.target.value })}
                  className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              {photoAssets.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                    從 Google 相冊圖示庫選取：
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                    {photoAssets.map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() =>
                          setLinkForm({
                            ...linkForm,
                            iconUrl: asset.imageUrl,
                            photoKeyword: linkForm.photoKeyword || asset.keyword,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer"
                      >
                        <img
                          src={asset.imageUrl}
                          alt={asset.label}
                          referrerPolicy="no-referrer"
                          className="w-4 h-4 rounded object-cover"
                        />
                        <span>{asset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-6">
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={linkForm.isActive}
                    onChange={(e) =>
                      setLinkForm({ ...linkForm, isActive: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  <span>公開顯示</span>
                </label>
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={linkForm.isFeatured}
                    onChange={(e) =>
                      setLinkForm({ ...linkForm, isFeatured: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  <span>精選標記</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
                >
                  {busy ? '寫入中...' : '儲存卡片'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
