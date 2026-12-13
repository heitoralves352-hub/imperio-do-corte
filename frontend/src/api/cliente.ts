// Toda conversa com a API passa por aqui.
// O endereço vem do arquivo .env (VITE_API_URL).
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

const CHAVE_TOKEN = 'imperio.token';

export const tokenSalvo = {
  ler: () => localStorage.getItem(CHAVE_TOKEN),
  salvar: (token: string) => localStorage.setItem(CHAVE_TOKEN, token),
  apagar: () => localStorage.removeItem(CHAVE_TOKEN),
};

// Erro vindo da API, já com a mensagem em português que ela mandou
export class ErroApi extends Error {
  status: number;
  constructor(status: number, mensagem: string) {
    super(mensagem);
    this.status = status;
  }
}

// Quem quiser saber quando o login venceu (o AuthContext) se registra aqui
let aoSessaoExpirar: (() => void) | null = null;
export function quandoSessaoExpirar(funcao: () => void) {
  aoSessaoExpirar = funcao;
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';

async function pedir<T>(metodo: Metodo, caminho: string, corpo?: unknown): Promise<T> {
  const token = tokenSalvo.ler();

  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method: metodo,
      headers: {
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ErroApi(0, 'Sem conexão com o servidor. Verifique a internet e tente de novo.');
  }

  // 204 = deu certo, sem conteúdo (ex.: desmarcar)
  if (resposta.status === 204) return undefined as T;

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    // Token vencido ou inválido em uma rota protegida: volta para o login
    if (resposta.status === 401 && token) aoSessaoExpirar?.();
    throw new ErroApi(resposta.status, dados?.erro ?? 'Algo deu errado. Tente de novo.');
  }
  return dados as T;
}

export const api = {
  get: <T>(caminho: string) => pedir<T>('GET', caminho),
  post: <T>(caminho: string, corpo?: unknown) => pedir<T>('POST', caminho, corpo ?? {}),
  put: <T>(caminho: string, corpo: unknown) => pedir<T>('PUT', caminho, corpo),
  delete: (caminho: string) => pedir<void>('DELETE', caminho),
};
