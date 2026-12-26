import { Outlet } from '@tanstack/react-router';
import { Suspense } from 'react';
import Layout from '@/components/Layout/Layout';
import Loader from '@/components/Shared/Loader/Loader';
import { I18nProvider } from '@/i18n/I18nProvider';
import { ToastProvider } from '@/providers/ToastProvider';
import { AuthProvider } from '@/providers/AuthProvider';

export function RootLayout() {
  return (
    <I18nProvider>
      <ToastProvider position="top-center">
        <AuthProvider>
          <Layout>
            <Suspense fallback={<Loader minHeight="50vh" />}>
              <Outlet />
            </Suspense>
          </Layout>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );
}
