import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { IconeCoroa, IconeVoltar } from './Icones';

// Barra de cima de TODAS as telas internas (fica presa no topo ao rolar):
//   [seta de voltar]  ♛ NOME DA BARBEARIA          [botões da tela]
//                     Título da tela
// - voltarPara: se vier, mostra a seta (telas de formulário)
// - acoes: botões do lado direito (ex.: Imprimir)
export function BarraTopo({ titulo, voltarPara, acoes }: {
  titulo: string;
  voltarPara?: string;
  acoes?: ReactNode;
}) {
  const { sessao } = useAuth();

  return (
    <header className="barra-topo">
      {voltarPara && (
        <Link to={voltarPara} className="botao-icone" aria-label="Voltar">
          <IconeVoltar />
        </Link>
      )}
      <div className="barra-topo-textos">
        <span className="barra-topo-marca">
          <IconeCoroa />
          {sessao?.barbearia.nome}
        </span>
        <h1>{titulo}</h1>
      </div>
      {acoes && <div className="barra-topo-acoes">{acoes}</div>}
    </header>
  );
}