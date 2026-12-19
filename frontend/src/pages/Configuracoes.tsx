import { useState, type FormEvent } from 'react';
import { api } from '../api/cliente';
import type { Barbearia } from '../api/tipos';
import { useAuth } from '../auth/AuthContext';
import { BarraTopo } from '../components/BarraTopo';
import { IconeSair } from '../components/Icones';
import { horaTexto } from '../utils/formatos';

// Tela Configurações: horário da agenda, trocar senha e a conta.
export function Configuracoes() {
  const { sessao, sair } = useAuth();

  return (
    <section className="pagina configuracoes">
      <BarraTopo titulo="Configurações" />

      <HorarioDaAgenda />
      <TrocarSenha />

      {/* Conta: quem está logado e o botão de sair */}
      <div className="config-cartao">
        <h2>Conta</h2>
        <p className="config-conta">
          <strong>{sessao?.usuario.nome}</strong>
          <span>{sessao?.usuario.email}</span>
        </p>
        <button type="button" className="botao-secundario config-sair" onClick={sair}>
          <IconeSair /> Sair da conta
        </button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------
// Horário da agenda: de que hora a que hora a Agenda mostra os horários
// ---------------------------------------------------------------------
function HorarioDaAgenda() {
  const { sessao, atualizarBarbearia } = useAuth();
  const [inicio, setInicio] = useState(sessao?.barbearia.horaInicio ?? 7);
  const [fim, setFim] = useState(sessao?.barbearia.horaFim ?? 22);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (fim <= inicio) {
      setMensagem({ tipo: 'erro', texto: 'O horário de fechar precisa ser depois do de abrir.' });
      return;
    }
    setSalvando(true);
    setMensagem(null);
    try {
      const barbearia = await api.put<Barbearia>('/barbearia/horario', { horaInicio: inicio, horaFim: fim });
      atualizarBarbearia(barbearia); // a Agenda já passa a usar o horário novo
      setMensagem({ tipo: 'ok', texto: 'Horário salvo ✓' });
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível salvar.' });
    } finally {
      setSalvando(false);
    }
  }

  // 0 a 23 para abrir; 1 a 24 para fechar (24 = meia-noite)
  const horasAbrir = Array.from({ length: 24 }, (_, h) => h);
  const horasFechar = Array.from({ length: 24 }, (_, h) => h + 1);

  return (
    <form className="config-cartao" onSubmit={salvar}>
      <h2>Horário da agenda</h2>
      <div className="form-linha">
        <label className="campo">
          <span>Abre às</span>
          <select value={inicio} onChange={(e) => setInicio(Number(e.target.value))}>
            {horasAbrir.map((h) => (
              <option key={h} value={h}>{horaTexto(h)}</option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Fecha às</span>
          <select value={fim} onChange={(e) => setFim(Number(e.target.value))}>
            {horasFechar.map((h) => (
              <option key={h} value={h}>{h === 24 ? '00:00 (meia-noite)' : horaTexto(h)}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="form-dica config-dica">
        {fim > inicio
          ? `O último horário da agenda é ${horaTexto(fim - 1)}, porque cada atendimento dura 1 hora.`
          : 'Escolha um horário de fechar depois do de abrir.'}
      </p>
      {mensagem && (
        <p className={mensagem.tipo === 'ok' ? 'mensagem-ok' : 'mensagem-erro'} role="status">
          {mensagem.texto}
        </p>
      )}
      <button type="submit" className="botao-principal" disabled={salvando}>
        {salvando ? 'Salvando…' : 'Salvar horário'}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------
// Trocar senha: pede a atual (segurança) e a nova duas vezes
// ---------------------------------------------------------------------
function TrocarSenha() {
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetir, setRepetir] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (nova.length < 8) {
      setMensagem({ tipo: 'erro', texto: 'A nova senha precisa ter pelo menos 8 caracteres.' });
      return;
    }
    if (nova !== repetir) {
      setMensagem({ tipo: 'erro', texto: 'As duas senhas novas não são iguais.' });
      return;
    }
    setSalvando(true);
    setMensagem(null);
    try {
      await api.put('/auth/senha', { senhaAtual: atual, senhaNova: nova });
      setAtual('');
      setNova('');
      setRepetir('');
      setMensagem({ tipo: 'ok', texto: 'Senha trocada ✓ Use a nova senha no próximo login.' });
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível trocar a senha.' });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className="config-cartao" onSubmit={salvar}>
      <h2>Trocar senha</h2>
      <label className="campo">
        <span>Senha atual</span>
        <input type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} required />
      </label>
      <label className="campo">
        <span>Nova senha</span>
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Pelo menos 8 caracteres"
          value={nova}
          onChange={(e) => setNova(e.target.value)}
          required
        />
      </label>
      <label className="campo">
        <span>Repita a nova senha</span>
        <input type="password" autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)} required />
      </label>
      {mensagem && (
        <p className={mensagem.tipo === 'ok' ? 'mensagem-ok' : 'mensagem-erro'} role="status">
          {mensagem.texto}
        </p>
      )}
      <button type="submit" className="botao-principal" disabled={salvando}>
        {salvando ? 'Trocando…' : 'Trocar senha'}
      </button>
    </form>
  );
}
