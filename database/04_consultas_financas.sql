-- =====================================================================
-- IMPÉRIO DO CORTE - 04: View de atendimentos e consultas de finanças
-- ---------------------------------------------------------------------
-- Rode DEPOIS do 01 e do 02.
-- ATENÇÃO: o 01 apaga as tabelas com CASCADE, e isso apaga a view junto.
-- Sempre que rodar o 01 de novo, rode este script também.
--
-- Como usar no pgAdmin: rode o script inteiro uma vez (cria a view).
-- Depois, para ver cada consulta, selecione só ela com o mouse e aperte F5.
-- =====================================================================

SET TIME ZONE 'America/Sao_Paulo';


-- ---------------------------------------------------------------------
-- VIEW: uma linha por agendamento, já com os serviços e o valor total.
-- Uma view é uma "consulta salva com nome": usamos como se fosse uma tabela.
-- A API vai usar esta view na agenda e nas finanças.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_atendimentos AS
SELECT a.id,
       a.barbearia_id,
       a.data,
       a.hora,
       a.cliente_nome,
       a.status,
       a.forma_pagamento,
       a.observacao,
       a.concluido_em,
       COALESCE(string_agg(s.nome, ' + ' ORDER BY s.nome), '') AS servicos,
       COALESCE(sum(x.preco_cobrado), 0)::NUMERIC(10,2)        AS valor_total
FROM agendamentos a
LEFT JOIN agendamento_servicos x ON x.agendamento_id = a.id
LEFT JOIN servicos s             ON s.id = x.servico_id
GROUP BY a.id;


-- =====================================================================
-- CONSULTAS DE FINANÇAS
-- Todas começam com o bloco "p" (parâmetros): troque ali a barbearia
-- e o período. Por padrão: Império do Corte, últimos 30 dias.
-- Só entram atendimentos CONCLUÍDOS (os que foram pagos).
-- =====================================================================

-- 1) RESUMO DO PERÍODO: total faturado, número de atendimentos e ticket médio
WITH p AS (
    SELECT (SELECT id FROM barbearias WHERE nome = 'Império do Corte') AS barbearia_id,
           CURRENT_DATE - 30 AS inicio,
           CURRENT_DATE      AS fim
)
SELECT COALESCE(sum(v.valor_total), 0)::NUMERIC(10,2)        AS total_faturado,
       count(*)                                              AS atendimentos,
       COALESCE(round(avg(v.valor_total), 2), 0)              AS ticket_medio
FROM vw_atendimentos v, p
WHERE v.barbearia_id = p.barbearia_id
  AND v.status = 'CONCLUIDO'
  AND v.data BETWEEN p.inicio AND p.fim;


-- 2) POR FORMA DE PAGAMENTO (com a porcentagem de cada uma)
WITH p AS (
    SELECT (SELECT id FROM barbearias WHERE nome = 'Império do Corte') AS barbearia_id,
           CURRENT_DATE - 30 AS inicio,
           CURRENT_DATE      AS fim
)
SELECT v.forma_pagamento,
       count(*)                                                   AS atendimentos,
       sum(v.valor_total)                                         AS total,
       round(100 * sum(v.valor_total) / sum(sum(v.valor_total)) OVER (), 1) AS percentual
FROM vw_atendimentos v, p
WHERE v.barbearia_id = p.barbearia_id
  AND v.status = 'CONCLUIDO'
  AND v.data BETWEEN p.inicio AND p.fim
GROUP BY v.forma_pagamento
ORDER BY total DESC;


-- 3) POR SERVIÇO: quantas vezes cada um foi feito e quanto rendeu
WITH p AS (
    SELECT (SELECT id FROM barbearias WHERE nome = 'Império do Corte') AS barbearia_id,
           CURRENT_DATE - 30 AS inicio,
           CURRENT_DATE      AS fim
)
SELECT s.nome                AS servico,
       count(*)              AS vezes,
       sum(x.preco_cobrado)  AS total
FROM agendamento_servicos x
JOIN agendamentos a ON a.id = x.agendamento_id
JOIN servicos s     ON s.id = x.servico_id
JOIN p              ON a.barbearia_id = p.barbearia_id
WHERE a.status = 'CONCLUIDO'
  AND a.data BETWEEN p.inicio AND p.fim
GROUP BY s.nome
ORDER BY total DESC;


-- 4) POR DIA: o faturamento de cada dia (vai virar um gráfico na tela)
WITH p AS (
    SELECT (SELECT id FROM barbearias WHERE nome = 'Império do Corte') AS barbearia_id,
           CURRENT_DATE - 30 AS inicio,
           CURRENT_DATE      AS fim
)
SELECT v.data,
       count(*)           AS atendimentos,
       sum(v.valor_total) AS total
FROM vw_atendimentos v, p
WHERE v.barbearia_id = p.barbearia_id
  AND v.status = 'CONCLUIDO'
  AND v.data BETWEEN p.inicio AND p.fim
GROUP BY v.data
ORDER BY v.data;