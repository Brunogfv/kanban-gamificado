import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import BarraXP from '../gamificacao/BarraXP';
import ModalConfigQuadro from '../quadro/ModalConfigQuadro';

const linkBase = 'rounded-lg px-3 py-2 text-sm font-medium transition-colors';

function classeLink({ isActive }) {
  return `${linkBase} ${
    isActive
      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
  }`;
}

export default function Header() {
  const { usuario, sair } = useAuth();
  const navigate = useNavigate();
  const [configAberto, setConfigAberto] = useState(false);

  if (!usuario) return null;

  function sairDaConta() {
    sair();
    navigate('/login', { replace: true });
  }

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-xs font-bold text-white">
              KG
            </span>
            <span className="text-base font-bold text-slate-900 dark:text-slate-100">
              Kanban Gamificado
            </span>
          </NavLink>

          <nav className="order-3 flex w-full items-center gap-1 sm:order-none sm:w-auto">
            <NavLink to="/" end className={classeLink}>
              Quadro
            </NavLink>
            <NavLink to="/perfil" className={classeLink}>
              Perfil
            </NavLink>
            <NavLink to="/relatorios" className={classeLink}>
              Relatórios
            </NavLink>
          </nav>

          <div className="order-2 w-full sm:order-none sm:w-auto sm:min-w-48">
            <BarraXP usuario={usuario} compacta />
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <span
              className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-600 dark:bg-orange-500/10 dark:text-orange-300"
              title="Sequência de dias com conclusões"
            >
              🔥 {usuario.streakAtual}
            </span>

            <span
              className="grid h-9 w-9 place-items-center rounded-full bg-slate-900 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
              title={usuario.nome}
            >
              {usuario.nome.charAt(0).toUpperCase()}
            </span>

            <button
              type="button"
              onClick={() => setConfigAberto(true)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              Ajustes
            </button>

            <button
              type="button"
              onClick={sairDaConta}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      {configAberto && <ModalConfigQuadro aoFechar={() => setConfigAberto(false)} />}
    </>
  );
}
