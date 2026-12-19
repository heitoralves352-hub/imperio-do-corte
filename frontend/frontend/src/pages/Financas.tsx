import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/cliente';
import type { Financas as DadosFinancas } from '../api/tipos';
import { useAuth } from '../auth/AuthContext';
import { BarraTopo } from '../components/BarraTopo';
import { Esqueleto } from '../components/Esqueleto';
import { IconeAvancar, IconeImpressora, IconeVoltar } from '../components/Icones';
import {
  dataCurta, dataPorExtenso, dataValida, fimDoMes, hoje, inicioDaSemana, inicioDoMes, nomeDoMes,
  nomePagamento, periodoDaSemana, reais, somarDias, somarMeses,
} from '../utils/formatos';
import { compartilharOuBaixar, ehCelular, pdfDasFinancas, prepararPdf } from '../utils/pdf';

type TipoPeriodo = 'hoje' | 'semana' | 'mes' | 'datas';

const ABAS: { valor: TipoPeriodo; rotulo: string }[] = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: 'semana', rotulo: 'Semana' },
  { valor: 'mes', rotulo: 'Mês' },
  { valor: 'datas', rotulo: 'Datas' },
];

// Tela Finanças: quanto entrou num período (só atendimentos CONCLUÍDOS).
// O período fica no endereço, por exemplo:
//   /financas                                    -> mês atual
//   /financas?periodo=semana&ref=2026-12-16      -> semana de 14 a 20/12
//   /financas?periodo=datas&inicio=2026-12-01&fim=2026-12-10
export function Financas() {
  const { sessao } = useAuth();
  const [parametros, setParametros] = useSearchParams();

  // ---------- 1. Descobre o período a partir do endereço ----------
  const tipoNaUrl = parametros.get('periodo');
  const tipo: TipoPeriodo = ABAS.some((a) => a.valor === tipoNaUrl) ? (tipoNaUrl as TipoPeriodo) : 'mes';
  const refNaUrl = parametros.get('ref');
  const ref = dataValida(refNaUrl) ? refNaUrl : hoje(); // um dia "de referência" dentro do período

  let inicio: string;
  let fim: string;
  if (tipo === 'hoje') {
    inicio = ref;
    fim = ref;
  } else if (tipo === 'semana') {
    inicio = inicioDaSemana(ref);
    fim = somarDias(inicio, 6);
  } else if (tipo === 'mes') {
    inicio = inicioDoMes(ref);
    fim = fimDoMes(ref);
  } else {
    const de = parametros.get('inicio');
    const ate = parametros.get('fim');
    inicio = dataValida(de) ? de : inicioDoMes(hoje());
    fim = dataValida(ate) ? ate : hoje();
  }
  const periodoInvalido = fim < inicio;

  // ---------- 2. Busca os números na API ----------
  const chave = `${inicio}|${fim}`;
  const [resposta, setResposta] = useState<{ chave: string; dados: DadosFinancas | null; erro: string } | null>(null);
  const carregando = !periodoInvalido && resposta?.chave !== chave;
  const dados = resposta?.chave === chave ? resposta.dados : null;
  const erro = resposta?.chave === chave ? resposta.erro : '';

  useEffect(() => {
    if (fim < inicio) return; // período errado: nem pergunta à API
    let ativo = true;
    const chaveDaBusca = `${inicio}|${fim}`;
    api
      .get<DadosFinancas>(`/financas?inicio=${inicio}&fim=${fim}`)
      .then((d) => ativo && setResposta({ chave: chaveDaBusca, dados: d, erro: '' }))
      .catch((e) => ativo && setResposta({ chave: chaveDaBusca, dados: null, erro: e.message }));
    return () => {
      ativo = false;
    };
  }, [inicio, fim]);

  // ---------- 3. Trocar de período ----------
  function escolherAba(novo: TipoPeriodo) {
    if (novo === 'mes') setParametros({});
    else if (novo === 'datas') setParametros({ periodo: 'datas', inicio, fim });
    else setParametros({ periodo: novo });
  }

  // Setas: um dia, uma semana ou um mês para trás/frente
  function andar(passo: number) {
    const novoRef =
      tipo === 'hoje' ? somarDias(ref, passo) : tipo === 'semana' ? somarDias(ref, 7 * passo) : somarMeses(ref, passo);
    setParametros({ periodo: tipo, ref: novoRef });
  }

  function mudarData(campo: 'inicio' | 'fim', valor: string) {
    if (!valor) return;
    setParametros({ periodo: 'datas', inicio, fim, [campo]: valor });
  }

  // ---------- 4. Textos do período ----------
  let titulo: string;
  let rotuloTotal: string;
  if (tipo === 'hoje') {
    titulo = dataPorExtenso(ref) + (ref === hoje() ? ' · hoje' : '');
    rotuloTotal = 'Faturado no dia';
  } else if (tipo === 'semana') {
    titulo = periodoDaSemana(inicio);
    rotuloTotal = 'Faturado na semana';
  } else if (tipo === 'mes') {
    titulo = nomeDoMes(inicio);
    titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
    rotuloTotal = `Faturado em ${nomeDoMes(inicio).split(' ')[0]}`;
  } else {
    titulo = `${dataCurta(inicio)} a ${dataCurta(fim)}`;
    rotuloTotal = 'Faturado no período';
  }

  const resumo = dados?.resumo;
  const semAtendimentos = !!dados && dados.resumo.atendimentos === 0;

  // ---------- 5. Imprimir: PDF no celular, impressão no computador ----------
  const [celular] = useState(ehCelular);
  const [gerando, setGerando] = useState(false);
  useEffect(prepararPdf, []); // já deixa a biblioteca de PDF pronta no celular

  async function imprimir() {
    if (!celular) {
      window.print();
      return;
    }
    if (!dados) return;
    setGerando(true);
    try {
      const arquivo = await pdfDasFinancas({
        nomeBarbearia: sessao?.barbearia.nome ?? '',
        titulo,
        rotuloTotal,
        nomeArquivo:
          tipo === 'mes' ? `financas-${inicio.slice(0, 7)}`
          : inicio === fim ? `financas-${inicio}`
          : `financas-${inicio}-a-${fim}`,
        dados,
      });
      await compartilharOuBaixar(arquivo, `Finanças · ${titulo}`);
    } finally {
      setGerando(false);
    }
  }

  return (
    <section className="pagina financas">
      {/* Cabeçalho que só aparece no papel */}
      <header className="financas-impressao-topo">
        <strong>{sessao?.barbearia.nome}</strong>
        <span>Finanças · {titulo}</span>
      </header>

      <BarraTopo
        titulo="Finanças"
        acoes={
          <button type="button" className="botao-imprimir" onClick={imprimir} disabled={!dados || gerando}>
            <IconeImpressora /> {gerando ? 'Gerando…' : celular ? 'PDF' : 'Imprimir'}
          </button>
        }
      />

      {/* Abas de período */}
      <div className="abas financas-controles" role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.valor}
            type="button"
            role="tab"
            aria-selected={tipo === a.valor}
            className={`aba${tipo === a.valor ? ' marcada' : ''}`}
            onClick={() => escolherAba(a.valor)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      {/* Setas (Hoje, Semana, Mês) ou campos de data (Datas) */}
      {tipo === 'datas' ? (
        <div className="form-linha financas-controles">
          <label className="campo">
            <span>De</span>
            <input type="date" value={inicio} onChange={(e) => mudarData('inicio', e.target.value)} />
          </label>
          <label className="campo">
            <span>Até</span>
            <input type="date" value={fim} onChange={(e) => mudarData('fim', e.target.value)} />
          </label>
        </div>
      ) : (
        <div className="agenda-dia financas-controles">
          <button type="button" className="botao-icone" onClick={() => andar(-1)} aria-label="Período anterior">
            <IconeVoltar />
          </button>
          <div className="agenda-dia-texto">
            <h2>{titulo}</h2>
          </div>
          <button type="button" className="botao-icone" onClick={() => andar(1)} aria-label="Próximo período">
            <IconeAvancar />
          </button>
        </div>
      )}

      {periodoInvalido && <p className="mensagem-erro" role="alert">A data final precisa ser depois da inicial.</p>}
      {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

      {/* Enquanto carrega: blocos no formato do resumo e das listas */}
      {!periodoInvalido && carregando && <Esqueleto alturas={[150, 20, 140, 20, 120]} />}

      {!periodoInvalido && !carregando && (
        <div className="financas-corpo">
          {/* Resumo: total, atendimentos e ticket médio */}
          <div className="financas-resumo">
            <span className="financas-rotulo">{rotuloTotal}</span>
            <strong className="financas-total">{reais(resumo?.totalFaturado ?? 0)}</strong>
            <div className="financas-numeros">
              <div>
                <span className="financas-rotulo">Atendimentos</span>
                <strong>{resumo?.atendimentos ?? 0}</strong>
              </div>
              <div>
                <span className="financas-rotulo">Ticket médio</span>
                <strong>{reais(resumo?.ticketMedio ?? 0)}</strong>
              </div>
            </div>
          </div>

          {semAtendimentos ? (
            <p className="texto-suave financas-vazio">Nenhum atendimento concluído neste período.</p>
          ) : (
            <>
              {/* Por forma de pagamento, com barrinha do percentual */}
              <h3 className="servicos-subtitulo">Por forma de pagamento</h3>
              <ul className="financas-lista">
                {dados?.porFormaPagamento.map((p) => (
                  <li key={p.formaPagamento}>
                    <div className="financas-linha">
                      <span>
                        {nomePagamento(p.formaPagamento)} <small>· {p.atendimentos}x</small>
                      </span>
                      <strong>
                        {reais(p.total)} <small>{p.percentual.toLocaleString('pt-BR')}%</small>
                      </strong>
                    </div>
                    <div className="financas-barra">
                      <div style={{ width: `${p.percentual}%` }} />
                    </div>
                  </li>
                ))}
              </ul>

              {/* Por serviço */}
              <h3 className="servicos-subtitulo">Por serviço</h3>
              <ul className="financas-lista">
                {dados?.porServico.map((s) => (
                  <li key={s.servico} className="financas-linha">
                    <span>
                      {s.servico} <small>· {s.vezes}x</small>
                    </span>
                    <strong>{reais(s.total)}</strong>
                  </li>
                ))}
              </ul>

              {/* Por dia: só faz sentido quando o período tem mais de um dia */}
              {tipo !== 'hoje' && dados && dados.porDia.length > 1 && (
                <>
                  <h3 className="servicos-subtitulo">Por dia</h3>
                  <ul className="financas-lista">
                    {dados.porDia.map((d) => (
                      <li key={d.data} className="financas-linha">
                        <span>
                          {dataCurta(d.data)} <small>· {d.atendimentos}x</small>
                        </span>
                        <strong>{reais(d.total)}</strong>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      )}

      <footer className="financas-impressao-rodape">
        Só entram atendimentos concluídos · Impresso em {dataCurta(hoje())}
      </footer>
    </section>
  );
}