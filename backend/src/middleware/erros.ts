import type { NextFunction, Request, Response } from 'express';

// Erro "esperado", com o código HTTP que deve voltar para o site.
// Exemplo: throw new ErroHttp(401, 'E-mail ou senha incorretos.');
export class ErroHttp extends Error {
  constructor(public status: number, mensagem: string) {
    super(mensagem);
  }
}

// Quando o BANCO recusa um dado (uma regra do 01_criacao_tabelas.sql),
// ele informa o nome da regra. Aqui cada regra vira uma mensagem amigável.
const MENSAGENS_DO_BANCO: Record<string, [number, string]> = {
  servicos_nome_unico:             [409, 'Já existe um serviço com esse nome.'],
  servicos_nome_preenchido:        [400, 'Informe o nome do serviço.'],
  servicos_preco_positivo:         [400, 'O preço não pode ser negativo.'],
  agendamentos_horario_unico:      [409, 'Já existe um cliente marcado nesse horário.'],
  agendamentos_hora_cheia:         [400, 'Os horários são sempre em hora cheia (9:00, 10:00...).'],
  agendamentos_cliente_preenchido: [400, 'Informe o nome do cliente.'],
  agendamentos_pagamento_valido:   [400, 'Forma de pagamento inválida.'],
  agendamentos_status_pagamento:   [400, 'Para concluir o atendimento, informe a forma de pagamento.'],
  agserv_preco_positivo:           [400, 'O valor cobrado não pode ser negativo.'],
  agserv_servico:                  [400, 'Serviço inválido.'],
  barbearias_faixa_horario:        [400, 'O horário de início precisa ser antes do horário de fim.'],
};

// Último "middleware" da API: recebe QUALQUER erro das rotas e responde em JSON.
// No Express 5, erros dentro de funções async chegam aqui sozinhos.
export function tratarErros(erro: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (erro instanceof ErroHttp) {
    res.status(erro.status).json({ erro: erro.message });
    return;
  }

  // Uma regra do banco foi quebrada?
  const restricao = (erro as { constraint?: string } | null)?.constraint;
  if (restricao && MENSAGENS_DO_BANCO[restricao]) {
    const [status, mensagem] = MENSAGENS_DO_BANCO[restricao];
    res.status(status).json({ erro: mensagem });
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