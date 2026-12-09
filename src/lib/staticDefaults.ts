import type { Category, LinkItem, PhotoAsset, SiteConfig } from '../types/portal';

export const STATIC_COMPANY_PROFILE = {
  companyFullName: '艾普先進科技股份有限公司',
  logoShortName: '艾普先進科技',
  tagline: '我們提供專業的伺服器、儲存設備、網路設備、電腦及相關資訊設備的維護。',
} as const;

export const STATIC_SITE_CONFIG: SiteConfig = {
  siteTitle: STATIC_COMPANY_PROFILE.logoShortName,
  siteSubtitle: STATIC_COMPANY_PROFILE.tagline,
  logoUrl: '',
  googlePhotosAlbumUrl: '',
  seeded: true,
  updatedBy: 'static-init',
};

export const DEFAULT_INDUSTRIAL_CATEGORIES: Category[] = [
  {
    id: 'asus',
    name: 'ASUS',
    slug: 'asus',
    description: '華碩伺服器主機、工作站硬體與韌體資源導覽頁面（待擴充連結）',
    iconUrl: '',
    sortOrder: 10,
    isVisible: true,
    updatedBy: 'static-init',
  },
  {
    id: 'dell',
    name: 'DELL',
    slug: 'dell',
    description: 'Dell PowerEdge 伺服器、iDRAC 管理與企業維運導覽頁面（待擴充連結）',
    iconUrl: '',
    sortOrder: 20,
    isVisible: true,
    updatedBy: 'static-init',
  },
  {
    id: 'ibm',
    name: 'IBM',
    slug: 'ibm',
    description: 'IBM 企業級伺服器系統與技術文件導覽頁面（待擴充連結）',
    iconUrl: '',
    sortOrder: 30,
    isVisible: true,
    updatedBy: 'static-init',
  },
  {
    id: 'network',
    name: 'Network',
    slug: 'network',
    description: '企業網路交換器、防火牆與連線設備維護導覽頁面（待擴充連結）',
    iconUrl: '',
    sortOrder: 40,
    isVisible: true,
    updatedBy: 'static-init',
  },
  {
    id: 'storage',
    name: 'Storage',
    slug: 'storage',
    description: 'SAN / NAS 儲存陣列與資料備援設備導覽頁面（待擴充連結）',
    iconUrl: '',
    sortOrder: 50,
    isVisible: true,
    updatedBy: 'static-init',
  },
  {
    id: 'support',
    name: 'Support',
    slug: 'support',
    description: '技術支援手冊、硬體保固查詢與診斷工具頁面（待擴充連結）',
    iconUrl: '',
    sortOrder: 60,
    isVisible: true,
    updatedBy: 'static-init',
  },
  {
    id: 'contact',
    name: 'Contact',
    slug: 'contact',
    description: '艾普先進科技報修聯繫窗口與服務資訊頁面（待擴充連結）',
    iconUrl: '',
    sortOrder: 70,
    isVisible: true,
    updatedBy: 'static-init',
  },
];

export const DEFAULT_EMPTY_LINKS: LinkItem[] = [];
export const DEFAULT_EMPTY_PHOTO_ASSETS: PhotoAsset[] = [];
