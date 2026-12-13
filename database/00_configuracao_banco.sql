-- =====================================================================
-- IMPÉRIO DO CORTE - 00: Configuração do banco (rode UMA vez)
-- ---------------------------------------------------------------------
-- Faz o banco usar o horário de Brasília em TODAS as conexões
-- (pgAdmin, API...). Sem isso, o servidor do Neon usa o horário de
-- Londres (UTC), e à noite o "hoje" do banco já seria o dia seguinte.
-- Vale para as conexões abertas DEPOIS de rodar este script.
-- =====================================================================

DO $$
BEGIN
    EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'America/Sao_Paulo');
END $$;

-- Conferência (abra uma Query Tool NOVA e rode): deve mostrar America/Sao_Paulo
-- SHOW timezone;