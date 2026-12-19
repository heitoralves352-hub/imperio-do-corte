import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/cliente';
import type { Agendamento } from '../api/tipos';
import { useAuth } from '../auth/AuthContext';
import { BarraTopo } from '../components/BarraTopo'
import { IconeAvancar, IconeImpressora, IconeVoltar } from '../components/Icones';
import {
  dataCurta, dataPorExtenso, dataValida, enderecoDaAgenda, hoje, horaTexto, inicioDaSemana,
  periodoDaSemana, somarDias,
} from '../utils/formatos';

// Tela Semana: de segunda a domingo.
//  - Na tela: uma lista por dia (fica boa no celular).
//  - Na impressão / PDF: uma grade em folha A4 deitada, dias x horários.
// A semana fica no endereço (/semana?inicio=2026-12-14), como o dia na Agenda.
export function Semana() {
  const { sessao } = useAuth();
  const [parametros, setParametros] = useSearchParams();

  const inicioNaUrl = parametros.get('inicio');
  const inicio = inicioDaSemana(dataValida(inicioNaUrl) ? inicioNaUrl : hoje());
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
      .then((lista) => ativo && setResposta({ inicio, lista, erro: '' }))
      .catch((e) => ativo && setResposta({ inicio, lista: [], erro: e.message }));
    return () => {
      ativo = false;
    };
  }, [inicio, fim]);

  function irPara(novoInicio: string) {
    setParametros(novoInicio === inicioDaSemana(hoje()) ? {} : { inicio: novoInicio });
  }

  // Agendamentos separados por dia: { "2026-12-14": [...], ... }
  const porDia = new Map<string, Agendamento[]>();
  for (const a of agendamentos) {
    porDia.set(a.data, [...(porDia.get(a.data) ?? []), a]);
  }

  return (
    <section className="pagina semana">
      {/* ============ Parte da tela (some na impressão) ============ */}
      <div className="semana-tela">
                <BarraTopo
          titulo="Semana"
          acoes={
            <button type="button" className="botao-imprimir" onClick={() => window.print()} disabled={carregando}>
              <IconeImpressora /> Imprimir
            </button>
          }
        />

        <div className="agenda-dia">
          <button type="button" className="botao-icone" onClick={() => irPara(somarDias(inicio, -7))} aria-label="Semana anterior">
            <IconeVoltar />
          </button>
          <div className="agenda-dia-texto">
            <h2>{periodoDaSemana(inicio)}</h2>
            <p>
              {ehEstaSemana ? 'Esta semana · ' : ''}
              {carregando ? 'Carregando…' : `${agendamentos.length} atendimento${agendamentos.length === 1 ? '' : 's'}`}
            </p>
          </div>
          <button type="button" className="botao-icone" onClick={() => irPara(somarDias(inicio, 7))} aria-label="Próxima semana">
            <IconeAvancar />
          </button>
        </div>

        {!ehEstaSemana && (
          <button type="button" className="botao-hoje" onClick={() => irPara(inicioDaSemana(hoje()))}>
            Voltar para esta semana
          </button>
        )}

        {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

        <div className={`semana-dias${carregando ? ' carregando' : ''}`}>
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
    </section>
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