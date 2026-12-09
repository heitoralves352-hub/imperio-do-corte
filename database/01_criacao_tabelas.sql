-- =====================================================================
-- IMPÉRIO DO CORTE - 01: Criação das tabelas
-- ---------------------------------------------------------------------
-- ATENÇÃO: este script APAGA as tabelas e todos os dados antes de
-- criar de novo. Use só no desenvolvimento, nunca com dados reais.
-- =====================================================================

DROP TABLE IF EXISTS agendamento_servicos CASCADE;
DROP TABLE IF EXISTS agendamentos CASCADE;
DROP TABLE IF EXISTS servicos CASCADE;
DROP TABLE IF EXISTS usuarios CASCADE;
DROP TABLE IF EXISTS barbearias CASCADE;


-- ---------------------------------------------------------------------
-- BARBEARIAS: cada cliente do sistema (multiempresa)
-- ---------------------------------------------------------------------
CREATE TABLE barbearias (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome          VARCHAR(100) NOT NULL,
    logo_url      TEXT,
    cor_primaria  VARCHAR(7)   NOT NULL DEFAULT '#C9A227',  -- dourado
    hora_inicio   SMALLINT     NOT NULL DEFAULT 7,          -- agenda começa às 7h
    hora_fim      SMALLINT     NOT NULL DEFAULT 22,         -- e termina às 22h
    ativa         BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMPTZ  NOT NULL DEFAULT now(),

    CONSTRAINT barbearias_nome_preenchido CHECK (btrim(nome) <> ''),
    CONSTRAINT barbearias_cor_hex         CHECK (cor_primaria ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT barbearias_faixa_horario   CHECK (hora_inicio >= 0 AND hora_fim <= 24 AND hora_inicio < hora_fim)
);


-- ---------------------------------------------------------------------
-- USUARIOS: quem faz login (o barbeiro), sempre ligado a uma barbearia
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    barbearia_id  INTEGER      NOT NULL REFERENCES barbearias (id),
    nome          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL,
    senha_hash    TEXT         NOT NULL,                    -- nunca a senha "pura"
    ativo         BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMPTZ  NOT NULL DEFAULT now(),

    CONSTRAINT usuarios_email_minusculo CHECK (email = lower(email)),  -- e-mail sempre minúsculo
    CONSTRAINT usuarios_email_unique UNIQUE (email)                -- um e-mail = um login
);


-- ---------------------------------------------------------------------
-- SERVICOS: a tabela de preços de cada barbearia
-- ---------------------------------------------------------------------
CREATE TABLE servicos (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    barbearia_id  INTEGER       NOT NULL REFERENCES barbearias (id),
    nome          VARCHAR(60)   NOT NULL,
    preco         NUMERIC(10,2) NOT NULL,
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,     -- desativar em vez de apagar

    CONSTRAINT servicos_nome_preenchido CHECK (btrim(nome) <> ''),
    CONSTRAINT servicos_preco_positivo  CHECK (preco >= 0),
    CONSTRAINT servicos_nome_unico      UNIQUE (barbearia_id, nome),
    CONSTRAINT servicos_id_barbearia    UNIQUE (id, barbearia_id)  -- usado pela chave estrangeira composta
);


-- ---------------------------------------------------------------------
-- AGENDAMENTOS: cada horário marcado na agenda
-- ---------------------------------------------------------------------
CREATE TABLE agendamentos (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    barbearia_id     INTEGER      NOT NULL REFERENCES barbearias (id),
    data             DATE         NOT NULL,
    hora             TIME         NOT NULL,
    cliente_nome     VARCHAR(100) NOT NULL,
    status           VARCHAR(10)  NOT NULL DEFAULT 'AGENDADO',
    forma_pagamento  VARCHAR(10),
    observacao       TEXT,
    criado_em        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    concluido_em     TIMESTAMPTZ,

    -- Regra 1: um cliente por horário em cada barbearia
    CONSTRAINT agendamentos_horario_unico UNIQUE (barbearia_id, data, hora),

    -- Regra 2: só horários cheios (9:00, 10:00...), pois cada atendimento dura 1 hora
    CONSTRAINT agendamentos_hora_cheia CHECK (EXTRACT(MINUTE FROM hora) = 0 AND EXTRACT(SECOND FROM hora) = 0),

    CONSTRAINT agendamentos_cliente_preenchido CHECK (btrim(cliente_nome) <> ''),
    CONSTRAINT agendamentos_status_valido      CHECK (status IN ('AGENDADO', 'CONCLUIDO')),

    -- Regra 4: só as formas de pagamento aceitas
    CONSTRAINT agendamentos_pagamento_valido   CHECK (forma_pagamento IN ('DINHEIRO', 'PIX', 'DEBITO', 'CREDITO')),

    -- Regra 3: Agendado = sem pagamento; Concluído = com pagamento e data de conclusão
    CONSTRAINT agendamentos_status_pagamento CHECK (
        (status = 'AGENDADO'  AND forma_pagamento IS NULL     AND concluido_em IS NULL)
     OR (status = 'CONCLUIDO' AND forma_pagamento IS NOT NULL AND concluido_em IS NOT NULL)
    ),

    CONSTRAINT agendamentos_id_barbearia UNIQUE (id, barbearia_id)  -- usado pela chave estrangeira composta
);


-- ---------------------------------------------------------------------
-- AGENDAMENTO_SERVICOS: quais serviços foram feitos em cada atendimento
-- ---------------------------------------------------------------------
CREATE TABLE agendamento_servicos (
    agendamento_id  INTEGER       NOT NULL,
    servico_id      INTEGER       NOT NULL,
    barbearia_id    INTEGER       NOT NULL,
    preco_cobrado   NUMERIC(10,2) NOT NULL,                -- Regra 5: preço guardado no atendimento

    PRIMARY KEY (agendamento_id, servico_id),              -- o mesmo serviço não entra 2x no atendimento
    CONSTRAINT agserv_preco_positivo CHECK (preco_cobrado >= 0),

    -- Regra 7: apagar o agendamento apaga os serviços dele (ON DELETE CASCADE)
    CONSTRAINT agserv_agendamento FOREIGN KEY (agendamento_id, barbearia_id)
        REFERENCES agendamentos (id, barbearia_id) ON DELETE CASCADE,

    -- Regra 6: um serviço usado em atendimentos não pode ser apagado (só desativado)
    CONSTRAINT agserv_servico FOREIGN KEY (servico_id, barbearia_id)
        REFERENCES servicos (id, barbearia_id)
);
-- As duas chaves estrangeiras usam a mesma barbearia_id:
-- assim o banco impede misturar o serviço de uma barbearia com o agendamento de outra.