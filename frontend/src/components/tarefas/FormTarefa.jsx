import { useState } from 'react';
import { mensagemDeErro } from '../../api/cliente';
import { useEditarTarefa } from '../../hooks/useTarefas';
import { formatarDataHora, paraInputDatetime } from '../../utils/formatadores';
import { PRIORIDADES } from '../../utils/prioridades';
import BadgePrioridade from './BadgePrioridade';
import SeletorEtiquetas from './SeletorEtiquetas';

const classeCampo =
  'mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';

export default function FormTarefa({ tarefa }) {
  const editar = useEditarTarefa();
  const [titulo, setTitulo] = useState(tarefa.titulo);
  const [descricao, setDescricao] = useState(tarefa.descricao ?? '');
  const [prioridade, setPrioridade] = useState(tarefa.prioridade);
  const [prazo, setPrazo] = useState(paraInputDatetime(tarefa.prazo));
  const [etiquetaIds, setEtiquetaIds] = useState((tarefa.etiquetas ?? []).map((item) => item.id));

  const concluida = tarefa.status === 'concluida';
  const etiquetas = tarefa.etiquetas ?? [];

  function alternarEtiqueta(id) {
    setEtiquetaIds((atuais) =>
      atuais.includes(id) ? atuais.filter((item) => item !== id) : [...atuais, id]
    );
  }

  function aoEnviar(evento) {
    evento.preventDefault();

    editar.mutate({
      id: tarefa.id,
      dados: {
        titulo: titulo.trim(),
        descricao: descricao.trim() || null,
        prioridade,
        prazo: prazo ? new Date(prazo).toISOString() : null,
        etiquetaIds,
      },
    });
  }

  if (concluida) {
    return (
      <div className="space-y-5">
        <p className="rounded-lg bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
          Tarefa concluída: os detalhes são somente leitura.
        </p>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Título</p>
          <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">{tarefa.titulo}</p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Descrição</p>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-700 dark:text-slate-200">
            {tarefa.descricao || 'Sem descrição.'}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Prioridade</p>
            <div className="mt-1.5">
              <BadgePrioridade prioridade={tarefa.prioridade} />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Prazo</p>
            <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-200">
              {tarefa.prazo ? formatarDataHora(tarefa.prazo) : 'Sem prazo'}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Etiquetas</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {etiquetas.length === 0 && <span className="text-sm text-slate-400">Sem etiquetas</span>}
            {etiquetas.map((etiqueta) => (
              <span
                key={etiqueta.id}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
                style={{
                  color: etiqueta.cor,
                  borderColor: `${etiqueta.cor}44`,
                  backgroundColor: `${etiqueta.cor}14`,
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: etiqueta.cor }} />
                {etiqueta.nome}
              </span>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Criada em {formatarDataHora(tarefa.criadoEm)} · Atualizada em{' '}
          {formatarDataHora(tarefa.atualizadoEm)}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={aoEnviar} className="space-y-4">
      {editar.isError && (
        <p className="rounded-lg bg-red-50 dark:bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
          {mensagemDeErro(editar.error)}
        </p>
      )}

      <div>
        <label htmlFor="detalhe-titulo" className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Título
        </label>
        <input
          id="detalhe-titulo"
          type="text"
          required
          maxLength={150}
          value={titulo}
          onChange={(evento) => setTitulo(evento.target.value)}
          className={classeCampo}
        />
      </div>

      <div>
        <label htmlFor="detalhe-descricao" className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Descrição
        </label>
        <textarea
          id="detalhe-descricao"
          rows={4}
          maxLength={5000}
          value={descricao}
          onChange={(evento) => setDescricao(evento.target.value)}
          placeholder="Detalhes opcionais"
          className={classeCampo}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="detalhe-prioridade" className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Prioridade
          </label>
          <select
            id="detalhe-prioridade"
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
          <label htmlFor="detalhe-prazo" className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Prazo
          </label>
          <input
            id="detalhe-prazo"
            type="datetime-local"
            value={prazo}
            onChange={(evento) => setPrazo(evento.target.value)}
            className={classeCampo}
          />
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Etiquetas</p>
        <div className="mt-2">
          <SeletorEtiquetas selecionadas={etiquetaIds} aoAlternar={alternarEtiqueta} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
        <span className="text-xs text-slate-400">+{tarefa.xpRecompensa} XP ao concluir</span>
        <button
          type="submit"
          disabled={editar.isPending}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {editar.isPending ? 'Salvando...' : 'Salvar alterações'}
        </button>
      </div>
    </form>
  );
}
