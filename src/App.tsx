import React from 'react';
import { RouterProvider, useRouter } from './lib/router.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { PlatformProvider } from './context/PlatformContext.tsx';
import { AssistantProvider } from './context/AssistantContext.tsx';
import { PublicLayout } from './components/layout/PublicLayout.tsx';
import { HomePage } from './pages/public/HomePage.tsx';
import { AdsListPage } from './pages/public/AdsListPage.tsx';
import { AdDetailPage } from './pages/public/AdDetailPage.tsx';
import { AboutPage } from './pages/public/AboutPage.tsx';
import { ContactPage } from './pages/public/ContactPage.tsx';
import { AdvertisePage } from './pages/public/AdvertisePage.tsx';
import { DynamicPage } from './pages/public/DynamicPage.tsx';
import { NotFoundPage } from './pages/public/NotFoundPage.tsx';
import { AdminPanel } from './pages/admin/AdminPanel.tsx';

function AppRoutes() {
  const { pathname } = useRouter();
  const cleanPath = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return <AdminPanel />;
  }

  let content: React.ReactNode;

  if (cleanPath === '/') {
    content = <HomePage />;
  } else if (cleanPath === '/ads') {
    content = <AdsListPage />;
  } else if (cleanPath.startsWith('/category/')) {
    const slug = cleanPath.slice('/category/'.length);
    content = slug ? <AdsListPage categorySlug={slug} /> : <NotFoundPage />;
  } else if (cleanPath.startsWith('/ad/')) {
    const slug = cleanPath.slice('/ad/'.length);
    content = slug ? <AdDetailPage slug={slug} /> : <NotFoundPage />;
  } else if (cleanPath === '/about') {
    content = <AboutPage />;
  } else if (cleanPath === '/contact') {
    content = <ContactPage />;
  } else if (cleanPath === '/advertise') {
    content = <AdvertisePage />;
  } else if (cleanPath.startsWith('/page/')) {
    const slug = cleanPath.slice('/page/'.length);
    content = slug ? <DynamicPage slug={slug} /> : <NotFoundPage />;
  } else {
    content = <NotFoundPage />;
  }

  return <PublicLayout>{content}</PublicLayout>;
}

export default function App() {
  return (
    <RouterProvider>
      <ToastProvider>
        <AuthProvider>
          <PlatformProvider>
            <AssistantProvider>
              <AppRoutes />
            </AssistantProvider>
          </PlatformProvider>
        </AuthProvider>
      </ToastProvider>
    </RouterProvider>
  );
}
