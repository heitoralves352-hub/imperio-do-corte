-- =====================================================================
-- IMPÉRIO DO CORTE - 02: Dados de exemplo (povoamento)
-- ---------------------------------------------------------------------
-- Rode DEPOIS do 01_criacao_tabelas.sql.
-- ATENÇÃO: este script APAGA todos os dados antes de inserir os exemplos.
--
-- Usuários de teste (senha de ambos: imperio123)
--   imperio@example.com  -> Império do Corte
--   teste@example.com    -> Barbearia Teste (serve para testar o multiempresa)
-- A senha está guardada como hash bcrypt. Troque antes de usar com dados reais.
-- =====================================================================

-- As datas dos exemplos usam o horário de Brasília (e não o do servidor).
SET TIME ZONE 'America/Sao_Paulo';

-- Apaga os dados e reinicia a contagem dos ids (1, 2, 3...)
TRUNCATE agendamento_servicos, agendamentos, servicos, usuarios, barbearias RESTART IDENTITY CASCADE;


-- ---------------------------------------------------------------------
-- Barbearias
-- ---------------------------------------------------------------------
INSERT INTO barbearias (nome, cor_primaria) VALUES
    ('Império do Corte', '#C9A227'),
    ('Barbearia Teste',  '#3B82F6');


-- ---------------------------------------------------------------------
-- Usuários (um barbeiro em cada barbearia)
-- ---------------------------------------------------------------------
INSERT INTO usuarios (barbearia_id, nome, email, senha_hash) VALUES
    ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), 'Barbeiro Império', 'imperio@example.com',
     '$2a$10$.U4029QGESDInseMYo2LIOFojOhfBEkqvalluGOQLdCPfkj.dfHby'),
    ((SELECT id FROM barbearias WHERE nome = 'Barbearia Teste'),  'Barbeiro Teste',   'teste@example.com',
     '$2a$10$.U4029QGESDInseMYo2LIOFojOhfBEkqvalluGOQLdCPfkj.dfHby');


-- ---------------------------------------------------------------------
-- Serviços (preços de exemplo, até chegar a tabela real)
-- ---------------------------------------------------------------------
INSERT INTO servicos (barbearia_id, nome, preco)
SELECT id, s.nome, s.preco
FROM barbearias,
     (VALUES ('Cabelo', 35.00), ('Barba', 25.00), ('Sobrancelha', 10.00)) AS s (nome, preco)
WHERE barbearias.nome = 'Império do Corte';

INSERT INTO servicos (barbearia_id, nome, preco)
SELECT id, s.nome, s.preco
FROM barbearias,
     (VALUES ('Cabelo', 40.00), ('Barba', 30.00)) AS s (nome, preco)
WHERE barbearias.nome = 'Barbearia Teste';


-- ---------------------------------------------------------------------
-- Agendamentos
-- Cada bloco abaixo cria um agendamento (INSERT ... RETURNING) e, no
-- mesmo comando, grava os serviços dele com o preço da tabela.
-- As datas são relativas a HOJE, para os exemplos sempre aparecerem
-- na agenda: ontem (concluídos), hoje e amanhã (agendados).
-- ---------------------------------------------------------------------

-- ONTEM: atendimentos concluídos (alimentam a tela de Finanças)
WITH ag AS (
    INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome, status, forma_pagamento, concluido_em)
    VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'),
            CURRENT_DATE - 1, '09:00', 'Carlos', 'CONCLUIDO', 'PIX', (CURRENT_DATE - 1) + TIME '10:00')
    RETURNING id, barbearia_id
)
INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
SELECT ag.id, s.id, ag.barbearia_id, s.preco
FROM ag JOIN servicos s ON s.barbearia_id = ag.barbearia_id AND s.nome IN ('Cabelo', 'Barba');

WITH ag AS (
    INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome, status, forma_pagamento, concluido_em)
    VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'),
            CURRENT_DATE - 1, '10:00', 'Marcos', 'CONCLUIDO', 'DINHEIRO', (CURRENT_DATE - 1) + TIME '11:00')
    RETURNING id, barbearia_id
)
INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
SELECT ag.id, s.id, ag.barbearia_id, s.preco
FROM ag JOIN servicos s ON s.barbearia_id = ag.barbearia_id AND s.nome IN ('Cabelo');

WITH ag AS (
    INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome, status, forma_pagamento, concluido_em)
    VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'),
            CURRENT_DATE - 1, '14:00', 'Rafael', 'CONCLUIDO', 'DEBITO', (CURRENT_DATE - 1) + TIME '15:00')
    RETURNING id, barbearia_id
)
INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
SELECT ag.id, s.id, ag.barbearia_id, s.preco
FROM ag JOIN servicos s ON s.barbearia_id = ag.barbearia_id AND s.nome IN ('Barba');

-- Exemplo de desconto: o Cabelo saiu por 30,00 em vez de 35,00
WITH ag AS (
    INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome, status, forma_pagamento, concluido_em, observacao)
    VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'),
            CURRENT_DATE - 1, '16:00', 'Lucas', 'CONCLUIDO', 'CREDITO', (CURRENT_DATE - 1) + TIME '17:00',
            'Desconto de R$ 5 no cabelo')
    RETURNING id, barbearia_id
)
INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
SELECT ag.id, s.id, ag.barbearia_id,
       CASE WHEN s.nome = 'Cabelo' THEN 30.00 ELSE s.preco END
FROM ag JOIN servicos s ON s.barbearia_id = ag.barbearia_id AND s.nome IN ('Cabelo', 'Sobrancelha');

-- HOJE: agendados (com e sem serviços escolhidos)
WITH ag AS (
    INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
    VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), CURRENT_DATE, '10:00', 'João')
    RETURNING id, barbearia_id
)
INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
SELECT ag.id, s.id, ag.barbearia_id, s.preco
FROM ag JOIN servicos s ON s.barbearia_id = ag.barbearia_id AND s.nome IN ('Cabelo');

-- Sem serviços: o cliente ainda não disse o que vai fazer
INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), CURRENT_DATE, '15:00', 'Pedro');

WITH ag AS (
    INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
    VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), CURRENT_DATE, '18:00', 'Felipe')
    RETURNING id, barbearia_id
)
INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
SELECT ag.id, s.id, ag.barbearia_id, s.preco
FROM ag JOIN servicos s ON s.barbearia_id = ag.barbearia_id AND s.nome IN ('Cabelo', 'Barba');

-- AMANHÃ
INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), CURRENT_DATE + 1, '09:00', 'André');

-- BARBEARIA TESTE: mesmo dia e mesmo horário do João (10:00).
-- É permitido, porque são barbearias diferentes.
WITH ag AS (
    INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
    VALUES ((SELECT id FROM barbearias WHERE nome = 'Barbearia Teste'), CURRENT_DATE, '10:00', 'Cliente da Teste')
    RETURNING id, barbearia_id
)
INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
SELECT ag.id, s.id, ag.barbearia_id, s.preco
FROM ag JOIN servicos s ON s.barbearia_id = ag.barbearia_id AND s.nome IN ('Cabelo');


-- ---------------------------------------------------------------------
-- Conferência: quantas linhas ficou em cada tabela
-- Esperado: barbearias 2, usuarios 2, servicos 5, agendamentos 9, agendamento_servicos 10
-- ---------------------------------------------------------------------
SELECT 'barbearias' AS tabela, count(*) AS linhas FROM barbearias
UNION ALL SELECT 'usuarios',             count(*) FROM usuarios
UNION ALL SELECT 'servicos',             count(*) FROM servicos
UNION ALL SELECT 'agendamentos',         count(*) FROM agendamentos
UNION ALL SELECT 'agendamento_servicos', count(*) FROM agendamento_servicos;