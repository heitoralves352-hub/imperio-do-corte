// Tela provisória: cada uma será feita na sua etapa
export function EmBreve({ titulo, etapa }: { titulo: string; etapa: string }) {
  return (
    <section className="pagina">
      <h1 className="pagina-titulo">{titulo}</h1>
      <p className="texto-suave">Esta tela será feita na {etapa}.</p>
    </section>
  );
}
