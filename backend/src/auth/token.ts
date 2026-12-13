import jwt from 'jsonwebtoken';

// O que vai guardado DENTRO do token de login
export interface UsuarioLogado {
  usuarioId: number;
  barbeariaId: number;
  nome: string;
}

const SEGREDO = process.env.JWT_SECRET;
if (!SEGREDO) {
  throw new Error('JWT_SECRET não foi definida no arquivo .env');
}

// Quanto tempo o login vale antes de pedir a senha de novo
const VALIDADE = '7d';

export function gerarToken(usuario: UsuarioLogado): string {
  return jwt.sign(usuario, SEGREDO!, { expiresIn: VALIDADE });
}

// Confere a assinatura e a validade. Se o token for falso ou vencido, dá erro.
export function lerToken(token: string): UsuarioLogado {
  const dados = jwt.verify(token, SEGREDO!) as jwt.JwtPayload & UsuarioLogado;
  return { usuarioId: dados.usuarioId, barbeariaId: dados.barbeariaId, nome: dados.nome };
}