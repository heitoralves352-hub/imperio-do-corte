import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RotaProtegida } from './auth/RotaProtegida';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { EmBreve } from './pages/EmBreve';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Rota pública */}
          <Route path="/login" element={<Login />} />

          {/* Rotas privadas: só com login, e com o menu */}
          <Route element={<RotaProtegida />}>
            <Route element={<Layout />}>
              <Route path="/" element={<EmBreve titulo="Agenda do dia" etapa="etapa 4" />} />
              <Route path="/semana" element={<EmBreve titulo="Semana" etapa="etapa 6" />} />
              <Route path="/financas" element={<EmBreve titulo="Finanças" etapa="etapa 7" />} />
              <Route path="/servicos" element={<EmBreve titulo="Serviços e preços" etapa="etapa 5" />} />
            </Route>
          </Route>

          {/* Qualquer outro endereço volta para o início */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
