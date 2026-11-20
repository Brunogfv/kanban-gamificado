import { formatarData } from '../../utils/formatadores';

export default function GradeConquistas({ conquistas }) {
  const desbloqueadas = conquistas.filter((conquista) => conquista.desbloqueada).length;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Conquistas</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cumpra os critérios para desbloquear bônus de XP.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
          {desbloqueadas} de {conquistas.length}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {conquistas.map((conquista) => (
          <article
            key={conquista.codigo}
            className={`rounded-2xl border p-4 transition ${
              conquista.desbloqueada
                ? 'border-indigo-200 bg-white dark:bg-slate-900 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-2xl ${
                  conquista.desbloqueada ? 'bg-indigo-50 dark:bg-indigo-500/15' : 'bg-slate-100 dark:bg-slate-800 opacity-60 grayscale'
                }`}
              >
                {conquista.icone}
              </span>

              <div className="min-w-0">
                <h3
                  className={`text-sm font-semibold ${
                    conquista.desbloqueada ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {conquista.nome}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{conquista.descricao}</p>
                <p
                  className={`mt-2 text-xs font-semibold ${
                    conquista.desbloqueada ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
                  }`}
                >
                  +{conquista.xpBonus} XP
                </p>

                {conquista.desbloqueada ? (
                  <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    Desbloqueada em {formatarData(conquista.desbloqueadaEm)}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-400">Bloqueada</p>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
