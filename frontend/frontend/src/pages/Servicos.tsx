import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/cliente';
import type { Servico } from '../api/tipos';
import { lerValor, reais, valorParaCampo } from '../utils/formatos';
import { BarraTopo } from '../components/BarraTopo';
import { useAviso } from '../components/aviso';
import { Esqueleto } from '../components/Esqueleto';

// Tabela de preços: alterar preço/nome, adicionar e desativar serviços.
// Serviço nunca é apagado (o histórico das finanças precisa dele): só desativado.
export function Servicos() {
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const avisar = useAviso();

  // Qual serviço está sendo editado (só um por vez)
  const [editandoId, setEditandoId] = useState<number | null>(null);

  useEffect(() => {
    api
      .get<Servico[]>('/servicos')
      .then(setServicos)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, []);

  // Coloca o serviço salvo na lista, mantendo ativos primeiro e em ordem alfabética
  function atualizarLista(salvo: Servico) {
    setServicos((lista) => ordenar([...lista.filter((s) => s.id !== salvo.id), salvo]));
  }

  async function alternarAtivo(servico: Servico) {
    setErro('');
    try {
      const salvo = await api.put<Servico>(`/servicos/${servico.id}`, { ...servico, ativo: !servico.ativo });
      atualizarLista(salvo);
      avisar(`${salvo.nome} ${salvo.ativo ? 'reativado' : 'desativado'}`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível alterar.');
    }
  }

  const ativos = servicos.filter((s) => s.ativo);
  const desativados = servicos.filter((s) => !s.ativo);

  return (
    <section className="pagina servicos">
    <BarraTopo titulo="Serviços e preços" />
      <p className="texto-suave servicos-dica">
        Mudar um preço vale para os próximos atendimentos. Os já concluídos continuam com o valor cobrado.
      </p>

      {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

      {carregando ? (
        <Esqueleto alturas={[60, 60, 60, 60]} />
      ) : (
        <>
          <ul className="servicos-lista">
            {ativos.map((s) =>
              editandoId === s.id ? (
                <EditarServico
                  key={s.id}
                  servico={s}
                  aoSalvar={(salvo) => {
                    atualizarLista(salvo);
                    avisar(`${salvo.nome} salvo · ${reais(salvo.preco)}`);
                    setEditandoId(null);
                  }}
                  aoCancelar={() => setEditandoId(null)}
                  aoDesativar={() => {
                    setEditandoId(null);
                    alternarAtivo(s);
                  }}
                />
              ) : (
                <li key={s.id} className="servico-linha">
                  <button type="button" className="servico-dados" onClick={() => setEditandoId(s.id)}>
                    <strong>{s.nome}</strong>
                    <span>{reais(s.preco)}</span>
                  </button>
                  <button type="button" className="servico-acao" onClick={() => setEditandoId(s.id)}>
                    Editar
                  </button>
                </li>
              )
            )}
            {ativos.length === 0 && <li className="texto-suave">Nenhum serviço ativo. Adicione o primeiro abaixo.</li>}
          </ul>

          <NovoServico
            aoAdicionar={(novo) => {
              atualizarLista(novo);
              avisar(`${novo.nome} adicionado`);
            }}
          />

          {desativados.length > 0 && (
            <>
              <h2 className="servicos-subtitulo">Desativados</h2>
              <ul className="servicos-lista">
                {desativados.map((s) => (
                  <li key={s.id} className="servico-linha desativado">
                    <div className="servico-dados">
                      <strong>{s.nome}</strong>
                      <span>{reais(s.preco)}</span>
                    </div>
                    <button type="button" className="servico-acao" onClick={() => alternarAtivo(s)}>
                      Reativar
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

// Linha aberta para edição: nome, preço, salvar, cancelar e desativar
function EditarServico({ servico, aoSalvar, aoCancelar, aoDesativar }: {
  servico: Servico; aoSalvar: (s: Servico) => void; aoCancelar: () => void; aoDesativar: () => void;
}) {
  const [nome, setNome] = useState(servico.nome);
  const [preco, setPreco] = useState(valorParaCampo(servico.preco));
  const [salvando, setSalvando] = useState(false);
  const [erroLinha, setErroLinha] = useState('');

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    const valor = lerValor(preco);
    if (valor === null) return setErroLinha('Informe um preço válido, como 35,00.');
    setSalvando(true);
    try {
      aoSalvar(await api.put<Servico>(`/servicos/${servico.id}`, { nome, preco: valor, ativo: true }));
    } catch (e) {
      setErroLinha(e instanceof Error ? e.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  return (
    <li className="servico-linha editando">
      <form className="servico-form" onSubmit={salvar}>
        <div className="servico-campos">
          <input
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            aria-label="Nome do serviço"
            required
          />
          <label className="servico-valor">
            <span>R$</span>
            <input
              type="text"
              inputMode="decimal"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
              onFocus={(e) => e.target.select()}
              aria-label="Preço"
              autoFocus
            />
          </label>
        </div>
        {erroLinha && <p className="mensagem-erro" role="alert">{erroLinha}</p>}
        <div className="servico-botoes">
          <button type="button" className="botao-perigo-texto" onClick={aoDesativar} disabled={salvando}>
            Desativar
          </button>
          <button type="button" className="botao-secundario" onClick={aoCancelar} disabled={salvando}>
            Cancelar
          </button>
          <button type="submit" className="botao-concluir" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </li>
  );
}

function ordenar(lista: Servico[]) {
  return lista.sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

// Formulário para adicionar um serviço novo
function NovoServico({ aoAdicionar }: { aoAdicionar: (s: Servico) => void }) {
  const [nome, setNome] = useState('');
  const [preco, setPreco] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  async function adicionar(evento: FormEvent) {
    evento.preventDefault();
    const valor = lerValor(preco);
    if (valor === null) return setErro('Informe um preço válido, como 35,00.');
    setErro('');
    setSalvando(true);
    try {
      aoAdicionar(await api.post<Servico>('/servicos', { nome, preco: valor }));
      setNome('');
      setPreco('');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível adicionar.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className="servico-novo" onSubmit={adicionar}>
      <h2 className="servicos-subtitulo">Adicionar serviço</h2>
      <div className="servico-campos">
        <input
          type="text"
          placeholder="Ex.: Pezinho"
          value={nome}
          onChange={(e) => {
            setNome(e.target.value);
            setErro('');
          }}
          aria-label="Nome do novo serviço"
          required
        />
        <label className="servico-valor">
          <span>R$</span>
          <input
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={preco}
            onChange={(e) => {
              setPreco(e.target.value);
              setErro('');
            }}
            aria-label="Preço do novo serviço"
            required
          />
        </label>
      </div>
      {erro && <p className="mensagem-erro" role="alert">{erro}</p>}
      <button type="submit" className="botao-principal" disabled={salvando}>
        {salvando ? 'Adicionando…' : 'Adicionar'}
      </button>
    </form>
  );
}