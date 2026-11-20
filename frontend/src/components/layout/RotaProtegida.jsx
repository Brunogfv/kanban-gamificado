import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export default function RotaProtegida({ children }) {
  const { token, usuario, carregando } = useAuth();

  if (!token) return <Navigate to="/login" replace />;

  if (carregando) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500" />
          Carregando...
        </div>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  return children;
}
