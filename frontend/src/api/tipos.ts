// Formato dos dados que a API devolve (o mesmo das rotas do backend)

export interface Usuario {
  id: number;
  nome: string;
  email: string;
}

export interface Barbearia {
  id: number;
  nome: string;
  corPrimaria: string;
  logoUrl: string | null;
  horaInicio: number;
  horaFim: number;
}

export interface RespostaLogin {
  token: string;
  usuario: Usuario;
  barbearia: Barbearia;
}
