import { IconeAgenda } from './Icones';

// Botão 📅 que abre o calendário do próprio celular/navegador.
// Truque: um <input type="date"> invisível fica por cima do botão.
//  - No celular, tocar nele já abre o calendário do sistema.
//  - No computador, o showPicker() abre o calendário ao clicar.
export function BotaoCalendario({ valor, aoEscolher }: {
  valor: string;                       // dia marcado ao abrir ("2026-12-19")
  aoEscolher: (data: string) => void;  // chamado com o dia escolhido
}) {
  return (
    <label className="botao-icone botao-calendario" title="Escolher dia no calendário">
      <IconeAgenda />
      <input
        type="date"
        value={valor}
        aria-label="Escolher dia no calendário"
        onChange={(e) => e.target.value && aoEscolher(e.target.value)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            // navegador antigo: o calendário abre sozinho ao tocar
          }
        }}
      />
    </label>
  );
}
