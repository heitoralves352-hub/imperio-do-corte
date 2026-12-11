-- =====================================================================
-- IMPÉRIO DO CORTE - 03: Testes das regras do banco
-- ---------------------------------------------------------------------
-- Rode DEPOIS do 01 e do 02. O script tenta "quebrar" cada regra e
-- mostra uma tabela com o resultado de cada teste.
-- Nenhum dado é alterado: tudo o que os testes fazem é desfeito.
-- Esperado: TODAS as linhas começando com "OK".
-- =====================================================================

SET TIME ZONE 'America/Sao_Paulo';

-- Função auxiliar TEMPORÁRIA (some sozinha ao fechar a conexão).
-- Ela executa um comando SQL, desfaz tudo e diz se o banco bloqueou ou permitiu.
--   p_deve_bloquear = true  -> o teste passa se o banco RECUSAR o comando
--   p_deve_bloquear = false -> o teste passa se o banco ACEITAR o comando
CREATE OR REPLACE FUNCTION pg_temp.testar(p_regra TEXT, p_sql TEXT, p_deve_bloquear BOOLEAN DEFAULT TRUE)
RETURNS TABLE (regra TEXT, resultado TEXT)
LANGUAGE plpgsql AS $$
BEGIN
    regra := p_regra;
    BEGIN
        EXECUTE p_sql;
        -- Se chegou aqui, o comando funcionou. Este erro "de mentira"
        -- serve só para DESFAZER o que o comando fez.
        RAISE EXCEPTION 'desfazer' USING ERRCODE = 'TST01';
    EXCEPTION
        WHEN SQLSTATE 'TST01' THEN
            resultado := CASE WHEN p_deve_bloquear THEN 'FALHOU: o banco aceitou'
                              ELSE 'OK: permitido' END;
        WHEN OTHERS THEN
            resultado := CASE WHEN p_deve_bloquear THEN 'OK: bloqueado (' || SQLERRM || ')'
                              ELSE 'FALHOU: ' || SQLERRM END;
    END;
    RETURN NEXT;
END;
$$;


-- ---------------------------------------------------------------------
-- Os testes. Os comandos ficam entre $q$ ... $q$ (outro tipo de aspas),
-- para não precisar dobrar as aspas simples de dentro deles.
-- ---------------------------------------------------------------------
SELECT * FROM pg_temp.testar(
  '01. Dois clientes no mesmo horário (mesma barbearia)',
  $q$ INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
      VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), CURRENT_DATE, '10:00', 'Intruso') $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '02. Mesmo horário em barbearias diferentes',
  $q$ INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
      VALUES ((SELECT id FROM barbearias WHERE nome = 'Barbearia Teste'), CURRENT_DATE, '15:00', 'Outro cliente') $q$,
  FALSE)

UNION ALL SELECT * FROM pg_temp.testar(
  '03. Horário quebrado (10:30)',
  $q$ INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
      VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), CURRENT_DATE, '10:30', 'Fulano') $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '04. Agendamento sem nome do cliente',
  $q$ INSERT INTO agendamentos (barbearia_id, data, hora, cliente_nome)
      VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), CURRENT_DATE, '20:00', '   ') $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '05. Concluir atendimento SEM forma de pagamento',
  $q$ UPDATE agendamentos SET status = 'CONCLUIDO', concluido_em = now()
      WHERE cliente_nome = 'João' AND data = CURRENT_DATE $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '06. Concluir atendimento COM forma de pagamento',
  $q$ UPDATE agendamentos SET status = 'CONCLUIDO', forma_pagamento = 'PIX', concluido_em = now()
      WHERE cliente_nome = 'João' AND data = CURRENT_DATE $q$,
  FALSE)

UNION ALL SELECT * FROM pg_temp.testar(
  '07. Forma de pagamento inválida (fiado)',
  $q$ UPDATE agendamentos SET status = 'CONCLUIDO', forma_pagamento = 'FIADO', concluido_em = now()
      WHERE cliente_nome = 'João' AND data = CURRENT_DATE $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '08. Status inválido (CANCELADO)',
  $q$ UPDATE agendamentos SET status = 'CANCELADO'
      WHERE cliente_nome = 'João' AND data = CURRENT_DATE $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '09. Serviço com preço negativo',
  $q$ INSERT INTO servicos (barbearia_id, nome, preco)
      VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), 'Pigmentação', -10) $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '10. Dois serviços com o mesmo nome na mesma barbearia',
  $q$ INSERT INTO servicos (barbearia_id, nome, preco)
      VALUES ((SELECT id FROM barbearias WHERE nome = 'Império do Corte'), 'Cabelo', 50) $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '11. Apagar um serviço que já foi usado',
  $q$ DELETE FROM servicos
      WHERE nome = 'Cabelo' AND barbearia_id = (SELECT id FROM barbearias WHERE nome = 'Império do Corte') $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '12. Desativar um serviço que já foi usado',
  $q$ UPDATE servicos SET ativo = FALSE
      WHERE nome = 'Cabelo' AND barbearia_id = (SELECT id FROM barbearias WHERE nome = 'Império do Corte') $q$,
  FALSE)

UNION ALL SELECT * FROM pg_temp.testar(
  '13. Serviço de OUTRA barbearia no atendimento',
  $q$ INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
      SELECT a.id, s.id, a.barbearia_id, 40
      FROM agendamentos a, servicos s
      WHERE a.cliente_nome = 'Pedro' AND a.data = CURRENT_DATE
        AND s.nome = 'Cabelo' AND s.barbearia_id = (SELECT id FROM barbearias WHERE nome = 'Barbearia Teste') $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '14. O mesmo, trocando a barbearia_id para "enganar" o banco',
  $q$ INSERT INTO agendamento_servicos (agendamento_id, servico_id, barbearia_id, preco_cobrado)
      SELECT a.id, s.id, s.barbearia_id, 40
      FROM agendamentos a, servicos s
      WHERE a.cliente_nome = 'Pedro' AND a.data = CURRENT_DATE
        AND s.nome = 'Cabelo' AND s.barbearia_id = (SELECT id FROM barbearias WHERE nome = 'Barbearia Teste') $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '15. Desmarcar apaga também os serviços do agendamento',
  $q$ DO $t$
      DECLARE v_id INTEGER;
      BEGIN
          SELECT id INTO v_id FROM agendamentos WHERE cliente_nome = 'Felipe' AND data = CURRENT_DATE;
          DELETE FROM agendamentos WHERE id = v_id;
          IF EXISTS (SELECT 1 FROM agendamento_servicos WHERE agendamento_id = v_id) THEN
              RAISE EXCEPTION 'os serviços do agendamento ficaram no banco';
          END IF;
      END $t$ $q$,
  FALSE)

UNION ALL SELECT * FROM pg_temp.testar(
  '16. E-mail repetido',
  $q$ INSERT INTO usuarios (barbearia_id, nome, email, senha_hash)
      VALUES ((SELECT id FROM barbearias WHERE nome = 'Barbearia Teste'), 'Copia', 'imperio@example.com', 'x') $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '17. E-mail com letra maiúscula',
  $q$ INSERT INTO usuarios (barbearia_id, nome, email, senha_hash)
      VALUES ((SELECT id FROM barbearias WHERE nome = 'Barbearia Teste'), 'Novo', 'Novo@Example.com', 'x') $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '18. Agenda terminando antes de começar (22h às 7h)',
  $q$ UPDATE barbearias SET hora_inicio = 22, hora_fim = 7 WHERE nome = 'Império do Corte' $q$)

UNION ALL SELECT * FROM pg_temp.testar(
  '19. Cor da barbearia em formato inválido',
  $q$ UPDATE barbearias SET cor_primaria = 'dourado' WHERE nome = 'Império do Corte' $q$);