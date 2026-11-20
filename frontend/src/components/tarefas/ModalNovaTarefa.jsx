import { useEffect, useState } from 'react';
import { mensagemDeErro } from '../../api/cliente';
import { useCriarTarefa } from '../../hooks/useTarefas';
import { PRIORIDADES } from '../../utils/prioridades';

const classeCampo =
  'mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';

export default function ModalNovaTarefa({ aberto, aoFechar }) {
  const criar = useCriarTarefa();
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [prioridade, setPrioridade] = useState('media');
  const [prazo, setPrazo] = useState('');

  function limparCampos() {
    setTitulo('');
    setDescricao('');
    setPrioridade('media');
    setPrazo('');
    criar.reset();
  }

  function fechar() {
    limparCampos();
    aoFechar();
  }

  useEffect(() => {
    if (!aberto) return undefined;

    function aoPressionar(evento) {
      if (evento.key !== 'Escape') return;
      setTitulo('');
      setDescricao('');
      setPrioridade('media');
      setPrazo('');
      criar.reset();
      aoFechar();
    }

    window.addEventListener('keydown', aoPressionar);
    return () => window.removeEventListener('keydown', aoPressionar);
  }, [aberto, aoFechar, criar]);

  if (!aberto) return null;

  function aoEnviar(evento) {
    evento.preventDefault();

    criar.mutate(
      {
        titulo: titulo.trim(),
        descricao: descricao.trim() || null,
        prioridade,
        prazo: prazo ? new Date(prazo).toISOString() : null,
      },
      { onSuccess: fechar }
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={fechar}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-nova-tarefa"
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="titulo-modal-nova-tarefa" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Nova tarefa
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              A tarefa entra em A fazer. Depois você pode arrastá-la.
            </p>
          </div>
          <button
            type="button"
            onClick={fechar}
            className="rounded-lg px-2 py-1 text-xl leading-none text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-300"
            aria-label="Fechar"
          >
            ×
          </button>
        </div>

        {criar.isError && (
          <p className="mt-4 rounded-lg bg-red-50 dark:bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            {mensagemDeErro(criar.error)}
          </p>
        )}

        <form onSubmit={aoEnviar}>
          <label htmlFor="titulo" className="mt-5 block text-sm font-medium text-slate-700 dark:text-slate-200">
            Título
          </label>
          <input
            id="titulo"
            type="text"
            required
            maxLength={150}
            autoFocus
            value={titulo}
            onChange={(evento) => setTitulo(evento.target.value)}
            placeholder="Ex.: Entregar o trabalho"
            className={classeCampo}
          />

          <label htmlFor="descricao" className="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-200">
            Descrição
          </label>
          <textarea
            id="descricao"
            rows={3}
            maxLength={5000}
            value={descricao}
            onChange={(evento) => setDescricao(evento.target.value)}
            placeholder="Detalhes opcionais"
            className={classeCampo}
          />

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prioridade" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Prioridade
              </label>
              <select
                id="prioridade"
                value={prioridade}
                onChange={(evento) => setPrioridade(evento.target.value)}
                className={classeCampo}
              >
                {PRIORIDADES.map((item) => (
                  <option key={item.valor} value={item.valor}>
                    {item.rotulo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prazo" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Prazo
              </label>
              <input
                id="prazo"
                type="datetime-local"
                value={prazo}
                onChange={(evento) => setPrazo(evento.target.value)}
                className={classeCampo}
              />
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={fechar}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 transition hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={criar.isPending}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {criar.isPending ? 'Criando...' : 'Criar tarefa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
