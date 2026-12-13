import type { NextFunction, Request, Response } from 'express';
import { lerToken, type UsuarioLogado } from '../auth/token.js';
import { ErroHttp } from './erros.js';

// Ensina ao TypeScript que toda requisição pode ter "req.usuario"
declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioLogado;
    }
  }
}

// Protege as rotas: só passa quem mandar um token válido no cabeçalho
//   Authorization: Bearer <token>
export function autenticar(req: Request, _res: Response, next: NextFunction) {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');

  if (tipo !== 'Bearer' || !token) {
    throw new ErroHttp(401, 'Faça login para continuar.');
  }

  try {
    req.usuario = lerToken(token);
  } catch {
    throw new ErroHttp(401, 'Sessão expirada. Faça login novamente.');
  }

  next();
}

// Atalho para as rotas protegidas: devolve o usuário logado (com o barbeariaId)
export function usuarioLogado(req: Request): UsuarioLogado {
  if (!req.usuario) throw new ErroHttp(401, 'Faça login para continuar.');
  return req.usuario;
}