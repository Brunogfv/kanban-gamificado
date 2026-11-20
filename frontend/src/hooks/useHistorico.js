import { useQuery } from '@tanstack/react-query';
import { api } from '../api/cliente';

export function useHistoricoTarefa(tarefaId) {
  return useQuery({
    queryKey: ['historico', tarefaId],
    queryFn: async () =>
      (
        await api.get('/historico', {
          params: { tarefaId, limite: 50 },
        })
      ).data,
    enabled: Boolean(tarefaId),
  });
}
