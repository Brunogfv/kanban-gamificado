import { mensagemDeErro } from '../api/cliente';
import BarraXP from '../components/gamificacao/BarraXP';
import GradeConquistas from '../components/gamificacao/GradeConquistas';
import { useAuth } from '../hooks/useAuth';
import { usePerfilGamificacao } from '../hooks/usePerfil';

function CartaoEstatistica({ rotulo, valor, destaque = 'text-slate-900 dark:text-slate-100' }) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{rotulo}</p>
      <p className={`mt-1 text-2xl font-bold ${destaque}`}>{valor}</p>
    </div>
  );
}

export default function Perfil() {
  const { usuario } = useAuth();
  const { data: perfil, isLoading, isError, error, refetch } = usePerfilGamificacao();

  if (isLoading) {
    return (
      <div className="grid place-items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-indigo-500" />
          Carregando perfil...
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-6 text-sm text-red-700 dark:text-red-300">
        <p>{mensagemDeErro(error)}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded-lg bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold text-red-700 dark:text-red-300 ring-1 ring-red-200 transition hover:bg-red-100"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!perfil) return null;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Perfil</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Nível, XP, sequência e conquistas de {usuario?.nome}.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <BarraXP usuario={perfil} />

        <div className="grid grid-cols-2 gap-3">
          <CartaoEstatistica
            rotulo="Sequência"
            valor={`${perfil.streakAtual} dia(s)`}
            destaque="text-orange-500 dark:text-orange-300"
          />
          <CartaoEstatistica rotulo="Melhor sequência" valor={`${perfil.melhorStreak} dia(s)`} />
          <CartaoEstatistica
            rotulo="Tarefas concluídas"
            valor={perfil.contadores.tarefasConcluidas}
          />
          <CartaoEstatistica
            rotulo="Urgentes concluídas"
            valor={perfil.contadores.urgentesConcluidas}
          />
        </div>
      </div>

      <GradeConquistas conquistas={perfil.conquistas} />
    </section>
  );
}
