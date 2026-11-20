import { useState } from 'react';
import { mensagemDeErro } from '../../api/cliente';
import { useAnotacoes, useCriarAnotacao, useExcluirAnotacao } from '../../hooks/useAnotacoes';
import { formatarDataHora } from '../../utils/formatadores';

const classeCampo =
  'mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';

export default function AbaAnotacoes({ tarefaId }) {
  const { data: anotacoes = [], isLoading, isError, error, refetch } = useAnotacoes(tarefaId);
  const criar = useCriarAnotacao(tarefaId);
  const excluir = useExcluirAnotacao(tarefaId);
  const [texto, setTexto] = useState('');
  const [itens, setItens] = useState([]);
  const [novoItem, setNovoItem] = useState('');

  function adicionarItem() {
    const valor = novoItem.trim();
    if (!valor) return;
    setItens((atuais) => [...atuais, valor]);
    setNovoItem('');
  }

  function aoEnviar(evento) {
    evento.preventDefault();
    if (!texto.trim()) return;

    criar.mutate(
      { texto: texto.trim(), checklist: itens.map((item) => ({ texto: item })) },
      {
        onSuccess: () => {
          setTexto('');
          setItens([]);
          setNovoItem('');
        },
      }
    );
  }

  function remover(id) {
    if (!window.confirm('Excluir esta anotação?')) return;
    excluir.mutate(id);
  }

  if (isLoading) {
    return <p className="text-sm text-slate-400">Carregando anotações...</p>;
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

  return (
    <div className="space-y-4">
      <form onSubmit={aoEnviar} className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4">
        {criar.isError && (
          <p className="rounded-lg bg-red-50 dark:bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {mensagemDeErro(criar.error)}
          </p>
        )}

        <div>
          <label htmlFor="anotacao-texto" className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Nova anotação
          </label>
          <textarea
            id="anotacao-texto"
            rows={3}
            maxLength={5000}
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            placeholder="Escreva uma observação sobre esta tarefa"
            className={classeCampo}
          />
        </div>

        <div>
          <label htmlFor="anotacao-item" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Checklist
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id="anotacao-item"
              type="text"
              maxLength={500}
              value={novoItem}
              onChange={(evento) => setNovoItem(evento.target.value)}
              placeholder="Novo item"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            <button
              type="button"
              onClick={adicionarItem}
              disabled={!novoItem.trim()}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 transition hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              Adicionar item
            </button>
          </div>

          {itens.length > 0 && (
            <ul className="mt-2 space-y-1">
              {itens.map((item, indice) => (
                <li
                  key={`${item}-${indice}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-700"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => setItens((atuais) => atuais.filter((_, posicao) => posicao !== indice))}
                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                    aria-label={`Remover item ${item}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!texto.trim() || criar.isPending}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {criar.isPending ? 'Salvando...' : 'Salvar anotação'}
          </button>
        </div>
      </form>

      {anotacoes.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 px-4 py-8 text-center text-sm text-slate-400">
          Nenhuma anotação ainda.
        </p>
      )}

      <div className="space-y-3">
        {anotacoes.map((anotacao) => (
          <article key={anotacao.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-200">{anotacao.texto}</p>
              <button
                type="button"
                onClick={() => remover(anotacao.id)}
                disabled={excluir.isPending}
                className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
              >
                Excluir
              </button>
            </div>

            {anotacao.checklist?.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                {anotacao.checklist.map((item, indice) => (
                  <li key={`${item.texto}-${indice}`} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className={item.feito ? 'text-emerald-500' : 'text-slate-300'}>
                      {item.feito ? '✓' : '○'}
                    </span>
                    <span className={item.feito ? 'line-through text-slate-400' : ''}>{item.texto}</span>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-3 text-[11px] text-slate-400">
              {formatarDataHora(anotacao.criadoEm)}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
