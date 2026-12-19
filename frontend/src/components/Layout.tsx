import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { IconeAgenda, IconeConfiguracoes, IconeFinancas, IconeSair, IconeServicos } from './Icones';

const MENU = [
  { para: '/', rotulo: 'Agenda', Icone: IconeAgenda },
  { para: '/financas', rotulo: 'Finanças', Icone: IconeFinancas },
  { para: '/servicos', rotulo: 'Serviços', Icone: IconeServicos },
  { para: '/configuracoes', rotulo: 'Ajustes', Icone: IconeConfiguracoes },
];

// Moldura das telas internas: menu embaixo no celular, na lateral no computador
export function Layout() {
  const { sessao, sair } = useAuth();

  return (
    <div className="layout">
      <nav className="menu" aria-label="Navegação principal">
        <div className="menu-marca">{sessao?.barbearia.nome}</div>
        {MENU.map(({ para, rotulo, Icone }) => (
          <NavLink key={para} to={para} end className="menu-item">
            <Icone />
            <span>{rotulo}</span>
          </NavLink>
        ))}
        <button type="button" className="menu-item menu-sair" onClick={sair}>
          <IconeSair />
          <span>Sair</span>
        </button>
      </nav>
      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  );
}
