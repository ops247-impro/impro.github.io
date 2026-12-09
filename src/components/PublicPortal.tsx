import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Cpu,
  FolderOpen,
  HardDrive,
  Layers,
  Lock,
  Moon,
  Network,
  Search,
  Server,
  Sun,
  X,
} from 'lucide-react';
import type { Category, LinkItem, PhotoAsset, SiteConfig } from '../types/portal';
import { extractDomainHostname } from '../lib/googlePhotos';
import { STATIC_COMPANY_PROFILE } from '../lib/staticDefaults';
import { PortalIcon } from './PortalIcon';

interface PublicPortalProps {
  categories: Category[];
  links: LinkItem[];
  photoAssets: PhotoAsset[];
  siteConfig: SiteConfig | null;
  loading: boolean;
  activeCategorySlug: string | null;
  onSelectCategory: (slug: string | null) => void;
  onNavigateAdmin: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const SERVICE_PILLARS = [
  {
    index: '01.',
    title: '伺服器系統維護',
    detail: '企業級機架與直立式伺服器定期巡檢、硬體備品更換、BIOS 與韌體版本管理。',
    icon: Server,
  },
  {
    index: '02.',
    title: '儲存設備維運',
    detail: 'SAN / NAS 儲存陣列規劃、磁碟陣列健康監測與企業備援架構穩定維護。',
    icon: HardDrive,
  },
  {
    index: '03.',
    title: '網路設備管理',
    detail: '核心交換器、路由器、防火牆與企業骨幹網路架構檢測及故障排除。',
    icon: Network,
  },
  {
    index: '04.',
    title: '電腦及資訊設備維護',
    detail: '商用工作站、桌上型電腦與週邊資訊設備整合支援，維持日常營運不中斷。',
    icon: Cpu,
  },
] as const;

export function PublicPortal({
  categories,
  links,
  photoAssets,
  siteConfig,
  loading,
  activeCategorySlug,
  onSelectCategory,
  onNavigateAdmin,
  isDark,
  onToggleTheme,
}: PublicPortalProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const logoShortName =
    siteConfig?.siteTitle || STATIC_COMPANY_PROFILE.logoShortName;
  const companyFullName = STATIC_COMPANY_PROFILE.companyFullName;
  const companyIntro =
    siteConfig?.siteSubtitle || STATIC_COMPANY_PROFILE.tagline;

  const linkCountByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const link of links) {
      counts.set(link.categoryId, (counts.get(link.categoryId) ?? 0) + 1);
    }
    return counts;
  }, [links]);

  const activeCategory = useMemo(() => {
    if (!activeCategorySlug) return null;
    return (
      categories.find(
        (cat) => cat.slug.toLowerCase() === activeCategorySlug.toLowerCase()
      ) ?? null
    );
  }, [categories, activeCategorySlug]);

  const categoryById = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of categories) {
      map.set(cat.id, cat);
    }
    return map;
  }, [categories]);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return links.filter((link) => {
      if (activeCategory && link.categoryId !== activeCategory.id) {
        return false;
      }
      if (!q) return true;
      const catName = categoryById.get(link.categoryId)?.name.toLowerCase() ?? '';
      return (
        link.title.toLowerCase().includes(q) ||
        link.url.toLowerCase().includes(q) ||
        link.description.toLowerCase().includes(q) ||
        link.photoKeyword.toLowerCase().includes(q) ||
        catName.includes(q)
      );
    });
  }, [links, activeCategory, searchQuery, categoryById]);

  const quickNavCategories = useMemo(() => categories.slice(0, 4), [categories]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: 3 zones (Logo short name — 4 concise single-line nav links — 1 theme action) */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo + Short Name */}
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 rounded-md"
          >
            {siteConfig?.logoUrl ? (
              <img
                src={siteConfig.logoUrl}
                alt={logoShortName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-md object-cover border border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-md bg-slate-800 border border-slate-700 text-sky-400 flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  aria-hidden="true"
                >
                  <path d="M4 7h16M4 12h16M4 17h10" />
                  <rect x="16" y="15" width="4" height="4" />
                </svg>
              </div>
            )}
            <span className="text-base font-bold tracking-tight font-display text-white whitespace-nowrap shrink-0">
              {logoShortName}
            </span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="快速分類導覽"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
          >
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                activeCategory === null
                  ? 'text-sky-400 underline underline-offset-8 decoration-2'
                  : 'hover:text-white'
              }`}
            >
              首頁總覽
            </button>
            {quickNavCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.slug)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  activeCategory?.id === cat.id
                    ? 'text-sky-400 underline underline-offset-8 decoration-2'
                    : 'hover:text-white'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? '切換至淺色工業模式' : '切換至深色工業模式'}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{isDark ? '淺色介面' : '深色介面'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Consistent Industrial Brand Band + Top Category Navigation Card Strip across every page */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <div className="text-xs font-medium text-sky-700 dark:text-sky-400 tracking-wide">
                {companyFullName}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight font-display text-slate-900 dark:text-white text-balance">
                {activeCategory ? `${activeCategory.name} 導覽分類` : companyFullName}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeCategory ? activeCategory.description : companyIntro}
              </p>
            </div>

            {/* Search filter */}
            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋導覽分類或站點..."
                aria-label="搜尋導覽項目"
                className="w-full h-11 pl-10 pr-9 text-sm rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="清除搜尋"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Pre-Initialized 7-Category + Overview Navigation Card Strip */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[68px] rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              ))}
            </div>
          ) : (
            <div
              role="navigation"
              aria-label="頂部預設導覽卡片列"
              className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3"
            >
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                className={`flex items-center gap-3 p-3 rounded-md border text-left transition-colors cursor-pointer min-h-[64px] ${
                  activeCategory === null
                    ? 'bg-slate-900 dark:bg-sky-700 border-slate-900 dark:border-sky-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                    activeCategory === null
                      ? 'bg-slate-800 dark:bg-sky-600 text-sky-400 dark:text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">全部</div>
                  <div
                    className={`text-xs font-mono tabular-nums ${
                      activeCategory === null
                        ? 'text-slate-300 dark:text-sky-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {categories.length} 分類
                  </div>
                </div>
              </button>

              {categories.map((cat) => {
                const isSelected = activeCategory?.id === cat.id;
                const count = linkCountByCategory.get(cat.id) ?? 0;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(cat.slug)}
                    className={`flex items-center gap-3 p-3 rounded-md border text-left transition-colors cursor-pointer min-h-[64px] ${
                      isSelected
                        ? 'bg-slate-900 dark:bg-sky-700 border-slate-900 dark:border-sky-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600'
                    }`}
                  >
                    <PortalIcon
                      iconUrl={cat.iconUrl}
                      name={cat.name}
                      slug={cat.slug}
                      photoAssets={photoAssets}
                      sizeClass="w-9 h-9"
                      roundedClass="rounded-md"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{cat.name}</div>
                      <div
                        className={`text-xs font-mono tabular-nums ${
                          isSelected
                            ? 'text-slate-300 dark:text-sky-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {count} 項目
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {activeCategory ? (
          /* Individual Category Empty Page (Consistent layout across all 7 categories) */
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-baseline gap-3">
                <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
                  {activeCategory.name} 頁面資源
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {filteredLinks.length} 個連結
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                返回首頁總覽
              </button>
            </div>

            {filteredLinks.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-10 sm:p-14 text-center">
                <div className="w-12 h-12 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto mb-4 text-slate-600 dark:text-slate-300">
                  <FolderOpen className="w-6 h-6 stroke-[1.75]" />
                </div>
                <h3 className="text-lg font-semibold font-display text-slate-900 dark:text-white mb-2">
                  {activeCategory.name} 空頁面
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed mb-6">
                  此導覽分類頁面已初始化完成，目前尚未配置外部連結資料。後續串接資料庫或補充內容後，將會於此處顯示對應資源卡片。
                </p>
                <button
                  type="button"
                  onClick={() => onSelectCategory(null)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 dark:bg-sky-700 dark:hover:bg-sky-600 transition-colors cursor-pointer"
                >
                  瀏覽其他分類
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredLinks.map((link) => {
                  const host = extractDomainHostname(link.url);
                  return (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex flex-col justify-between p-5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-600 dark:hover:border-sky-500 transition-colors"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <PortalIcon
                            iconUrl={link.iconUrl}
                            photoKeyword={link.photoKeyword}
                            title={link.title}
                            url={link.url}
                            photoAssets={photoAssets}
                            sizeClass="w-10 h-10"
                            roundedClass="rounded-md"
                          />
                          <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0" />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white line-clamp-1 mb-1.5">
                          {link.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {link.description}
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{activeCategory.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono truncate">{host || link.url}</span>
                      </div>
                    </a>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* Home Overview: Industrial Maintenance Services + 7 Empty Category Page Links */
          <>
            <section aria-labelledby="services-heading" className="space-y-4">
              <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                <h2
                  id="services-heading"
                  className="text-lg font-bold font-display text-slate-900 dark:text-white"
                >
                  核心維護服務範疇
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  04 項專業維運領域
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {SERVICE_PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.index}
                      className="p-5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <span className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
                            {item.index}
                          </span>
                          <Icon className="w-5 h-5 text-slate-500 dark:text-slate-400 stroke-[1.75]" />
                        </div>
                        <h3 className="text-base font-bold font-display text-slate-900 dark:text-white mb-2">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section aria-labelledby="directory-heading" className="space-y-4">
              <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                <h2
                  id="directory-heading"
                  className="text-lg font-bold font-display text-slate-900 dark:text-white"
                >
                  品牌與資源導覽頁面
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {categories.length} 個預設導覽頁
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {categories
                  .filter((cat) => {
                    const q = searchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      cat.name.toLowerCase().includes(q) ||
                      cat.slug.toLowerCase().includes(q) ||
                      cat.description.toLowerCase().includes(q)
                    );
                  })
                  .map((cat) => {
                    const count = linkCountByCategory.get(cat.id) ?? 0;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => onSelectCategory(cat.slug)}
                        className="group text-left p-5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-600 dark:hover:border-sky-500 transition-colors flex flex-col justify-between cursor-pointer"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <PortalIcon
                              iconUrl={cat.iconUrl}
                              name={cat.name}
                              slug={cat.slug}
                              photoAssets={photoAssets}
                              sizeClass="w-10 h-10"
                              roundedClass="rounded-md"
                            />
                            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 shrink-0" />
                          </div>
                          <h3 className="text-base font-bold font-display text-slate-900 dark:text-white mb-1.5">
                            {cat.name}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed min-h-[2.75rem]">
                            {cat.description}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono">/?cat={cat.slug}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{count} 個站點</span>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Industrial Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              © {new Date().getFullYear()} {companyFullName}
            </span>
            <span aria-hidden="true">·</span>
            <span>伺服器 / 儲存設備 / 網路設備 / 資訊設備維護</span>
          </div>
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="管理後台 (/admin)"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>管理入口</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
