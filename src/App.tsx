import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicPortal } from './components/PublicPortal';
import { AdminConsole } from './components/AdminConsole';
import {
  DEFAULT_EMPTY_LINKS,
  DEFAULT_EMPTY_PHOTO_ASSETS,
  DEFAULT_INDUSTRIAL_CATEGORIES,
  STATIC_SITE_CONFIG,
} from './lib/staticDefaults';

// Static-first mode: public portal renders pre-initialized categories & empty pages without querying Firestore yet
const CONNECT_PUBLIC_DATABASE = false;

function getRouteFromLocation(): { isAdminRoute: boolean; categorySlug: string | null } {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const hash = window.location.hash;
  if (pathname === '/admin' || hash === '#/admin') {
    return { isAdminRoute: true, categorySlug: null };
  }
  const params = new URLSearchParams(window.location.search);
  const catParam = params.get('cat');
  return {
    isAdminRoute: false,
    categorySlug: catParam ? catParam.trim().toLowerCase() : null,
  };
}

export default function App() {
  const [route, setRoute] = useState(getRouteFromLocation);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('infranav_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('infranav_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    const syncRoute = () => setRoute(getRouteFromLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigateToCategory = (slug: string | null) => {
    const nextUrl = slug ? `/?cat=${encodeURIComponent(slug)}` : '/';
    window.history.pushState({}, '', nextUrl);
    setRoute({ isAdminRoute: false, categorySlug: slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setRoute({ isAdminRoute: true, categorySlug: null });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const navigateToHome = () => {
    window.history.pushState({}, '', '/');
    setRoute({ isAdminRoute: false, categorySlug: null });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Keep CONNECT_PUBLIC_DATABASE flag referenced cleanly for future Firestore toggle
  void CONNECT_PUBLIC_DATABASE;

  return (
    <ErrorBoundary>
      {route.isAdminRoute ? (
        <AdminConsole
          onNavigateHome={navigateToHome}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
        />
      ) : (
        <PublicPortal
          categories={DEFAULT_INDUSTRIAL_CATEGORIES}
          links={DEFAULT_EMPTY_LINKS}
          photoAssets={DEFAULT_EMPTY_PHOTO_ASSETS}
          siteConfig={STATIC_SITE_CONFIG}
          loading={false}
          activeCategorySlug={route.categorySlug}
          onSelectCategory={navigateToCategory}
          onNavigateAdmin={navigateToAdmin}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
        />
      )}
    </ErrorBoundary>
  );
}
