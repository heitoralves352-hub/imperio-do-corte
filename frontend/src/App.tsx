import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RotaProtegida } from './auth/RotaProtegida';
import { AvisoProvider } from './components/AvisoProvider';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Agenda } from './pages/Agenda';
import { AgendamentoForm } from './pages/AgendamentoForm';
import { Concluir } from './pages/Concluir';
import { Servicos } from './pages/Servicos';
import { Configuracoes } from './pages/Configuracoes';
import { Financas } from './pages/Financas';

export default function App() {
  return (
    <AuthProvider>
      <AvisoProvider>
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
              {/* A Semana agora fica dentro da Agenda; o endereço antigo continua valendo */}
              <Route path="/semana" element={<Navigate to="/?visao=semana" replace />} />
              <Route path="/financas" element={<Financas />} />
              <Route path="/servicos" element={<Servicos />} />
              <Route path="/configuracoes" element={<Configuracoes />} />
            </Route>
          </Route>

          {/* Qualquer outro endereço volta para o início */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </AvisoProvider>
    </AuthProvider>
  );
}
