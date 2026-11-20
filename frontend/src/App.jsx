import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import Layout from './components/layout/Layout';
import RotaProtegida from './components/layout/RotaProtegida';
import Cadastro from './pages/Cadastro';
import Login from './pages/Login';
import Perfil from './pages/Perfil';
import Quadro from './pages/Quadro';

const Relatorios = lazy(() => import('./pages/Relatorios'));

function CarregandoPagina() {
  return (
    <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white p-12 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500 dark:border-slate-700" />
        Carregando...
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/cadastro" element={<Cadastro />} />
      <Route
        element={
          <RotaProtegida>
            <Layout>
              <Outlet />
            </Layout>
          </RotaProtegida>
        }
      >
        <Route path="/" element={<Quadro />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route
          path="/relatorios"
          element={
            <Suspense fallback={<CarregandoPagina />}>
              <Relatorios />
            </Suspense>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
