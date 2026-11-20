import { useQuery } from '@tanstack/react-query';
import { api } from '../api/cliente';

export function useResumoRelatorio() {
  return useQuery({
    queryKey: ['relatorios', 'resumo'],
    queryFn: async () => (await api.get('/relatorios/resumo')).data,
  });
}

export function useXpPorDia(dias) {
  return useQuery({
    queryKey: ['relatorios', 'xp-por-dia', dias],
    queryFn: async () =>
      (await api.get('/relatorios/xp-por-dia', { params: { dias } })).data,
  });
}

export function useAtividadesPorTipo(dias) {
  return useQuery({
    queryKey: ['relatorios', 'atividades-por-tipo', dias],
    queryFn: async () =>
      (await api.get('/relatorios/atividades-por-tipo', { params: { dias } })).data,
  });
}
