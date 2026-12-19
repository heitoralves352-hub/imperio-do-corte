import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, quandoSessaoExpirar, tokenSalvo } from '../api/cliente';
import type { Barbearia, RespostaLogin, Usuario } from '../api/tipos';

// Mesma ideia do TechHoppers: um "contexto" que guarda quem está logado.
// A diferença: aqui quem confere a senha é a API, e o login continua
// valendo ao fechar e abrir o site (o token fica salvo no navegador).

interface Sessao {
  usuario: Usuario;
  barbearia: Barbearia;
}

interface AuthValor {
  sessao: Sessao | null;
  carregando: boolean; // conferindo o token salvo ao abrir o site
  entrar: (email: string, senha: string) => Promise<void>;
  sair: () => void;
  atualizarBarbearia: (barbearia: Barbearia) => void; // depois de salvar nas Configurações
}

const AuthContext = createContext<AuthValor | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [carregando, setCarregando] = useState(true);

  function sair() {
    tokenSalvo.apagar();
    setSessao(null);
  }

  // Ao abrir o site: se tem token salvo, pergunta para a API quem é
  useEffect(() => {
    quandoSessaoExpirar(sair);

    if (!tokenSalvo.ler()) {
      setCarregando(false);
      return;
    }
    api
      .get<Sessao>('/auth/eu')
      .then(setSessao)
      .catch(() => tokenSalvo.apagar())
      .finally(() => setCarregando(false));
  }, []);

  // Troca os dados da barbearia na sessão (ex.: novo horário da agenda),
  // para as telas já usarem os valores novos sem precisar sair e entrar
  function atualizarBarbearia(barbearia: Barbearia) {
    setSessao((atual) => (atual ? { ...atual, barbearia } : atual));
  }

  async function entrar(email: string, senha: string) {
    const resposta = await api.post<RespostaLogin>('/auth/login', { email, senha });
    tokenSalvo.salvar(resposta.token);
    setSessao({ usuario: resposta.usuario, barbearia: resposta.barbearia });
  }

  return (
    <AuthContext.Provider value={{ sessao, carregando, entrar, sair, atualizarBarbearia }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const valor = useContext(AuthContext);
  if (!valor) throw new Error('useAuth precisa estar dentro do AuthProvider');
  return valor;
}
