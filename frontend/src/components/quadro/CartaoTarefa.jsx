import BadgePrioridade from '../tarefas/BadgePrioridade';
import { estaAtrasada, formatarData } from '../../utils/formatadores';

export default function CartaoTarefa({ tarefa, arrastando = false }) {
  const etiquetas = tarefa.etiquetas ?? [];
  const progresso = tarefa.progresso;
  const atrasada = estaAtrasada(tarefa);
  const concluida = tarefa.status === 'concluida';

  return (
    <article
      className={`rounded-xl border bg-white dark:bg-slate-900 p-3.5 shadow-sm transition ${
        arrastando
          ? 'rotate-1 border-indigo-300 shadow-xl ring-2 ring-indigo-200'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-md'
      } ${concluida ? 'opacity-80' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">{tarefa.titulo}</h3>
        <BadgePrioridade prioridade={tarefa.prioridade} />
      </div>

      {etiquetas.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {etiquetas.slice(0, 3).map((etiqueta) => (
            <span
              key={etiqueta.id}
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
              style={{
                color: etiqueta.cor,
                borderColor: `${etiqueta.cor}33`,
                backgroundColor: `${etiqueta.cor}14`,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: etiqueta.cor }} />
              {etiqueta.nome}
            </span>
          ))}
          {etiquetas.length > 3 && (
            <span className="self-center text-[11px] text-slate-400">+{etiquetas.length - 3}</span>
          )}
        </div>
      )}

      {progresso?.totalSubtarefas > 0 && (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Subtarefas</span>
            <span>
              {progresso.subtarefasConcluidas}/{progresso.totalSubtarefas}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-400 transition-all"
              style={{ width: `${progresso.percentual ?? 0}%` }}
            />
          </div>
        </div>
      )}

      {tarefa.arquivadaEm && (
        <p className="mt-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          Arquivada
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
        <span className={atrasada ? 'font-semibold text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}>
          {tarefa.prazo
            ? `${atrasada ? 'Atrasada: ' : ''}${formatarData(tarefa.prazo)}`
            : 'Sem prazo'}
        </span>
        <span className="font-semibold text-indigo-600 dark:text-indigo-400">+{tarefa.xpRecompensa} XP</span>
      </div>
    </article>
  );
}
