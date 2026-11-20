export default function BarraXP({ usuario, compacta = false }) {
  const faixa = usuario.xpProximoNivel - usuario.xpNivelAtual;
  const progresso =
    faixa > 0
      ? Math.min(100, Math.max(0, ((usuario.xpTotal - usuario.xpNivelAtual) / faixa) * 100))
      : 100;

  if (compacta) {
    return (
      <div>
        <div className="mb-1 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center rounded-full bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 font-semibold text-indigo-700 dark:text-indigo-300">
            Nível {usuario.nivel}
          </span>
          <span>{usuario.xpTotal} XP</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="h-full rounded-full bg-indigo-500 transition-all"
            style={{ width: `${progresso}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Progresso</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">Nível {usuario.nivel}</p>
        </div>
        <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">{usuario.xpTotal} XP</p>
      </div>

      <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
          style={{ width: `${progresso}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
        <span>{usuario.xpNivelAtual} XP</span>
        <span>{usuario.xpProximoNivel} XP</span>
      </div>
    </div>
  );
}
