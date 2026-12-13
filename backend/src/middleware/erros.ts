import type { NextFunction, Request, Response } from 'express';

// Erro "esperado", com o código HTTP que deve voltar para o site.
// Exemplo: throw new ErroHttp(401, 'E-mail ou senha incorretos.');
export class ErroHttp extends Error {
  constructor(public status: number, mensagem: string) {
    super(mensagem);
  }
}

// Último "middleware" da API: recebe QUALQUER erro das rotas e responde em JSON.
// No Express 5, erros dentro de funções async chegam aqui sozinhos.
export function tratarErros(erro: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (erro instanceof ErroHttp) {
    res.status(erro.status).json({ erro: erro.message });
    return;
  }

  // Corpo da requisição com JSON mal escrito (erro do próprio express.json)
  if (typeof erro === 'object' && erro !== null && (erro as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ erro: 'Dados enviados em formato inválido.' });
    return;
  }

  // Erro inesperado: o detalhe fica só no terminal, nunca vai para o site
  console.error('Erro inesperado:', erro);
  res.status(500).json({ erro: 'Erro interno no servidor.' });
}