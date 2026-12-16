import { Link } from 'react-router-dom';
import { IconeVoltar } from './Icones';

// Barra de cima das telas de formulário: seta para voltar e título
export function Cabecalho({ titulo, voltarPara }: { titulo: string; voltarPara: string }) {
  return (
    <header className="tela-form-topo">
      <Link to={voltarPara} className="botao-icone" aria-label="Voltar para a agenda">
        <IconeVoltar />
      </Link>
      <h1>{titulo}</h1>
    </header>
  );
}