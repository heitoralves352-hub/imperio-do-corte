-- =====================================================================
-- IMPÉRIO DO CORTE - 05: Preparar o banco para o uso real (rode UMA vez)
-- ---------------------------------------------------------------------
-- Rode ANTES de o barbeiro começar a usar o sistema de verdade.
-- O que faz:
--   1. Apaga TODOS os agendamentos (os de exemplo e os dos seus testes).
--      Os serviços de cada agendamento vão junto (ON DELETE CASCADE).
--   2. Apaga a "Barbearia Teste" inteira (serviços, usuário e barbearia).
-- O que NÃO faz:
--   - Não mexe na barbearia Império do Corte, no usuário dela nem na
--     tabela de preços (os preços são ajustados pela tela Serviços).
--
-- ATENÇÃO: depois que o barbeiro começar a usar, NÃO rode este script
-- de novo, porque ele apagaria os atendimentos reais.
-- Tudo roda numa transação: se algum passo falhar, nada é apagado.
-- =====================================================================

BEGIN;

-- 1. Agendamentos de teste (e os serviços deles, pelo CASCADE)
DELETE FROM agendamentos;

-- 2. Barbearia Teste: primeiro o que depende dela, depois ela
DELETE FROM servicos
WHERE barbearia_id = (SELECT id FROM barbearias WHERE nome = 'Barbearia Teste');

DELETE FROM usuarios
WHERE barbearia_id = (SELECT id FROM barbearias WHERE nome = 'Barbearia Teste');

DELETE FROM barbearias
WHERE nome = 'Barbearia Teste';

COMMIT;


-- ---------------------------------------------------------------------
-- Conferência
-- Esperado: barbearias 1, usuarios 1, agendamentos 0, agendamento_servicos 0
-- (servicos = os da tabela do Império do Corte)
-- ---------------------------------------------------------------------
SELECT 'barbearias' AS tabela, count(*) AS quantidade FROM barbearias
UNION ALL SELECT 'usuarios',             count(*) FROM usuarios
UNION ALL SELECT 'servicos',             count(*) FROM servicos
UNION ALL SELECT 'agendamentos',         count(*) FROM agendamentos
UNION ALL SELECT 'agendamento_servicos', count(*) FROM agendamento_servicos;

-- A senha ainda é a de exemplo (imperio123)? Esperado: "senha trocada".
-- Se aparecer "SENHA DE EXEMPLO", troque antes de entregar ao barbeiro
-- (passo a passo no README, seção "Trocar a senha").
SELECT nome,
       email,
       CASE WHEN senha_hash = '$2a$10$.U4029QGESDInseMYo2LIOFojOhfBEkqvalluGOQLdCPfkj.dfHby'
            THEN 'SENHA DE EXEMPLO - TROQUE!'
            ELSE 'senha trocada'
       END AS situacao_da_senha
FROM usuarios;
