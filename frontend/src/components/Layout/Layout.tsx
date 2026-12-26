import { ReactNode } from 'react';
import { useRouterState } from '@tanstack/react-router';
import Header from '@/components/Header/Header';
import Footer from '@/components/Footer/Footer';

interface Props {
  children: ReactNode;
}

export default function Layout({ children }: Props) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isBoardRoute = pathname.startsWith('/board/');

  if (isBoardRoute) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--bg)]">
        <main className="flex-1">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <Header />
      <main className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
