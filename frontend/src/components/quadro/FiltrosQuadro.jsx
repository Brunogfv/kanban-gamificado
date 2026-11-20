import { PRIORIDADES } from '../../utils/prioridades';

const classeCampo =
  'mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';

export default function FiltrosQuadro({
  busca,
  aoMudarBusca,
  prioridade,
  aoMudarPrioridade,
  etiquetaId,
  aoMudarEtiqueta,
  etiquetas,
  aoLimpar,
  temFiltros,
}) {
  return (
    <div className="grid gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
      <div>
        <label htmlFor="filtro-busca" className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Buscar por título
        </label>
        <input
          id="filtro-busca"
          type="search"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
          placeholder="Ex.: entregar trabalho"
          className={classeCampo}
        />
      </div>

      <div>
        <label htmlFor="filtro-prioridade" className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Prioridade
        </label>
        <select
          id="filtro-prioridade"
          value={prioridade}
          onChange={(evento) => aoMudarPrioridade(evento.target.value)}
          className={classeCampo}
        >
          <option value="">Todas</option>
          {PRIORIDADES.map((item) => (
            <option key={item.valor} value={item.valor}>
              {item.rotulo}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filtro-etiqueta" className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Etiqueta
        </label>
        <select
          id="filtro-etiqueta"
          value={etiquetaId}
          onChange={(evento) => aoMudarEtiqueta(evento.target.value)}
          className={classeCampo}
        >
          <option value="">Todas</option>
          {etiquetas.map((etiqueta) => (
            <option key={etiqueta.id} value={etiqueta.id}>
              {etiqueta.nome}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={aoLimpar}
        disabled={!temFiltros}
        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 transition hover:bg-slate-50 dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Limpar
      </button>
    </div>
  );
}
