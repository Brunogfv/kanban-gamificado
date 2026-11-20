export const PRIORIDADES = [
  { valor: 'baixa', rotulo: 'Baixa', classes: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-600/20' },
  { valor: 'media', rotulo: 'Média', classes: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-600/20' },
  { valor: 'alta', rotulo: 'Alta', classes: 'bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300 ring-orange-600/20' },
  { valor: 'urgente', rotulo: 'Urgente', classes: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 ring-red-600/20' },
];

export function obterPrioridade(valor) {
  return PRIORIDADES.find((prioridade) => prioridade.valor === valor) ?? PRIORIDADES[1];
}
