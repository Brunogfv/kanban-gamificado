export const STATUS_TAREFA = {
  a_fazer: { rotulo: 'A fazer', classes: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
  em_andamento: { rotulo: 'Em andamento', classes: 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' },
  concluida: { rotulo: 'Concluída', classes: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
};

export function obterStatus(valor) {
  return STATUS_TAREFA[valor] ?? STATUS_TAREFA.a_fazer;
}
