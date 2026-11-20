import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (resposta) => resposta,
  (erro) => {
    const ehLogin = erro.config?.url?.includes('/auth/login');
    if (erro.response?.status === 401 && !ehLogin) {
      localStorage.removeItem('token');
      window.location.assign('/login');
    }
    return Promise.reject(erro);
  }
);

export const mensagemDeErro = (erro) =>
  erro.response?.data?.erro?.mensagem ?? 'Não foi possível concluir a operação.';
