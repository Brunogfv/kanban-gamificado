import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { mensagemDeErro } from '../api/cliente';
import { useAuth } from '../hooks/useAuth';

export default function Login() {
  const { token, usuario, carregando, entrar } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (token && carregando) {
    return (
      <div className="grid min-h-screen place-items-center bg-indigo-600">
        <div className="flex items-center gap-3 text-sm font-medium text-indigo-100">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-300 border-t-white" />
          Carregando...
        </div>
      </div>
    );
  }

  if (token && usuario) return <Navigate to="/" replace />;

  async function aoEnviar(evento) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await entrar(email, senha);
      navigate('/', { replace: true });
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-white/15 text-lg font-bold backdrop-blur">
            KG
          </div>
          <h1 className="text-2xl font-bold">Kanban Gamificado</h1>
          <p className="mt-1 text-sm text-indigo-100">
            Organize suas tarefas e ganhe XP a cada conquista.
          </p>
        </div>

        <form
          onSubmit={aoEnviar}
          className="rounded-2xl bg-white p-6 shadow-xl shadow-indigo-900/20 sm:p-8"
        >
          <h2 className="text-lg font-semibold text-slate-900">Entrar</h2>
          <p className="mt-1 text-sm text-slate-500">Use seu e-mail e senha para acessar o quadro.</p>

          {erro && (
            <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>
          )}

          <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="email">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(evento) => setEmail(evento.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="senha">
            Senha
          </label>
          <input
            id="senha"
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          <button
            type="submit"
            disabled={enviando}
            className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {enviando ? 'Entrando...' : 'Entrar'}
          </button>

          <p className="mt-5 text-center text-sm text-slate-500">
            Ainda não tem conta?{' '}
            <Link to="/cadastro" className="font-semibold text-indigo-600 hover:text-indigo-700">
              Cadastre-se
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
