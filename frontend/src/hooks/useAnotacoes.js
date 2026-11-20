import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api, mensagemDeErro } from '../api/cliente';

export function useAnotacoes(tarefaId) {
  return useQuery({
    queryKey: ['anotacoes', tarefaId],
    queryFn: async () => (await api.get(`/tarefas/${tarefaId}/anotacoes`)).data,
    enabled: Boolean(tarefaId),
  });
}

export function useCriarAnotacao(tarefaId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dados) => (await api.post(`/tarefas/${tarefaId}/anotacoes`, dados)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['anotacoes', tarefaId] });
      toast.success('Anotação criada.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}

export function useExcluirAnotacao(tarefaId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => (await api.delete(`/anotacoes/${id}`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['anotacoes', tarefaId] });
      toast.success('Anotação excluída.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}
