import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import logo from '../assets/logo-imperio.png';
import { IconeOlho, IconeOlhoFechado } from '../components/Icones';

export function Login() {
  const { sessao, entrar } = useAuth();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  // Já está logado? Vai direto para a agenda
  if (sessao) return <Navigate to="/" replace />;

  async function enviar(evento: FormEvent) {
    evento.preventDefault(); // não recarrega a página
    setErro('');
    setEnviando(true);
    try {
      await entrar(email, senha);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível entrar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      {/* Parte de cima: logo sobre o fundo (ou sobre a foto da barbearia) */}
      <div className="login-topo">
        <h1 className="login-logo">
          <img src={logo} alt="Império do Corte" />
        </h1>
      </div>

      {/* Quadrado com e-mail e senha */}
      <form className="login-cartao" onSubmit={enviar}>
        <label className="campo">
          <span>E-mail</span>
          <input
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            placeholder="seuemail@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className="campo">
          <span>Senha</span>
          <div className="campo-senha">
            <input
              type={mostrarSenha ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Sua senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
            <button
              type="button"
              className="botao-olho"
              onClick={() => setMostrarSenha(!mostrarSenha)}
              aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {mostrarSenha ? <IconeOlhoFechado /> : <IconeOlho />}
            </button>
          </div>
        </label>

        {erro && <p className="mensagem-erro" role="alert">{erro}</p>}

        <button type="submit" className="botao-principal" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>

      <p className="login-rodape">Acesso exclusivo da barbearia</p>
    </div>
  );
}