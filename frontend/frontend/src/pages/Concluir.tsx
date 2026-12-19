import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/cliente';
import type { Agendamento, FormaPagamento, Servico } from '../api/tipos';
import { BarraTopo } from '../components/BarraTopo';
import { useAviso } from '../components/aviso';
import { Esqueleto } from '../components/Esqueleto';
import { IconeCheck } from '../components/Icones';
import {
  FORMAS_PAGAMENTO, dataCurta, enderecoDaAgenda, hoje, lerValor, reais, valorParaCampo,
} from '../utils/formatos';

// Cada linha da lista de serviços: marcado ou não, e o valor cobrado (texto do campo)
interface Linha {
  servicoId: number;
  nome: string;
  marcado: boolean;
  valor: string;
}

// /agendamento/5/concluir -> registra os serviços feitos e a forma de pagamento
export function Concluir() {
  const { id } = useParams();
  const navegar = useNavigate();
  const avisar = useAviso();

  const [agendamento, setAgendamento] = useState<Agendamento | null>(null);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [pagamento, setPagamento] = useState<FormaPagamento | null>(null);

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    async function carregar() {
      try {
        const [a, ativos] = await Promise.all([
          api.get<Agendamento>(`/agendamentos/${id}`),
          api.get<Servico[]>('/servicos?ativos=sim'),
        ]);
        setAgendamento(a);

        // Os serviços já escolhidos no agendamento vêm marcados, com o preço guardado.
        // Os outros serviços ativos aparecem desmarcados, com o preço da tabela.
        const doAgendamento: Linha[] = a.servicos.map((s) => ({
          servicoId: s.servicoId, nome: s.nome, marcado: true, valor: valorParaCampo(s.precoCobrado),
        }));
        const outros: Linha[] = ativos
          .filter((s) => !a.servicos.some((x) => x.servicoId === s.id))
          .map((s) => ({ servicoId: s.id, nome: s.nome, marcado: false, valor: valorParaCampo(s.preco) }));
        setLinhas([...doAgendamento, ...outros]);
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não foi possível carregar.');
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [id]);

  function alterarLinha(servicoId: number, mudanca: Partial<Linha>) {
    setErro('');
    setLinhas((atuais) => atuais.map((l) => (l.servicoId === servicoId ? { ...l, ...mudanca } : l)));
  }

  const marcadas = linhas.filter((l) => l.marcado);
  const total = marcadas.reduce((soma, l) => soma + (lerValor(l.valor) ?? 0), 0);

  async function concluir(evento: FormEvent) {
    evento.preventDefault();
    setErro('');

    if (marcadas.length === 0) return setErro('Marque pelo menos um serviço feito.');
    const invalida = marcadas.find((l) => lerValor(l.valor) === null);
    if (invalida) return setErro(`Confira o valor de ${invalida.nome}.`);
    if (!pagamento) return setErro('Escolha a forma de pagamento.');

    setSalvando(true);
    try {
      await api.post(`/agendamentos/${id}/concluir`, {
        formaPagamento: pagamento,
        servicos: marcadas.map((l) => ({ servicoId: l.servicoId, precoCobrado: lerValor(l.valor) })),
      });
      avisar(`Atendimento concluído · ${reais(total)}`);
      navegar(enderecoDaAgenda(agendamento?.data ?? hoje()), { replace: true });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível concluir.');
      setSalvando(false);
    }
  }

  const voltarPara = enderecoDaAgenda(agendamento?.data ?? hoje());

  if (carregando) {
    return (
      <section className="tela-form">
        <BarraTopo titulo="Concluir atendimento" voltarPara={voltarPara} />
        <Esqueleto alturas={[70, 56, 56, 56, 110, 52]} />
      </section>
    );
  }

  if (!agendamento) {
    return (
      <section className="tela-form">
        <BarraTopo titulo="Concluir atendimento" voltarPara={voltarPara} />
        <p className="mensagem-erro" role="alert">{erro || 'Agendamento não encontrado.'}</p>
      </section>
    );
  }

  if (agendamento.status === 'CONCLUIDO') {
    return (
      <section className="tela-form">
        <BarraTopo titulo="Concluir atendimento" voltarPara={voltarPara} />
        <p className="texto-suave">Este atendimento já foi concluído.</p>
      </section>
    );
  }

  return (
    <section className="tela-form">
      <BarraTopo titulo="Concluir atendimento" voltarPara={voltarPara} />

      <div className="cartao-cliente">
        <div>
          <strong>{agendamento.clienteNome}</strong>
          <small>
            {agendamento.data === hoje() ? 'Hoje' : dataCurta(agendamento.data)} · {agendamento.hora}
          </small>
        </div>
        <span className="selo">Agendado</span>
      </div>
      {agendamento.observacao && <p className="form-dica">Obs.: {agendamento.observacao}</p>}

      <form className="form" onSubmit={concluir}>
        <fieldset className="campo">
          <span className="rotulo-secao">Serviços feitos</span>
          <ul className="lista-servicos">
            {linhas.map((l) => (
              <li key={l.servicoId} className={l.marcado ? 'marcado' : ''}>
                <label className="servico-check">
                  <input
                    type="checkbox"
                    checked={l.marcado}
                    onChange={(e) => alterarLinha(l.servicoId, { marcado: e.target.checked })}
                  />
                  <span className="caixa" aria-hidden="true"><IconeCheck /></span>
                  {l.nome}
                </label>
                <label className="servico-valor">
                  <span>R$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={l.valor}
                    onChange={(e) => alterarLinha(l.servicoId, { valor: e.target.value })}
                    onFocus={(e) => e.target.select()}
                    disabled={!l.marcado}
                    aria-label={`Valor de ${l.nome}`}
                  />
                </label>
              </li>
            ))}
          </ul>
          <p className="form-dica">Os valores vêm da tabela de preços. Altere para dar um desconto.</p>
        </fieldset>

        <fieldset className="campo">
          <span className="rotulo-secao">Forma de pagamento</span>
          <div className="pagamentos">
            {FORMAS_PAGAMENTO.map((f) => (
              <button
                key={f.valor}
                type="button"
                className={`pagamento${pagamento === f.valor ? ' marcado' : ''}`}
                onClick={() => {
                  setPagamento(f.valor);
                  setErro('');
                }}
                aria-pressed={pagamento === f.valor}
              >
                {pagamento === f.valor && <IconeCheck />}
                {f.rotulo}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="total">
          <span>Total</span>
          <strong>{reais(total)}</strong>
        </div>

        {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

        <button type="submit" className="botao-principal" disabled={salvando}>
          {salvando ? 'Concluindo…' : 'Concluir atendimento'}
        </button>
      </form>
    </section>
  );
}