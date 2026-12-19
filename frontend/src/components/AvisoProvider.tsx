import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AvisoContext } from './aviso';
import { IconeCheck } from './Icones';

// Mostra o aviso embaixo da tela por 3 segundos.
// Fica em volta do app inteiro (no App.tsx), por isso o aviso continua
// aparecendo mesmo quando a tela troca (ex.: do formulário para a Agenda).
export function AvisoProvider({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null);
  const temporizador = useRef<number | undefined>(undefined);

  const avisar = useCallback((texto: string) => {
    window.clearTimeout(temporizador.current); // um aviso novo substitui o anterior
    setAviso({ texto, id: Date.now() });
    temporizador.current = window.setTimeout(() => setAviso(null), 3000);
  }, []);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  return (
    <AvisoContext.Provider value={avisar}>
      {children}
      {/* role="status": leitores de tela leem o aviso em voz alta */}
      <div className="aviso-area" role="status" aria-live="polite">
        {aviso && (
          <div key={aviso.id} className="aviso" onClick={() => setAviso(null)}>
            <IconeCheck /> {aviso.texto}
          </div>
        )}
      </div>
    </AvisoContext.Provider>
  );
}
