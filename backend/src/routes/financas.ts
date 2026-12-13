import { Router } from 'express';
import { pool } from '../db/pool.js';
import { autenticar, usuarioLogado } from '../middleware/auth.js';
import { ErroHttp } from '../middleware/erros.js';
import { dataObrigatoria } from '../utils/validacao.js';

export const financasRouter = Router();
financasRouter.use(autenticar);

// GET /api/financas?inicio=2026-12-01&fim=2026-12-31
// São as consultas do 04_consultas_financas.sql, agora com parâmetros ($1, $2, $3).
// Só entram atendimentos CONCLUÍDOS.
financasRouter.get('/', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const inicio = dataObrigatoria(req.query.inicio, 'a data de início');
  const fim = dataObrigatoria(req.query.fim, 'a data de fim');
  if (fim < inicio) throw new ErroHttp(400, 'A data de fim precisa ser depois da data de início.');

  const parametros = [barbeariaId, inicio, fim];
  const filtro = `v.barbearia_id = $1 AND v.status = 'CONCLUIDO' AND v.data BETWEEN $2 AND $3`;

  // As 4 consultas rodam ao mesmo tempo (Promise.all), em vez de uma depois da outra
  const [resumo, porFormaPagamento, porServico, porDia] = await Promise.all([
    pool.query(
      `SELECT COALESCE(sum(v.valor_total), 0)::NUMERIC(10,2) AS "totalFaturado",
              count(*)::int                                  AS atendimentos,
              COALESCE(round(avg(v.valor_total), 2), 0)      AS "ticketMedio"
       FROM vw_atendimentos v WHERE ${filtro}`,
      parametros
    ),
    pool.query(
      `SELECT v.forma_pagamento     AS "formaPagamento",
              count(*)::int         AS atendimentos,
              sum(v.valor_total)    AS total,
              round(100 * sum(v.valor_total) / NULLIF(sum(sum(v.valor_total)) OVER (), 0), 1) AS percentual
       FROM vw_atendimentos v WHERE ${filtro}
       GROUP BY v.forma_pagamento
       ORDER BY total DESC`,
      parametros
    ),
    pool.query(
      `SELECT s.nome                AS servico,
              count(*)::int         AS vezes,
              sum(x.preco_cobrado)  AS total
       FROM agendamento_servicos x
       JOIN vw_atendimentos v ON v.id = x.agendamento_id
       JOIN servicos s        ON s.id = x.servico_id
       WHERE ${filtro}
       GROUP BY s.nome
       ORDER BY total DESC`,
      parametros
    ),
    pool.query(
      `SELECT v.data, count(*)::int AS atendimentos, sum(v.valor_total) AS total
       FROM vw_atendimentos v WHERE ${filtro}
       GROUP BY v.data
       ORDER BY v.data`,
      parametros
    ),
  ]);

  res.json({
    periodo: { inicio, fim },
    resumo: resumo.rows[0],
    porFormaPagamento: porFormaPagamento.rows,
    porServico: porServico.rows,
    porDia: porDia.rows,
  });
});