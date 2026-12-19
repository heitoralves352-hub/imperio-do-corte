// Blocos cinza "piscando" no formato do conteúdo, enquanto os dados chegam.
// alturas: a altura (px) de cada bloco, na ordem. Ex.: [60, 60, 60]
export function Esqueleto({ alturas }: { alturas: number[] }) {
  return (
    <div className="esqueleto-lista" aria-busy="true" aria-label="Carregando">
      {alturas.map((altura, i) => (
        <div key={i} className="esqueleto" style={{ height: altura }} />
      ))}
    </div>
  );
}

// Uma linha de texto "carregando" (ex.: o resumo embaixo da data)
export function EsqueletoTexto({ largura = 140 }: { largura?: number }) {
  return <span className="esqueleto esqueleto-texto" style={{ width: largura }} aria-label="Carregando" />;
}
