import { useQuery } from '@tanstack/react-query';
import { api } from '../api/cliente';

export function usePerfilGamificacao() {
  return useQuery({
    queryKey: ['perfil'],
    queryFn: async () => (await api.get('/gamificacao/perfil')).data,
  });
}
