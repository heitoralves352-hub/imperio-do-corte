import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/cliente';
import type { Agendamento, Servico } from '../api/tipos';
import { useAuth } from '../auth/AuthContext';
import { BarraTopo } from '../components/BarraTopo';
import { useAviso } from '../components/aviso';
import { Esqueleto } from '../components/Esqueleto';
import { dataCurta, dataValida, enderecoDaAgenda, hoje, horaTexto, reais } from '../utils/formatos';

// Uma tela para as duas situações:
//   /agendamento/novo?data=2026-12-15&hora=14:00 -> agendar
//   /agendamento/5                               -> editar ou desmarcar
export function AgendamentoForm() {
  const { id } = useParams();
  const editando = id !== undefined;
  const [parametros] = useSearchParams();
  const navegar = useNavigate();
  const { sessao } = useAuth();
  const avisar = useAviso();

  const [data, setData] = useState(() => {
    const d = parametros.get('data');
    return dataValida(d) ? d : hoje();
  });
  const [hora, setHora] = useState(parametros.get('hora') ?? '');
  const [clienteNome, setClienteNome] = useState('');
  const [servicoIds, setServicoIds] = useState<number[]>([]);
  const [observacao, setObservacao] = useState('');

  const [servicos, setServicos] = useState<Servico[]>([]);
  const [ocupados, setOcupados] = useState<string[]>([]); // horas já marcadas no dia escolhido
  const [original, setOriginal] = useState<Agendamento | null>(null);

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [confirmarDesmarcar, setConfirmarDesmarcar] = useState(false);
  const [erro, setErro] = useState('');

  // Carrega os serviços ativos e, se for edição, o agendamento
  useEffect(() => {
    async function carregar() {
      try {
        const ativos = await api.get<Servico[]>('/servicos?ativos=sim');
        if (editando) {
          const a = await api.get<Agendamento>(`/agendamentos/${id}`);
          setOriginal(a);
          setData(a.data);
          setHora(a.hora);
          setClienteNome(a.clienteNome);
          setObservacao(a.observacao ?? '');
          setServicoIds(a.servicos.map((s) => s.servicoId));
          // Um serviço já desativado continua aparecendo neste agendamento
          const extras = a.servicos
            .filter((s) => !ativos.some((x) => x.id === s.servicoId))
            .map((s) => ({ id: s.servicoId, nome: s.nome, preco: s.precoCobrado, ativo: false }));
          setServicos([...ativos, ...extras]);
        } else {
          setServicos(ativos);
        }
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não foi possível carregar.');
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [editando, id]);

  // Horas ocupadas no dia escolhido (para a lista de horários livres)
  useEffect(() => {
    let ativo = true;
    api
      .get<Agendamento[]>(`/agendamentos?inicio=${data}`)
      .then((lista) => ativo && setOcupados(lista.filter((a) => String(a.id) !== id).map((a) => a.hora)))
      .catch(() => ativo && setOcupados([]));
    return () => {
      ativo = false;
    };
  }, [data, id]);

  const horaInicio = sessao?.barbearia.horaInicio ?? 7;
  const horaFim = sessao?.barbearia.horaFim ?? 22;
  const horasLivres: string[] = [];
  for (let h = horaInicio; h < horaFim; h++) {
    const texto = horaTexto(h);
    if (!ocupados.includes(texto) || texto === hora) horasLivres.push(texto);
  }

  function alternarServico(servicoId: number) {
    setServicoIds((ids) => (ids.includes(servicoId) ? ids.filter((x) => x !== servicoId) : [...ids, servicoId]));
  }

  const total = servicos.filter((s) => servicoIds.includes(s.id)).reduce((soma, s) => soma + s.preco, 0);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!hora) {
      setErro('Escolha o horário.');
      return;
    }
    setErro('');
    setSalvando(true);
    // Só manda serviços ativos: a API recusa serviço desativado
    const ids = servicoIds.filter((x) => servicos.find((s) => s.id === x)?.ativo);
    const corpo = { data, hora, clienteNome, servicoIds: ids, observacao };
    try {
      if (editando) await api.put(`/agendamentos/${id}`, corpo);
      else await api.post('/agendamentos', corpo);
      avisar(editando ? 'Alterações salvas' : `${clienteNome.trim()} agendado às ${hora}`);
      navegar(enderecoDaAgenda(data), { replace: true });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  async function desmarcar() {
    setErro('');
    setSalvando(true);
    try {
      await api.delete(`/agendamentos/${id}`);
      avisar(`Horário das ${original?.hora} liberado`);
      navegar(enderecoDaAgenda(original?.data ?? data), { replace: true });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível desmarcar.');
      setSalvando(false);
      setConfirmarDesmarcar(false);
    }
  }

  const voltarPara = enderecoDaAgenda(original?.data ?? data);

  if (carregando) {
    return (
      <section className="tela-form">
        <BarraTopo titulo={editando ? 'Editar agendamento' : 'Novo agendamento'} voltarPara={voltarPara} />
        <Esqueleto alturas={[74, 74, 96, 110, 52]} />
      </section>
    );
  }

  // Atendimento concluído não é mais editado (já faz parte das finanças)
  if (original?.status === 'CONCLUIDO') {
    return (
      <section className="tela-form">
        <BarraTopo titulo="Atendimento" voltarPara={voltarPara} />
        <p className="texto-suave">Este atendimento já foi concluído e não pode ser alterado.</p>
      </section>
    );
  }

  // Erro ao abrir (ex.: o agendamento não existe mais)
  if (editando && !original) {
    return (
      <section className="tela-form">
        <BarraTopo titulo="Agendamento" voltarPara={voltarPara} />
        <p className="mensagem-erro" role="alert">{erro || 'Agendamento não encontrado.'}</p>
      </section>
    );
  }

  return (
    <section className="tela-form">
      <BarraTopo titulo={editando ? 'Editar agendamento' : 'Novo agendamento'} voltarPara={voltarPara} />

      <form className="form" onSubmit={salvar}>
        <div className="form-linha">
          <label className="campo">
            <span>Dia</span>
            <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} required />
          </label>
          <label className="campo">
            <span>Horário</span>
            <select value={hora} onChange={(e) => setHora(e.target.value)} required>
              {!horasLivres.includes(hora) && <option value="">Escolha</option>}
              {horasLivres.map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="form-dica">{dataCurta(data)}{hora && ` às ${hora}`}</p>

        <label className="campo">
          <span>Nome do cliente</span>
          <input
            type="text"
            autoCapitalize="words"
            autoComplete="off"
            placeholder="Ex.: João"
            value={clienteNome}
            onChange={(e) => setClienteNome(e.target.value)}
            autoFocus={!editando}
            required
          />
        </label>

        <fieldset className="campo">
          <span>
            Serviços <em>(opcional)</em>
          </span>
          <div className="chips">
            {servicos.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`chip${servicoIds.includes(s.id) ? ' marcado' : ''}`}
                onClick={() => alternarServico(s.id)}
                aria-pressed={servicoIds.includes(s.id)}
                disabled={!s.ativo}
              >
                {s.nome} <small>{reais(s.preco)}</small>
              </button>
            ))}
          </div>
          {total > 0 && <p className="form-dica">Previsto: {reais(total)}</p>}
        </fieldset>

        <label className="campo">
          <span>
            Observação <em>(opcional)</em>
          </span>
          <textarea
            rows={3}
            placeholder="Ex.: quer degradê baixo"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
        </label>

        {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

        <button type="submit" className="botao-principal" disabled={salvando}>
          {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Agendar'}
        </button>
      </form>

      {/* Desmarcar: pede confirmação antes de apagar */}
      {editando && (
        <div className="desmarcar">
          {confirmarDesmarcar ? (
            <>
              <p>
                Desmarcar <strong>{original?.clienteNome}</strong> e liberar o horário das {original?.hora}?
              </p>
              <div className="desmarcar-botoes">
                <button type="button" className="botao-secundario" onClick={() => setConfirmarDesmarcar(false)} disabled={salvando}>
                  Voltar
                </button>
                <button type="button" className="botao-perigo" onClick={desmarcar} disabled={salvando}>
                  Sim, desmarcar
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="botao-perigo-texto" onClick={() => setConfirmarDesmarcar(true)}>
              Desmarcar horário
            </button>
          )}
        </div>
      )}
    </section>
  );
}