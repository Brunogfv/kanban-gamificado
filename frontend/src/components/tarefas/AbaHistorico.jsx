import { mensagemDeErro } from '../../api/cliente';
import { useHistoricoTarefa } from '../../hooks/useHistorico';
import { formatarDataHora } from '../../utils/formatadores';
import { obterStatus } from '../../utils/status';

const ROTULOS = {
  criou: 'Criou a tarefa',
  editou: 'Editou a tarefa',
  moveu: 'Moveu a tarefa',
  concluiu: 'Concluiu a tarefa',
  excluiu: 'Excluiu a tarefa',
  arquivou: 'Arquivou a tarefa',
  desarquivou: 'Desarquivou a tarefa',
};

export default function AbaHistorico({ tarefaId }) {
  const { data: atividades = [], isLoading, isError, error, refetch } = useHistoricoTarefa(tarefaId);

  if (isLoading) {
    return <p className="text-sm text-slate-400">Carregando histórico...</p>;
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
        <p>{mensagemDeErro(error)}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-2 rounded-lg bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 ring-1 ring-red-200"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (atividades.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 px-4 py-8 text-center text-sm text-slate-400">
        Nenhuma atividade registrada ainda.
      </p>
    );
  }

  return (
    <ol className="space-y-3">
      {atividades.map((atividade) => {
        const statusAnterior = atividade.statusAnterior
          ? obterStatus(atividade.statusAnterior).rotulo
          : null;
        const statusNovo = atividade.statusNovo ? obterStatus(atividade.statusNovo).rotulo : null;

        return (
          <li key={atividade.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {ROTULOS[atividade.tipo] ?? atividade.tipo}
              </p>
              <span className="text-[11px] text-slate-400">
                {formatarDataHora(atividade.criadoEm)}
              </span>
            </div>

            {statusAnterior && statusNovo && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {statusAnterior} → {statusNovo}
              </p>
            )}

            {atividade.detalhes?.campos?.length > 0 && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Campos alterados: {atividade.detalhes.campos.join(', ')}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
