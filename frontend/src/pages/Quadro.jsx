import { useCallback, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { mensagemDeErro } from '../api/cliente';
import Coluna from '../components/quadro/Coluna';
import FiltrosQuadro from '../components/quadro/FiltrosQuadro';
import CartaoTarefa from '../components/quadro/CartaoTarefa';
import ModalNovaTarefa from '../components/tarefas/ModalNovaTarefa';
import ModalTarefa from '../components/tarefas/ModalTarefa';
import { useConfigQuadro } from '../hooks/useConfig';
import { useDebounce } from '../hooks/useDebounce';
import { useEtiquetas } from '../hooks/useEtiquetas';
import { useAuth } from '../hooks/useAuth';
import {
  useArquivarConcluidas,
  useConcluirTarefa,
  useMoverTarefa,
  useTarefas,
} from '../hooks/useTarefas';

const STATUS = ['a_fazer', 'em_andamento', 'concluida'];
const LISTA_VAZIA = [];
const PESOS_PRIORIDADE = { urgente: 0, alta: 1, media: 2, baixa: 3 };

function compararTarefas(a, b, ordenacao) {
  if (ordenacao === 'prazo') {
    if (!a.prazo && !b.prazo) return a.posicao - b.posicao || a.id - b.id;
    if (!a.prazo) return 1;
    if (!b.prazo) return -1;
    return new Date(a.prazo) - new Date(b.prazo) || a.posicao - b.posicao || a.id - b.id;
  }

  if (ordenacao === 'prioridade') {
    return (
      PESOS_PRIORIDADE[a.prioridade] - PESOS_PRIORIDADE[b.prioridade] ||
      a.posicao - b.posicao ||
      a.id - b.id
    );
  }

  return a.posicao - b.posicao || a.id - b.id;
}

export default function Quadro() {
  const { usuario } = useAuth();
  const [busca, setBusca] = useState('');
  const [prioridade, setPrioridade] = useState('');
  const [etiquetaId, setEtiquetaId] = useState('');
  const [modalAberto, setModalAberto] = useState(false);
  const [tarefaAtiva, setTarefaAtiva] = useState(null);
  const [tarefaSelecionadaId, setTarefaSelecionadaId] = useState(null);
  const [verArquivadas, setVerArquivadas] = useState(false);
  const arrastouRef = useRef(false);

  const buscaDebounced = useDebounce(busca, 300);

  const parametros = useMemo(() => {
    const filtros = {};
    if (buscaDebounced.trim()) filtros.busca = buscaDebounced.trim();
    if (prioridade) filtros.prioridade = prioridade;
    if (etiquetaId) filtros.etiquetaId = Number(etiquetaId);
    if (verArquivadas) filtros.arquivadas = true;
    return filtros;
  }, [buscaDebounced, prioridade, etiquetaId, verArquivadas]);

  const tarefasQuery = useTarefas(parametros);
  const tarefas = tarefasQuery.data ?? LISTA_VAZIA;
  const etiquetasQuery = useEtiquetas();
  const etiquetas = etiquetasQuery.data ?? LISTA_VAZIA;
  const configQuery = useConfigQuadro();
  const limiteWip = configQuery.data?.limiteWip ?? 5;
  const mostrarConcluidas = configQuery.data?.mostrarConcluidas ?? true;
  const ordenacaoPadrao = configQuery.data?.ordenacaoPadrao ?? 'posicao';

  const mover = useMoverTarefa(parametros);
  const concluir = useConcluirTarefa(parametros);
  const arquivarConcluidas = useArquivarConcluidas();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const porStatus = useMemo(() => {
    const grupos = { a_fazer: [], em_andamento: [], concluida: [] };

    for (const tarefa of tarefas) {
      if (grupos[tarefa.status]) grupos[tarefa.status].push(tarefa);
    }

    for (const lista of Object.values(grupos)) {
      lista.sort((a, b) => compararTarefas(a, b, ordenacaoPadrao));
    }

    return grupos;
  }, [tarefas, ordenacaoPadrao]);

  const colunasVisiveis = verArquivadas
    ? ['concluida']
    : STATUS.filter((status) => status !== 'concluida' || mostrarConcluidas);

  const temFiltros = Boolean(busca || prioridade || etiquetaId);
  const fecharModal = useCallback(() => setModalAberto(false), []);
  const fecharTarefa = useCallback(() => setTarefaSelecionadaId(null), []);

  function limparFiltros() {
    setBusca('');
    setPrioridade('');
    setEtiquetaId('');
  }

  function abrirTarefa(tarefa) {
    if (arrastouRef.current) return;
    setTarefaSelecionadaId(tarefa.id);
  }

  function aoIniciarArrasto(evento) {
    arrastouRef.current = true;
    setTarefaAtiva(evento.active.data.current?.tarefa ?? null);
  }

  function liberarCliqueAposArrasto() {
    window.setTimeout(() => {
      arrastouRef.current = false;
    }, 0);
  }

  function aoCancelarArrasto() {
    setTarefaAtiva(null);
    liberarCliqueAposArrasto();
  }

  function aoTerminarArrasto(evento) {
    const { active, over } = evento;
    setTarefaAtiva(null);
    liberarCliqueAposArrasto();

    if (!over || over.id === active.id) return;

    const tarefa = active.data.current?.tarefa;
    if (!tarefa) return;

    const sobreTarefa = over.data.current?.tarefa ?? null;
    const destino = sobreTarefa?.status ?? (STATUS.includes(over.id) ? over.id : null);
    if (!destino) return;

    if (destino === 'concluida') {
      concluir.mutate({ tarefa });
      return;
    }

    const listaDestino = porStatus[destino] ?? [];
    const indiceSobre = sobreTarefa
      ? listaDestino.findIndex((item) => item.id === sobreTarefa.id)
      : -1;
    const posicao =
      indiceSobre >= 0 ? indiceSobre : listaDestino.filter((item) => item.id !== tarefa.id).length;

    mover.mutate({ tarefa, status: destino, posicao });
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Seu quadro</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Olá, {usuario.nome}. Arraste os cartões para organizar seu dia.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => arquivarConcluidas.mutate()}
            disabled={arquivarConcluidas.isPending || verArquivadas}
            className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {arquivarConcluidas.isPending ? 'Arquivando...' : 'Arquivar concluídas'}
          </button>
          <button
            type="button"
            onClick={() => setVerArquivadas((atual) => !atual)}
            className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
              verArquivadas
                ? 'bg-slate-900 text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900'
                : 'border border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {verArquivadas ? 'Voltar ao quadro' : 'Ver arquivadas'}
          </button>
          <button
            type="button"
            onClick={() => setModalAberto(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            + Nova tarefa
          </button>
        </div>
      </div>

      {verArquivadas && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Exibindo tarefas arquivadas. Elas não aparecem no quadro ativo e podem ser desarquivadas
          no modal.
        </p>
      )}

      <FiltrosQuadro
        busca={busca}
        aoMudarBusca={setBusca}
        prioridade={prioridade}
        aoMudarPrioridade={setPrioridade}
        etiquetaId={etiquetaId}
        aoMudarEtiqueta={setEtiquetaId}
        etiquetas={etiquetas}
        aoLimpar={limparFiltros}
        temFiltros={temFiltros}
      />

      {tarefasQuery.isLoading && (
        <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white p-12 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500 dark:border-slate-700" />
            Carregando tarefas...
          </div>
        </div>
      )}

      {tarefasQuery.isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <p>{mensagemDeErro(tarefasQuery.error)}</p>
          <button
            type="button"
            onClick={() => tarefasQuery.refetch()}
            className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-100 dark:bg-slate-900 dark:ring-red-500/30 dark:hover:bg-slate-800"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {!tarefasQuery.isLoading && !tarefasQuery.isError && (
        <>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={aoIniciarArrasto}
            onDragEnd={aoTerminarArrasto}
            onDragCancel={aoCancelarArrasto}
          >
            <div className="flex gap-4 overflow-x-auto pb-2">
              {colunasVisiveis.map((status) => (
                <Coluna
                  key={status}
                  status={status}
                  tarefas={porStatus[status]}
                  limiteWip={limiteWip}
                  aoAbrirTarefa={abrirTarefa}
                />
              ))}
            </div>

            <DragOverlay>
              {tarefaAtiva ? <CartaoTarefa tarefa={tarefaAtiva} arrastando /> : null}
            </DragOverlay>
          </DndContext>

          {tarefas.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              {verArquivadas
                ? 'Nenhuma tarefa arquivada.'
                : temFiltros
                  ? 'Nenhuma tarefa encontrada com esses filtros.'
                  : 'Você ainda não tem tarefas. Crie a primeira!'}
            </p>
          )}
        </>
      )}

      <ModalNovaTarefa aberto={modalAberto} aoFechar={fecharModal} />

      {tarefaSelecionadaId && (
        <ModalTarefa
          key={tarefaSelecionadaId}
          tarefaId={tarefaSelecionadaId}
          parametros={parametros}
          aoFechar={fecharTarefa}
        />
      )}
    </section>
  );
}

