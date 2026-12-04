import { useEffect, useState } from 'react';
import { mensagemDeErro } from '../../api/cliente';
import { useConfigQuadro, useSalvarConfig } from '../../hooks/useConfig';

const classeCampo =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

function FormConfig({ config, aoFechar }) {
  const salvar = useSalvarConfig();
  const [tema, setTema] = useState(config.tema);
  const [mostrarConcluidas, setMostrarConcluidas] = useState(config.mostrarConcluidas);
  const [ordenacaoPadrao, setOrdenacaoPadrao] = useState(config.ordenacaoPadrao);
  const [limiteWip, setLimiteWip] = useState(String(config.limiteWip));
  const [diasParaArquivar, setDiasParaArquivar] = useState(
    config.diasParaArquivar ? String(config.diasParaArquivar) : ''
  );

  function aoEnviar(evento) {
    evento.preventDefault();

    salvar.mutate(
      {
        tema,
        mostrarConcluidas,
        ordenacaoPadrao,
        limiteWip: Number(limiteWip),
        diasParaArquivar: diasParaArquivar ? Number(diasParaArquivar) : null,
      },
      { onSuccess: aoFechar }
    );
  }

  return (
    <form onSubmit={aoEnviar} className="mt-5 space-y-4">
      {salvar.isError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {mensagemDeErro(salvar.error)}
        </p>
      )}

      <div>
        <label htmlFor="config-tema" className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Tema
        </label>
        <select
          id="config-tema"
          value={tema}
          onChange={(evento) => setTema(evento.target.value)}
          className={classeCampo}
        >
          <option value="claro">Claro</option>
          <option value="escuro">Escuro</option>
        </select>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
        <input
          id="config-mostrar-concluidas"
          type="checkbox"
          checked={mostrarConcluidas}
          onChange={(evento) => setMostrarConcluidas(evento.target.checked)}
          className="h-4 w-4 accent-indigo-600"
        />
        Mostrar coluna Concluído
      </label>

      <div>
        <label
          htmlFor="config-ordenacao"
          className="text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Ordenação dos cartões
        </label>
        <select
          id="config-ordenacao"
          value={ordenacaoPadrao}
          onChange={(evento) => setOrdenacaoPadrao(evento.target.value)}
          className={classeCampo}
        >
          <option value="posicao">Posição manual</option>
          <option value="prazo">Prazo</option>
          <option value="prioridade">Prioridade</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="config-limite-wip"
          className="text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Limite WIP (Em andamento)
        </label>
        <input
          id="config-limite-wip"
          type="number"
          min={1}
          max={50}
          value={limiteWip}
          onChange={(evento) => setLimiteWip(evento.target.value)}
          className={classeCampo}
        />
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Aviso visual quando a coluna Em andamento ultrapassar o limite.
        </p>
      </div>

      <div>
        <label
          htmlFor="config-dias-arquivar"
          className="text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Arquivar concluídas após (dias)
        </label>
        <input
          id="config-dias-arquivar"
          type="number"
          min={1}
          max={365}
          value={diasParaArquivar}
          onChange={(evento) => setDiasParaArquivar(evento.target.value)}
          placeholder="Desativado"
          className={classeCampo}
        />
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Deixe vazio para desativar o arquivamento automático.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <button
          type="button"
          onClick={aoFechar}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={salvar.isPending}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {salvar.isPending ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
    </form>
  );
}

export default function ModalConfigQuadro({ aoFechar }) {
  const { data: config, isLoading, isError, error, refetch } = useConfigQuadro();

  useEffect(() => {
    function aoPressionar(evento) {
      if (evento.key === 'Escape') aoFechar();
    }

    window.addEventListener('keydown', aoPressionar);
    return () => window.removeEventListener('keydown', aoPressionar);
  }, [aoFechar]);

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={aoFechar}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="config-titulo"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900"
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="config-titulo" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Configurações do quadro
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Preferências salvas na sua conta.
            </p>
          </div>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="rounded-lg px-2 py-1 text-2xl leading-none text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            ×
          </button>
        </div>

        {isLoading && (
          <p className="mt-5 text-sm text-slate-400 dark:text-slate-500">Carregando...</p>
        )}

        {isError && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <p>{mensagemDeErro(error)}</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-2 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {config && <FormConfig config={config} aoFechar={aoFechar} />}
      </div>
    </div>
  );
}
