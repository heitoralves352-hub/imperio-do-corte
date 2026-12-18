import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RotaProtegida } from './auth/RotaProtegida';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { EmBreve } from './pages/EmBreve';
import { Agenda } from './pages/Agenda';
import { AgendamentoForm } from './pages/AgendamentoForm';
import { Concluir } from './pages/Concluir';
import { Servicos } from './pages/Servicos';
import { Semana } from './pages/Semana';
import { Financas } from './pages/Financas';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Rota pública */}
          <Route path="/login" element={<Login />} />

          {/* Rotas privadas: só com login, e com o menu */}
          <Route element={<RotaProtegida />}>
          {/* Telas de formulário: tela cheia, sem o menu, com seta para voltar */}
            <Route path="/agendamento/novo" element={<AgendamentoForm />} />
            <Route path="/agendamento/:id" element={<AgendamentoForm key="editar" />} />
            <Route path="/agendamento/:id/concluir" element={<Concluir />} />
            <Route element={<Layout />}>
              <Route path="/" element={<Agenda />} />
              <Route path="/semana" element={<Semana />} />
              <Route path="/financas" element={<Financas />} />
              <Route path="/servicos" element={<Servicos />} />
            </Route>
          </Route>

          {/* Qualquer outro endereço volta para o início */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
