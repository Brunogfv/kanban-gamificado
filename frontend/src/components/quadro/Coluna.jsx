import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import CartaoArrastavel from './CartaoArrastavel';

const COLUNAS = {
  a_fazer: { titulo: 'A fazer', cor: 'bg-slate-400' },
  em_andamento: { titulo: 'Em andamento', cor: 'bg-indigo-500' },
  concluida: { titulo: 'Concluído', cor: 'bg-emerald-500' },
};

export default function Coluna({ status, tarefas, limiteWip, aoAbrirTarefa }) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { status } });
  const dados = COLUNAS[status];
  const excedeuWip = status === 'em_andamento' && tarefas.length > limiteWip;

  return (
    <section
      ref={setNodeRef}
      data-coluna={status}
      className={`flex min-h-[24rem] min-w-[18rem] flex-1 flex-col rounded-2xl border transition-colors ${
        isOver ? 'border-indigo-300 bg-indigo-50/60' : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60'
      }`}
    >
      <header className="flex items-center justify-between gap-2 px-4 pt-4">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${dados.cor}`} />
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{dados.titulo}</h2>
        </div>
        <span className="rounded-full bg-white dark:bg-slate-900 px-2 py-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400 ring-1 ring-slate-200 dark:ring-slate-700">
          {tarefas.length}
        </span>
      </header>

      {status === 'em_andamento' && (
        <p
          className={`mx-4 mt-3 rounded-lg px-3 py-2 text-xs ${
            excedeuWip
              ? 'bg-amber-50 dark:bg-amber-500/10 font-medium text-amber-700 dark:text-amber-300 ring-1 ring-amber-200'
              : 'bg-white dark:bg-slate-900 text-slate-400 ring-1 ring-slate-200 dark:ring-slate-700'
          }`}
        >
          {excedeuWip
            ? `Limite WIP ultrapassado: ${tarefas.length} de ${limiteWip}`
            : `Limite WIP: ${tarefas.length} de ${limiteWip}`}
        </p>
      )}

      <SortableContext
        items={tarefas.map((tarefa) => `tarefa-${tarefa.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-1 flex-col gap-3 p-3">
          {tarefas.map((tarefa) => (
            <CartaoArrastavel key={tarefa.id} tarefa={tarefa} aoAbrirTarefa={aoAbrirTarefa} />
          ))}

          {tarefas.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 px-3 py-8 text-center text-xs text-slate-400">
              Nenhuma tarefa
            </p>
          )}
        </div>
      </SortableContext>
    </section>
  );
}
