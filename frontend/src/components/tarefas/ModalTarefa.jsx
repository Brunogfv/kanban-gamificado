import { useEffect, useState } from 'react';
import { mensagemDeErro } from '../../api/cliente';
import {
  useArquivarTarefa,
  useConcluirTarefa,
  useDesarquivarTarefa,
  useTarefa,
} from '../../hooks/useTarefas';
import { obterStatus } from '../../utils/status';
import AbaAnotacoes from './AbaAnotacoes';
import AbaHistorico from './AbaHistorico';
import ArvoreSubtarefas from './ArvoreSubtarefas';
import BadgePrioridade from './BadgePrioridade';
import FormTarefa from './FormTarefa';

const ABAS = [
  { id: 'detalhes', rotulo: 'Detalhes' },
  { id: 'subtarefas', rotulo: 'Subtarefas' },
  { id: 'anotacoes', rotulo: 'Anotações' },
  { id: 'historico', rotulo: 'Histórico' },
];

export default function ModalTarefa({ tarefaId, parametros, aoFechar }) {
  const { data: tarefa, isLoading, isError, error, refetch } = useTarefa(tarefaId);
  const concluir = useConcluirTarefa(parametros);
  const arquivar = useArquivarTarefa();
  const desarquivar = useDesarquivarTarefa();
  const [aba, setAba] = useState('detalhes');

  useEffect(() => {
    function aoPressionar(evento) {
      if (evento.key === 'Escape') aoFechar();
    }

    window.addEventListener('keydown', aoPressionar);
    return () => window.removeEventListener('keydown', aoPressionar);
  }, [aoFechar]);

  if (!tarefaId) return null;

  const status = tarefa ? obterStatus(tarefa.status) : null;

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={aoFechar}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-tarefa"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 px-5 py-4">
          {tarefa ? (
            <div className="min-w-0">
              <h2
                id="titulo-modal-tarefa"
                className="truncate text-lg font-semibold text-slate-900 dark:text-slate-100"
                title={tarefa.titulo}
              >
                {tarefa.titulo}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {status && (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.classes}`}>
                    {status.rotulo}
                  </span>
                )}
                <BadgePrioridade prioridade={tarefa.prioridade} />
                <span className="text-[11px] font-semibold text-indigo-500 dark:text-indigo-400">
                  +{tarefa.xpRecompensa} XP
                </span>
              </div>
            </div>
          ) : (
            <div>
              <h2 id="titulo-modal-tarefa" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {isError ? 'Erro ao carregar' : 'Carregando tarefa...'}
              </h2>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-2">
            {tarefa && tarefa.status !== 'concluida' && (
              <button
                type="button"
                onClick={() => concluir.mutate({ tarefa })}
                disabled={concluir.isPending}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {concluir.isPending ? 'Concluindo...' : 'Concluir tarefa'}
              </button>
            )}
            {tarefa && tarefa.status === 'concluida' && !tarefa.arquivadaEm && (
              <button
                type="button"
                onClick={() => arquivar.mutate(tarefa.id)}
                disabled={arquivar.isPending}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {arquivar.isPending ? 'Arquivando...' : 'Arquivar'}
              </button>
            )}
            {tarefa && tarefa.arquivadaEm && (
              <button
                type="button"
                onClick={() => desarquivar.mutate(tarefa.id)}
                disabled={desarquivar.isPending}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {desarquivar.isPending ? 'Desarquivando...' : 'Desarquivar'}
              </button>
            )}
            <button
              type="button"
              onClick={aoFechar}
              aria-label="Fechar"
              className="rounded-lg px-2 py-1 text-2xl leading-none text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-300"
            >
              ×
            </button>
          </div>
        </header>

        {isLoading && (
          <div className="grid flex-1 place-items-center p-10">
            <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-indigo-500" />
              Carregando...
            </div>
          </div>
        )}

        {isError && (
          <div className="p-6">
            <div className="rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
              <p>{mensagemDeErro(error)}</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-3 rounded-lg bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 ring-1 ring-red-200"
              >
                Tentar novamente
              </button>
            </div>
          </div>
        )}

        {tarefa && (
          <>
            <nav className="flex gap-1 overflow-x-auto border-b border-slate-100 dark:border-slate-800 px-3 py-2">
              {ABAS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAba(item.id)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    aba === item.id
                      ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800'
                  }`}
                >
                  {item.rotulo}
                </button>
              ))}
            </nav>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              {aba === 'detalhes' && <FormTarefa tarefa={tarefa} />}
              {aba === 'subtarefas' && (
                <ArvoreSubtarefas tarefa={tarefa} parametros={parametros} />
              )}
              {aba === 'anotacoes' && <AbaAnotacoes tarefaId={tarefa.id} />}
              {aba === 'historico' && <AbaHistorico tarefaId={tarefa.id} />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
