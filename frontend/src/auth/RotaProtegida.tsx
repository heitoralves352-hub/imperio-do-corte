import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';

// Só deixa passar quem está logado; os outros vão para o login
export function RotaProtegida() {
  const { sessao, carregando } = useAuth();

  if (carregando) return <div className="tela-carregando">Carregando…</div>;
  if (!sessao) return <Navigate to="/login" replace />;
  return <Outlet />;
}
