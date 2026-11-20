import { useState } from 'react';
import { mensagemDeErro } from '../../api/cliente';
import { useCriarEtiqueta, useEtiquetas } from '../../hooks/useEtiquetas';

export default function SeletorEtiquetas({ selecionadas, aoAlternar }) {
  const { data: etiquetas = [], isLoading } = useEtiquetas();
  const criar = useCriarEtiqueta();
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState('#6366F1');

  function criarEtiqueta() {
    if (!nome.trim()) return;

    criar.mutate(
      { nome: nome.trim(), cor },
      {
        onSuccess: (etiqueta) => {
          aoAlternar(etiqueta.id);
          setNome('');
          setCor('#6366F1');
        },
      }
    );
  }

  return (
    <div>
      {isLoading && <p className="text-xs text-slate-400">Carregando etiquetas...</p>}

      {!isLoading && etiquetas.length === 0 && (
        <p className="text-xs text-slate-400">Nenhuma etiqueta ainda. Crie a primeira abaixo.</p>
      )}

      <div className="flex flex-wrap gap-2">
        {etiquetas.map((etiqueta) => {
          const selecionada = selecionadas.includes(etiqueta.id);
          return (
            <button
              key={etiqueta.id}
              type="button"
              onClick={() => aoAlternar(etiqueta.id)}
              aria-pressed={selecionada}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                selecionada ? 'ring-2 ring-indigo-400' : 'ring-1 ring-transparent hover:ring-slate-200'
              }`}
              style={{
                color: etiqueta.cor,
                borderColor: `${etiqueta.cor}44`,
                backgroundColor: `${etiqueta.cor}14`,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: etiqueta.cor }} />
              {etiqueta.nome}
            </button>
          );
        })}
      </div>

      {criar.isError && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{mensagemDeErro(criar.error)}</p>
      )}

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div className="flex-1">
          <label htmlFor="nova-etiqueta-nome" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Nova etiqueta
          </label>
          <input
            id="nova-etiqueta-nome"
            type="text"
            maxLength={50}
            value={nome}
            onChange={(evento) => setNome(evento.target.value)}
            onKeyDown={(evento) => {
              if (evento.key === 'Enter') {
                evento.preventDefault();
                criarEtiqueta();
              }
            }}
            placeholder="Ex.: Faculdade"
            className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm text-slate-700 dark:text-slate-200 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <input
          type="color"
          value={cor}
          onChange={(evento) => setCor(evento.target.value)}
          aria-label="Cor da etiqueta"
          className="h-9 w-11 cursor-pointer rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5"
        />
        <button
          type="button"
          onClick={criarEtiqueta}
          disabled={!nome.trim() || criar.isPending}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-700"
        >
          {criar.isPending ? 'Criando...' : 'Criar'}
        </button>
      </div>
    </div>
  );
}
