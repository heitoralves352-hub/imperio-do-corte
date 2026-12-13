import { Router } from 'express';
import type { PoolClient } from 'pg';
import { pool } from '../db/pool.js';
import { emTransacao } from '../db/transacao.js';
import { autenticar, usuarioLogado } from '../middleware/auth.js';
import { ErroHttp } from '../middleware/erros.js';
import {
  dataObrigatoria, horaObrigatoria, idDaRota, listaDeIds, textoObrigatorio, textoOpcional,
  dinheiroObrigatorio,
} from '../utils/validacao.js';

export const agendamentosRouter = Router();
agendamentosRouter.use(autenticar);

const FORMAS_PAGAMENTO = ['DINHEIRO', 'PIX', 'DEBITO', 'CREDITO'];
const NAO_ENCONTRADO = 'Agendamento não encontrado.';

// Uma linha por agendamento, com a lista de serviços e o total.
// Os apelidos entre aspas ("clienteNome") já saem no formato que o site usa.
const SELECT_AGENDAMENTOS = `
  SELECT a.id,
         a.data,
         to_char(a.hora, 'HH24:MI')  AS hora,
         a.cliente_nome              AS "clienteNome",
         a.status,
         a.forma_pagamento           AS "formaPagamento",
         a.observacao,
         a.concluido_em              AS "concluidoEm",
         COALESCE(
           json_agg(json_build_object('servicoId', s.id, 'nome', s.nome, 'precoCobrado', x.preco_cobrado)
                    ORDER BY s.nome) FILTER (WHERE s.id IS NOT NULL),
           '[]'
         )                                                   AS servicos,
         COALESCE(sum(x.preco_cobrado), 0)::NUMERIC(10,2)    AS "valorTotal"
  FROM agendamentos a
  LEFT JOIN agendamento_servicos x ON x.agendamento_id = a.id
  LEFT JOIN servicos s             ON s.id = x.servico_id
`;

// Busca um agendamento da barbearia (ou dá 404)
async function buscarAgendamento(barbeariaId: number, id: number, cliente: PoolClient | typeof pool = pool) {
  const { rows } = await cliente.query(
    `${SELECT_AGENDAMENTOS} WHERE a.id = $1 AND a.barbearia_id = $2 GROUP BY a.id`,
    [id, barbeariaId]
  );
  if (!rows[0]) throw new ErroHttp(404, NAO_ENCONTRADO);
  return rows[0];
}

// Confere se a hora está dentro da agenda da barbearia (ex.: 7h às 22h)
async function conferirHorarioDaAgenda(barbeariaId: number, hora: number, cliente: PoolClient) {
  const { rows } = await cliente.query(
    'SELECT hora_inicio, hora_fim FROM barbearias WHERE id = $1',
    [barbeariaId]
  );
  const { hora_inicio, hora_fim } = rows[0];
  if (hora < hora_inicio || hora >= hora_fim) {
    throw new ErroHttp(400, `A agenda vai das ${hora_inicio}h às ${hora_fim}h.`);
  }
}

// Grava os serviços escolhidos com o PREÇO ATUAL da tabela (só serviços ativos desta barbearia)
async function gravarServicosComPrecoDaTabela(
  cliente: PoolClient, barbeariaId: number, agendamentoId: number, servicoIds: number[]
) {
  await cliente.query('DELETE FROM agendamento_servicos WHERE agendamento_id = $1', [agendamentoId]);
  if (servicoIds.length === 0) return;

  const { rowCount } = await cliente.query(
    `INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
     SELECT $1, s.id, s.barbearia_id, s.preco
     FROM servicos s
     WHERE s.barbearia_id = $2 AND s.ativo AND s.id = ANY($3::int[])`,
    [agendamentoId, barbeariaId, servicoIds]
  );
  if (rowCount !== servicoIds.length) {
    throw new ErroHttp(400, 'Um dos serviços escolhidos não existe ou está desativado.');
  }
}

// Lê e confere os dados de um agendamento enviados pelo site
function lerDadosDoAgendamento(corpo: any) {
  return {
    data: dataObrigatoria(corpo?.data),
    hora: horaObrigatoria(corpo?.hora),
    clienteNome: textoObrigatorio(corpo?.clienteNome, 'Informe o nome do cliente.'),
    observacao: textoOpcional(corpo?.observacao),
    servicoIds: listaDeIds(corpo?.servicoIds, 'servicoIds'),
  };
}

// ---------------------------------------------------------------------
// GET /api/agendamentos?inicio=2026-12-15               -> agenda do dia
// GET /api/agendamentos?inicio=2026-12-14&fim=2026-12-20 -> agenda da semana
// ---------------------------------------------------------------------
agendamentosRouter.get('/', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const inicio = dataObrigatoria(req.query.inicio, 'a data de início');
  const fim = req.query.fim === undefined ? inicio : dataObrigatoria(req.query.fim, 'a data de fim');

  const dias = (Date.parse(fim) - Date.parse(inicio)) / 86_400_000;
  if (dias < 0) throw new ErroHttp(400, 'A data de fim precisa ser depois da data de início.');
  if (dias > 62) throw new ErroHttp(400, 'Escolha um período de até 2 meses.');

  const { rows } = await pool.query(
    `${SELECT_AGENDAMENTOS}
     WHERE a.barbearia_id = $1 AND a.data BETWEEN $2 AND $3
     GROUP BY a.id
     ORDER BY a.data, a.hora`,
    [barbeariaId, inicio, fim]
  );
  res.json(rows);
});

// GET /api/agendamentos/5
agendamentosRouter.get('/:id', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const id = idDaRota(req.params.id, NAO_ENCONTRADO);
  res.json(await buscarAgendamento(barbeariaId, id));
});

// ---------------------------------------------------------------------
// POST /api/agendamentos  -> agendar
// { "data": "2026-12-15", "hora": "14:00", "clienteNome": "João",
//   "servicoIds": [1, 2], "observacao": "opcional" }
// ---------------------------------------------------------------------
agendamentosRouter.post('/', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const dados = lerDadosDoAgendamento(req.body);

  const agendamento = await emTransacao(async (cliente) => {
    await conferirHorarioDaAgenda(barbeariaId, dados.hora, cliente);

    const { rows } = await cliente.query(
      `INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome, observacao)
       VALUES ($1, $2, make_time($3, 0, 0), $4, $5)
       RETURNING id`,
      [barbeariaId, dados.data, dados.hora, dados.clienteNome, dados.observacao]
    );
    const id = rows[0].id;

    await gravarServicosComPrecoDaTabela(cliente, barbeariaId, id, dados.servicoIds);
    return buscarAgendamento(barbeariaId, id, cliente);
  });

  res.status(201).json(agendamento);
});

// ---------------------------------------------------------------------
// PUT /api/agendamentos/5  -> editar (só enquanto estiver AGENDADO)
// Mesmo corpo do POST.
// ---------------------------------------------------------------------
agendamentosRouter.put('/:id', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const id = idDaRota(req.params.id, NAO_ENCONTRADO);
  const dados = lerDadosDoAgendamento(req.body);

  const agendamento = await emTransacao(async (cliente) => {
    const atual = await buscarAgendamento(barbeariaId, id, cliente);
    if (atual.status === 'CONCLUIDO') {
      throw new ErroHttp(409, 'Este atendimento já foi concluído e não pode ser editado.');
    }
    await conferirHorarioDaAgenda(barbeariaId, dados.hora, cliente);

    await cliente.query(
      `UPDATE agendamentos
       SET data = $3, hora = make_time($4, 0, 0), cliente_nome = $5, observacao = $6
       WHERE id = $1 AND barbearia_id = $2`,
      [id, barbeariaId, dados.data, dados.hora, dados.clienteNome, dados.observacao]
    );

    await gravarServicosComPrecoDaTabela(cliente, barbeariaId, id, dados.servicoIds);
    return buscarAgendamento(barbeariaId, id, cliente);
  });

  res.json(agendamento);
});

// ---------------------------------------------------------------------
// POST /api/agendamentos/5/concluir  -> registrar o atendimento feito
// { "formaPagamento": "PIX",
//   "servicos": [ { "servicoId": 1, "precoCobrado": 35 },
//                 { "servicoId": 2, "precoCobrado": 20 } ] }
// O preço pode ser diferente da tabela (ex.: um desconto).
// ---------------------------------------------------------------------
agendamentosRouter.post('/:id/concluir', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const id = idDaRota(req.params.id, NAO_ENCONTRADO);

  const formaPagamento = String(req.body?.formaPagamento ?? '').trim().toUpperCase();
  if (!FORMAS_PAGAMENTO.includes(formaPagamento)) {
    throw new ErroHttp(400, 'Escolha a forma de pagamento: Dinheiro, Pix, Débito ou Crédito.');
  }

  const servicosRecebidos: unknown = req.body?.servicos;
  if (!Array.isArray(servicosRecebidos) || servicosRecebidos.length === 0) {
    throw new ErroHttp(400, 'Marque pelo menos um serviço feito.');
  }
  const servicos = servicosRecebidos.map((item: any) => ({
    servicoId: listaDeIds([item?.servicoId], 'servicoId')[0],
    precoCobrado: dinheiroObrigatorio(item?.precoCobrado, 'o valor cobrado'),
  }));
  if (new Set(servicos.map((s) => s.servicoId)).size !== servicos.length) {
    throw new ErroHttp(400, 'O mesmo serviço foi marcado duas vezes.');
  }

  const agendamento = await emTransacao(async (cliente) => {
    const atual = await buscarAgendamento(barbeariaId, id, cliente);
    if (atual.status === 'CONCLUIDO') {
      throw new ErroHttp(409, 'Este atendimento já foi concluído.');
    }

    await cliente.query('DELETE FROM agendamento_servicos WHERE agendamento_id = $1', [id]);
    for (const s of servicos) {
      // A chave estrangeira composta garante que o serviço é DESTA barbearia
      await cliente.query(
        `INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
         VALUES ($1, $2, $3, $4)`,
        [id, s.servicoId, barbeariaId, s.precoCobrado]
      );
    }

    await cliente.query(
      `UPDATE agendamentos
       SET status = 'CONCLUIDO', forma_pagamento = $3, concluido_em = now()
       WHERE id = $1 AND barbearia_id = $2`,
      [id, barbeariaId, formaPagamento]
    );
    return buscarAgendamento(barbeariaId, id, cliente);
  });

  res.json(agendamento);
});

// ---------------------------------------------------------------------
// DELETE /api/agendamentos/5  -> desmarcar (libera o horário)
// Atendimento CONCLUÍDO não pode ser desmarcado: ele já faz parte das finanças.
// ---------------------------------------------------------------------
agendamentosRouter.delete('/:id', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const id = idDaRota(req.params.id, NAO_ENCONTRADO);

  const { rows } = await pool.query(
    `DELETE FROM agendamentos
     WHERE id = $1 AND barbearia_id = $2 AND status = 'AGENDADO'
     RETURNING id`,
    [id, barbeariaId]
  );

  if (!rows[0]) {
    // Não apagou: ou não existe, ou já foi concluído
    const atual = await buscarAgendamento(barbeariaId, id);
    if (atual.status === 'CONCLUIDO') {
      throw new ErroHttp(409, 'Atendimento concluído não pode ser desmarcado.');
    }
  }
  res.status(204).send();
});