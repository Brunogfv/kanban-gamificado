import { useState } from 'react';
import { useConcluirTarefa, useCriarTarefa, useExcluirTarefa } from '../../hooks/useTarefas';
import { obterStatus } from '../../utils/status';
import BadgePrioridade from './BadgePrioridade';

function NoSubtarefa({ no, parametros, somenteLeitura }) {
  const concluir = useConcluirTarefa(parametros);
  const criar = useCriarTarefa();
  const excluir = useExcluirTarefa();
  const [mostrarForm, setMostrarForm] = useState(false);
  const [titulo, setTitulo] = useState('');

  const status = obterStatus(no.status);
  const concluida = no.status === 'concluida';
  const podeAdicionar = !somenteLeitura && !concluida && no.profundidade < 3;

  function adicionar(evento) {
    evento.preventDefault();
    const valor = titulo.trim();
    if (!valor) return;

    criar.mutate(
      { titulo: valor, prioridade: 'media', tarefaPaiId: no.id },
      {
        onSuccess: () => {
          setTitulo('');
          setMostrarForm(false);
        },
      }
    );
  }

  function remover() {
    if (!window.confirm('Excluir esta subtarefa e todas as subtarefas dela?')) return;
    excluir.mutate(no.id);
  }

  return (
    <div style={{ marginLeft: `${(no.profundidade - 2) * 18}px` }} className="space-y-2">
      <div
        data-subtarefa-id={no.id}
        className={`rounded-xl border p-3 ${
          concluida ? 'border-emerald-100 dark:border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-500/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
        }`}
      >
        <div className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={concluida}
            disabled={concluida || somenteLeitura || concluir.isPending}
            onChange={() => concluir.mutate({ tarefa: no })}
            aria-label={`Concluir ${no.titulo}`}
            className="mt-0.5 h-4 w-4 cursor-pointer accent-indigo-600 disabled:cursor-not-allowed"
          />

          <div className="min-w-0 flex-1">
            <p
              className={`truncate text-sm font-medium ${
                concluida ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-800 dark:text-slate-100'
              }`}
            >
              {no.titulo}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <BadgePrioridade prioridade={no.prioridade} />
              <span className={`rounded-full px-2 py-0.5 font-semibold ${status.classes}`}>
                {status.rotulo}
              </span>
              <span className="font-semibold text-indigo-500 dark:text-indigo-400">+{no.xpRecompensa} XP</span>
            </div>
          </div>

          {!somenteLeitura && (
            <button
              type="button"
              onClick={remover}
              disabled={excluir.isPending}
              className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
            >
              Excluir
            </button>
          )}
        </div>

        {podeAdicionar && (
          <div className="mt-2 pl-6">
            {!mostrarForm ? (
              <button
                type="button"
                onClick={() => setMostrarForm(true)}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
              >
                + Adicionar subtarefa
              </button>
            ) : (
              <form onSubmit={adicionar} className="flex items-center gap-2">
                <input
                  id={`nova-subtarefa-${no.id}`}
                  type="text"
                  autoFocus
                  maxLength={150}
                  value={titulo}
                  onChange={(evento) => setTitulo(evento.target.value)}
                  placeholder="Título da subtarefa"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="submit"
                  disabled={!titulo.trim() || criar.isPending}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {criar.isPending ? '...' : 'Adicionar'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMostrarForm(false);
                    setTitulo('');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  Cancelar
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {no.subtarefas?.length > 0 && (
        <div className="space-y-2 border-l border-slate-200 dark:border-slate-800 pl-3">
          {no.subtarefas.map((filho) => (
            <NoSubtarefa
              key={filho.id}
              no={filho}
              parametros={parametros}
              somenteLeitura={somenteLeitura}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ArvoreSubtarefas({ tarefa, parametros }) {
  const criar = useCriarTarefa();
  const [mostrarForm, setMostrarForm] = useState(false);
  const [titulo, setTitulo] = useState('');

  const somenteLeitura = tarefa.status === 'concluida';
  const progresso = tarefa.progresso;
  const subtarefas = tarefa.subtarefas ?? [];

  function adicionar(evento) {
    evento.preventDefault();
    const valor = titulo.trim();
    if (!valor) return;

    criar.mutate(
      { titulo: valor, prioridade: 'media', tarefaPaiId: tarefa.id },
      {
        onSuccess: () => {
          setTitulo('');
          setMostrarForm(false);
        },
      }
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Progresso das subtarefas</span>
          <span>
            {progresso?.subtarefasConcluidas ?? 0}/{progresso?.totalSubtarefas ?? 0}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-indigo-500 transition-all"
            style={{ width: `${progresso?.percentual ?? 0}%` }}
          />
        </div>
      </div>

      {!somenteLeitura && (
        <div>
          {!mostrarForm ? (
            <button
              type="button"
              onClick={() => setMostrarForm(true)}
              className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              + Adicionar subtarefa
            </button>
          ) : (
            <form onSubmit={adicionar} className="flex flex-wrap items-center gap-2">
              <input
                id="nova-subtarefa-raiz"
                type="text"
                autoFocus
                maxLength={150}
                value={titulo}
                onChange={(evento) => setTitulo(evento.target.value)}
                placeholder="Título da subtarefa"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="submit"
                disabled={!titulo.trim() || criar.isPending}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {criar.isPending ? 'Adicionando...' : 'Adicionar'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMostrarForm(false);
                  setTitulo('');
                }}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                Cancelar
              </button>
            </form>
          )}
        </div>
      )}

      {subtarefas.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 px-4 py-8 text-center text-sm text-slate-400">
          Nenhuma subtarefa ainda.
        </p>
      )}

      <div className="space-y-2">
        {subtarefas.map((no) => (
          <NoSubtarefa
            key={no.id}
            no={no}
            parametros={parametros}
            somenteLeitura={somenteLeitura}
          />
        ))}
      </div>
    </div>
  );
}
