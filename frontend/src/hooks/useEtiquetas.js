import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api, mensagemDeErro } from '../api/cliente';

export function useEtiquetas() {
  return useQuery({
    queryKey: ['etiquetas'],
    queryFn: async () => (await api.get('/etiquetas')).data,
    staleTime: 60_000,
  });
}

export function useCriarEtiqueta() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dados) => (await api.post('/etiquetas', dados)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['etiquetas'] });
      toast.success('Etiqueta criada.');
    },
    onError: (erro) => toast.error(mensagemDeErro(erro)),
  });
}
