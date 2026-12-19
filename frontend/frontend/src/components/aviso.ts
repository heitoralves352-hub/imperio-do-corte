import { createContext, useContext } from 'react';

// "Canal" para qualquer tela mostrar um aviso rápido (ex.: "Agendado ✓").
// Quem desenha o aviso é o AvisoProvider; as telas só chamam avisar().
export const AvisoContext = createContext<(texto: string) => void>(() => {});

export function useAviso() {
  return useContext(AvisoContext);
}
