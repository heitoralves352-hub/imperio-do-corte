import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/cliente';
import type { Agendamento } from '../api/tipos';
import { useAuth } from '../auth/AuthContext';
import { Esqueleto, EsqueletoTexto } from './Esqueleto';
import { IconeAvancar, IconeVoltar } from './Icones';
import {
  dataCurta, dataPorExtenso, enderecoDaAgenda, hoje, horaTexto, inicioDaSemana,
  periodoDaSemana, somarDias,
} from '../utils/formatos';

// Visão "Semana" da Agenda: de segunda a domingo.
//  - Na tela: uma lista por dia (fica boa no celular).
//  - Na impressão / PDF: uma grade em folha A4 deitada, dias x horários.
// Recebe qualquer dia da semana em "data"; a semana mostrada é a desse dia.
// aoCarregar: avisa a tela Agenda quando os agendamentos chegam (para o PDF)
export function VisaoSemana({ data, irPara, aoCarregar }: {
  data: string;
  irPara: (novaData: string) => void;
  aoCarregar?: (inicio: string, lista: Agendamento[]) => void;
}) {
  const { sessao } = useAuth();

  const inicio = inicioDaSemana(data);
  const fim = somarDias(inicio, 6);
  const ehEstaSemana = inicio === inicioDaSemana(hoje());

  // Os 7 dias da semana, como texto "AAAA-MM-DD"
  const dias = [0, 1, 2, 3, 4, 5, 6].map((n) => somarDias(inicio, n));

  // Mesma ideia da Agenda: guarda a resposta junto com a semana a que ela se refere
  const [resposta, setResposta] = useState<{ inicio: string; lista: Agendamento[]; erro: string } | null>(null);
  const carregando = resposta?.inicio !== inicio;
  const agendamentos = resposta?.lista ?? [];
  const erro = carregando ? '' : (resposta?.erro ?? '');

  useEffect(() => {
    let ativo = true;
    api
      .get<Agendamento[]>(`/agendamentos?inicio=${inicio}&fim=${fim}`)
      .then((lista) => {
        if (!ativo) return;
        setResposta({ inicio, lista, erro: '' });
        aoCarregar?.(inicio, lista);
      })
      .catch((e) => ativo && setResposta({ inicio, lista: [], erro: e.message }));
    return () => {
      ativo = false;
    };
  }, [inicio, fim, aoCarregar]);

  // Agendamentos separados por dia: { "2026-12-14": [...], ... }
  const porDia = new Map<string, Agendamento[]>();
  for (const a of agendamentos) {
    porDia.set(a.data, [...(porDia.get(a.data) ?? []), a]);
  }

  return (
    <>
      {/* ============ Parte da tela (some na impressão) ============ */}
      <div className="semana-tela">

        <div className="agenda-dia">
          <button type="button" className="botao-icone" onClick={() => irPara(somarDias(data, -7))} aria-label="Semana anterior">
            <IconeVoltar />
          </button>
          <div className="agenda-dia-texto">
            <h2>{periodoDaSemana(inicio)}</h2>
            <p>
              {ehEstaSemana ? 'Esta semana · ' : ''}
              {carregando ? <EsqueletoTexto /> : `${agendamentos.length} atendimento${agendamentos.length === 1 ? '' : 's'}`}
            </p>
          </div>
          <button type="button" className="botao-icone" onClick={() => irPara(somarDias(data, 7))} aria-label="Próxima semana">
            <IconeAvancar />
          </button>
        </div>

        {!ehEstaSemana && (
          <button type="button" className="botao-hoje" onClick={() => irPara(hoje())}>
            Voltar para esta semana
          </button>
        )}

        {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

        {carregando && <Esqueleto alturas={[52, 52, 52, 52, 52, 52, 52]} />}
        <div className="semana-dias" hidden={carregando}>
          {dias.map((dia) => {
            const doDia = porDia.get(dia) ?? [];
            return (
              <div key={dia} className={`semana-dia${dia === hoje() ? ' hoje' : ''}`}>
                {/* Tocar no dia abre a agenda daquele dia */}
                <Link to={enderecoDaAgenda(dia)} className="semana-dia-titulo">
                  <strong>{dataPorExtenso(dia)}</strong>
                  <span>{doDia.length === 0 ? 'Livre' : `${doDia.length} marcado${doDia.length > 1 ? 's' : ''}`}</span>
                </Link>
                {doDia.length > 0 && (
                  <ul>
                    {doDia.map((a) => (
                      <li key={a.id} className={a.status === 'CONCLUIDO' ? 'concluido' : ''}>
                        <span className="semana-hora">{a.hora}</span>
                        <span className="semana-cliente">
                          {a.clienteNome}
                          {a.servicos.length > 0 && <small>{a.servicos.map((s) => s.nome).join(' + ')}</small>}
                        </span>
                        {a.status === 'CONCLUIDO' && <span className="semana-ok">Concluído</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ============ Folha de impressão (só aparece ao imprimir) ============ */}
      <FolhaDaSemana
        nomeBarbearia={sessao?.barbearia.nome ?? ''}
        inicio={inicio}
        dias={dias}
        horaInicio={sessao?.barbearia.horaInicio ?? 7}
        horaFim={sessao?.barbearia.horaFim ?? 22}
        agendamentos={agendamentos}
      />
    </>
  );
}

// Grade em A4 deitada: uma coluna por dia e uma linha por horário.
// Horário vazio fica em branco, para o barbeiro poder anotar à mão.
function FolhaDaSemana({ nomeBarbearia, inicio, dias, horaInicio, horaFim, agendamentos }: {
  nomeBarbearia: string; inicio: string; dias: string[]; horaInicio: number; horaFim: number; agendamentos: Agendamento[];
}) {
  const horas: string[] = [];
  for (let h = horaInicio; h < horaFim; h++) horas.push(horaTexto(h));

  // Procura rápida: "2026-12-14 09:00" -> agendamento
  const celula = new Map(agendamentos.map((a) => [`${a.data} ${a.hora}`, a]));
  const ano = inicio.slice(0, 4);

  return (
    <div className="folha-impressao">
      <header className="folha-topo">
        <strong>{nomeBarbearia}</strong>
        <span>Agenda da semana · {periodoDaSemana(inicio)} de {ano}</span>
      </header>
      <table className="folha-grade">
        <thead>
          <tr>
            <th className="folha-hora">Hora</th>
            {dias.map((dia) => (
              <th key={dia}>{dataCurta(dia)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {horas.map((hora) => (
            <tr key={hora}>
              <td className="folha-hora">{hora}</td>
              {dias.map((dia) => {
                const a = celula.get(`${dia} ${hora}`);
                return (
                  <td key={dia}>
                    {a && (
                      <>
                        <strong>
                          {a.status === 'CONCLUIDO' && '✓ '}
                          {a.clienteNome}
                        </strong>
                        {a.servicos.length > 0 && <small>{a.servicos.map((s) => s.nome).join(' + ')}</small>}
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="folha-rodape">✓ = atendimento concluído · Impresso em {dataCurta(hoje())}</footer>
    </div>
  );
}