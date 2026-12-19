import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/cliente';
import type { Agendamento } from '../api/tipos';
import { useAuth } from '../auth/AuthContext';
import { IconeAvancar, IconeCheck, IconeMais, IconeNota, IconeVoltar } from '../components/Icones';
import { BarraTopo } from '../components/BarraTopo';
import {
  dataPorExtenso, dataValida, hoje, horaTexto, horarioJaComecou, nomePagamento, reais, somarDias,
} from '../utils/formatos';

// Tela principal: a agenda de um dia, de hora em hora.
// O dia fica no endereço (/?data=2026-12-15), assim ao voltar de outra tela
// a agenda continua no mesmo dia.
export function Agenda() {
  const { sessao } = useAuth();
  const navegar = useNavigate();
  const [parametros, setParametros] = useSearchParams();

  const dataNaUrl = parametros.get('data');
  const data = dataValida(dataNaUrl) ? dataNaUrl : hoje();
  const ehHoje = data === hoje();

  // Resposta da API, junto com o dia a que ela se refere.
  // Enquanto o dia da tela for diferente do dia da resposta, está carregando.
  const [resposta, setResposta] = useState<{ data: string; lista: Agendamento[]; erro: string } | null>(null);
  const carregando = resposta?.data !== data;
  const agendamentos = resposta?.lista ?? [];
  const erro = carregando ? '' : (resposta?.erro ?? '');

  // Busca a agenda sempre que o dia muda
  useEffect(() => {
    let ativo = true; // evita mostrar a resposta de um dia antigo se trocar rápido
    api
      .get<Agendamento[]>(`/agendamentos?inicio=${data}`)
      .then((lista) => ativo && setResposta({ data, lista, erro: '' }))
      .catch((e) => ativo && setResposta({ data, lista: [], erro: e.message }));
    return () => {
      ativo = false;
    };
  }, [data]);

  function irPara(novaData: string) {
    setParametros(novaData === hoje() ? {} : { data: novaData });
  }

  // Monta a lista de horários da barbearia (ex.: 7h às 21h, pois às 22h fecha)
  const horaInicio = sessao?.barbearia.horaInicio ?? 7;
  const horaFim = sessao?.barbearia.horaFim ?? 22;
  const horarios: string[] = [];
  for (let h = horaInicio; h < horaFim; h++) horarios.push(horaTexto(h));

  // Agendamento de cada horário (se tiver)
  const porHora = new Map(agendamentos.map((a) => [a.hora, a]));
  // Um agendamento fora da faixa atual (se a faixa mudou depois) também aparece
  const foraDaFaixa = agendamentos.filter((a) => !horarios.includes(a.hora));

  const qtdAgendados = agendamentos.filter((a) => a.status === 'AGENDADO').length;
  const qtdConcluidos = agendamentos.length - qtdAgendados;

  return (
    <section className="pagina agenda">
      <BarraTopo titulo="Agenda" />

      {/* Navegação entre os dias */}
      {/* Navegação entre os dias */}
      <div className="agenda-dia">
        <button type="button" className="botao-icone" onClick={() => irPara(somarDias(data, -1))} aria-label="Dia anterior">
          <IconeVoltar />
        </button>
        <div className="agenda-dia-texto">
            <h2>{dataPorExtenso(data)}</h2>
          <p>
            {ehHoje ? 'Hoje · ' : ''}
            {carregando ? 'Carregando…' : resumoDoDia(qtdAgendados, qtdConcluidos)}
          </p>
        </div>
        <button type="button" className="botao-icone" onClick={() => irPara(somarDias(data, 1))} aria-label="Próximo dia">
          <IconeAvancar />
        </button>
      </div>

      {!ehHoje && (
        <button type="button" className="botao-hoje" onClick={() => irPara(hoje())}>
          Voltar para hoje
        </button>
      )}

      {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

      <ul className={`agenda-lista${carregando ? ' carregando' : ''}`}>
        {horarios.map((hora) => {
          const agendamento = porHora.get(hora);
          return (
            <li key={hora}>
              {agendamento ? (
                <Horario agendamento={agendamento} aoConcluir={() => navegar(`/agendamento/${agendamento.id}/concluir`)} />
              ) : (
                <Link className="horario horario-livre" to={`/agendamento/novo?data=${data}&hora=${hora}`}>
                  <span className="horario-hora">{hora}</span>
                  <span className="horario-info">Livre</span>
                  <span className="horario-acao">
                    <IconeMais /> Agendar
                  </span>
                </Link>
              )}
            </li>
          );
        })}
        {foraDaFaixa.map((agendamento) => (
          <li key={agendamento.id}>
            <Horario agendamento={agendamento} aoConcluir={() => navegar(`/agendamento/${agendamento.id}/concluir`)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function resumoDoDia(agendados: number, concluidos: number) {
  if (agendados === 0 && concluidos === 0) return 'Nenhum horário marcado';
  const partes = [];
  if (agendados > 0) partes.push(`${agendados} agendado${agendados > 1 ? 's' : ''}`);
  if (concluidos > 0) partes.push(`${concluidos} concluído${concluidos > 1 ? 's' : ''}`);
  return partes.join(' · ');
}

// Um horário ocupado: agendado (toca para editar) ou concluído (só mostra)
function Horario({ agendamento: a, aoConcluir }: { agendamento: Agendamento; aoConcluir: () => void }) {
  const servicos = a.servicos.map((s) => s.nome).join(' + ');

  if (a.status === 'CONCLUIDO') {
    return (
      <div className="horario horario-concluido">
        <span className="horario-hora">{a.hora}</span>
        <span className="horario-info">
          <strong>{a.clienteNome}</strong>
          <small>
            {servicos} · {nomePagamento(a.formaPagamento)}
          </small>
        </span>
        <span className="horario-valor">
          {reais(a.valorTotal)}
          <small>
            <IconeCheck /> Concluído
          </small>
        </span>
      </div>
    );
  }

  // Agendado: o botão Concluir aparece quando o horário já começou
  const podeConcluir = horarioJaComecou(a.data, a.hora);
  return (
    <div className={`horario horario-agendado${podeConcluir ? ' em-andamento' : ''}`}>
      <Link className="horario-link" to={`/agendamento/${a.id}`}>
        <span className="horario-hora">{a.hora}</span>
        <span className="horario-info">
          <strong>{a.clienteNome}</strong>
          <small>
            {servicos ? `${servicos} · ${reais(a.valorTotal)}` : 'Serviços a definir'}
            {a.observacao && (
              <span className="horario-obs" title={a.observacao}>
                <IconeNota />
              </span>
            )}
          </small>
        </span>
      </Link>
      {podeConcluir ? (
        <button type="button" className="botao-concluir" onClick={aoConcluir}>
          Concluir
        </button>
      ) : (
        <span className="selo">Agendado</span>
      )}
    </div>
  );
}