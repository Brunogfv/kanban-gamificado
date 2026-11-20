import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/cliente';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const queryClient = useQueryClient();

  const { data: usuario, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { data } = await api.get('/auth/me');
      return data.usuario;
    },
    enabled: Boolean(token),
    retry: false,
  });

  function aplicarSessao(dados) {
    localStorage.setItem('token', dados.token);
    setToken(dados.token);
    queryClient.setQueryData(['me'], dados.usuario);
  }

  async function entrar(email, senha) {
    const { data } = await api.post('/auth/login', { email, senha });
    aplicarSessao(data);
    return data.usuario;
  }

  async function cadastrar(nome, email, senha) {
    const { data } = await api.post('/auth/cadastro', { nome, email, senha });
    aplicarSessao(data);
    return data.usuario;
  }

  function sair() {
    localStorage.removeItem('token');
    setToken(null);
    queryClient.clear();
  }

  const valor = {
    token,
    usuario: usuario ?? null,
    carregando: Boolean(token) && isLoading,
    entrar,
    cadastrar,
    sair,
  };

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
