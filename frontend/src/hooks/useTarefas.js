import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api, mensagemDeErro } from '../api/cliente';
import { notificarGamificacao } from '../utils/notificarGamificacao';

const compararPosicao = (a, b) => a.posicao - b.posicao || a.id - b.id;

function moverNaLista(tarefas, tarefaId, status, posicao) {
  const movida = tarefas.find((tarefa) => tarefa.id === tarefaId);
  if (!movida) return tarefas;

  const destino = tarefas
    .filter((tarefa) => tarefa.status === status && tarefa.id !== tarefaId)
    .sort(compararPosicao);

  const indice = Math.max(0, Math.min(posicao, destino.length));
  destino.splice(indice, 0, { ...movida, status, posicao: indice });

  const mapa = new Map(
    destino.map((tarefa, posicaoAtual) => [tarefa.id, { ...tarefa, posicao: posicaoAtual }])
  );

  if (movida.status !== status) {
    const origem = tarefas
      .filter((tarefa) => tarefa.status === movida.status && tarefa.id !== tarefaId)
      .sort(compararPosicao);

    origem.forEach((tarefa, posicaoAtual) => {
      mapa.set(tarefa.id, { ...tarefa, posicao: posicaoAtual });
    });
  }

  return tarefas.map((tarefa) => mapa.get(tarefa.id) ?? tarefa);
}

function concluirNaLista(tarefas, tarefaId) {
  const concluidas = tarefas.filter(
    (tarefa) => tarefa.status === 'concluida' && tarefa.id !== tarefaId
  );
  const proxima = concluidas.length
    ? Math.max(...concluidas.map((tarefa) => tarefa.posicao)) + 1
    : 0;

  return tarefas.map((tarefa) =>
    tarefa.id === tarefaId
      ? { ...tarefa, status: 'concluida', posicao: proxima, concluidaEm: new Date().toISOString() }
      : tarefa
  );
}

export function useTarefas(parametros) {
  return useQuery({
    queryKey: ['tarefas', parametros],
    queryFn: async () => (await api.get('/tarefas', { params: parametros })).data,
    placeholderData: keepPreviousData,
  });
}

export function useTarefa(id) {
  return useQuery({
    queryKey: ['tarefa', id],
    queryFn: async () => (await api.get(`/tarefas/${id}`)).data,
    enabled: Boolean(id),
  });
}

export function useCriarTarefa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dados) => (await api.post('/tarefas', dados)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa'] });
      queryClient.invalidateQueries({ queryKey: ['relatorios'] });
      toast.success('Tarefa criada.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}

export function useEditarTarefa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, dados }) => (await api.patch(`/tarefas/${id}`, dados)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa'] });
      queryClient.invalidateQueries({ queryKey: ['relatorios'] });
      toast.success('Tarefa atualizada.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}

export function useExcluirTarefa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => (await api.delete(`/tarefas/${id}`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa'] });
      queryClient.invalidateQueries({ queryKey: ['anotacoes'] });
      queryClient.invalidateQueries({ queryKey: ['relatorios'] });
      toast.success('Tarefa excluída.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}

export function useMoverTarefa(parametros) {
  const queryClient = useQueryClient();
  const queryKey = ['tarefas', parametros];

  return useMutation({
    mutationFn: async ({ tarefa, status, posicao }) =>
      (await api.patch(`/tarefas/${tarefa.id}/mover`, { status, posicao })).data,
    onMutate: async ({ tarefa, status, posicao }) => {
      await queryClient.cancelQueries({ queryKey });
      const anterior = queryClient.getQueryData(queryKey);
      if (anterior) {
        queryClient.setQueryData(queryKey, moverNaLista(anterior, tarefa.id, status, posicao));
      }
      return { anterior };
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) queryClient.setQueryData(queryKey, contexto.anterior);
      toast.error(mensagemDeErro(erro));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
    },
  });
}

export function useArquivarTarefa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => (await api.post(`/tarefas/${id}/arquivar`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa'] });
      queryClient.invalidateQueries({ queryKey: ['relatorios'] });
      queryClient.invalidateQueries({ queryKey: ['historico'] });
      toast.success('Tarefa arquivada.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}

export function useDesarquivarTarefa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => (await api.post(`/tarefas/${id}/desarquivar`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa'] });
      queryClient.invalidateQueries({ queryKey: ['relatorios'] });
      queryClient.invalidateQueries({ queryKey: ['historico'] });
      toast.success('Tarefa desarquivada.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}

export function useArquivarConcluidas() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => (await api.post('/tarefas/arquivar-concluidas')).data,
    onSuccess: (dados) => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa'] });
      queryClient.invalidateQueries({ queryKey: ['relatorios'] });
      queryClient.invalidateQueries({ queryKey: ['historico'] });

      const total = dados?.total ?? 0;
      toast.success(
        total > 0 ? `${total} tarefa(s) arquivada(s).` : 'Nenhuma tarefa concluída para arquivar.'
      );
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}

export function useConcluirTarefa(parametros) {
  const queryClient = useQueryClient();
  const queryKey = ['tarefas', parametros];

  return useMutation({
    mutationFn: async ({ tarefa }) => (await api.post(`/tarefas/${tarefa.id}/concluir`)).data,
    onMutate: async ({ tarefa }) => {
      await queryClient.cancelQueries({ queryKey });
      const anterior = queryClient.getQueryData(queryKey);
      if (anterior) queryClient.setQueryData(queryKey, concluirNaLista(anterior, tarefa.id));
      return { anterior };
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) queryClient.setQueryData(queryKey, contexto.anterior);
      toast.error(mensagemDeErro(erro));
    },
    onSuccess: (dados) => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['tarefa'] });
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      queryClient.invalidateQueries({ queryKey: ['relatorios'] });
      notificarGamificacao(dados.gamificacao);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tarefas'] });
    },
  });
}

