import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api, mensagemDeErro } from '../api/cliente';

export function useConfigQuadro() {
  return useQuery({
    queryKey: ['config'],
    queryFn: async () => (await api.get('/config/quadro')).data,
    staleTime: 60_000,
  });
}

export function useSalvarConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dados) => (await api.put('/config/quadro', dados)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['config'] });
      toast.success('Configurações salvas.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}
