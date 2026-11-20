import { useEffect } from 'react';
import { useConfigQuadro } from '../../hooks/useConfig';
import Header from './Header';

export default function Layout({ children }) {
  const { data: config } = useConfigQuadro();
  const tema = config?.tema ?? 'claro';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', tema === 'escuro');
    return () => document.documentElement.classList.remove('dark');
  }, [tema]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
