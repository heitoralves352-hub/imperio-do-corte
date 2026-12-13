# Banco de dados — Império do Corte

PostgreSQL (Neon). Rode os scripts no pgAdmin, nesta ordem:

| Script | O que faz |
|---|---|
| `01_criacao_tabelas.sql` | Cria as tabelas e as regras. **Apaga tudo antes.** |
| `02_povoamento.sql` | Insere dados de exemplo. **Apaga os dados antes.** |
| `03_testes_regras.sql` | Testa as regras. Todas as linhas devem começar com "OK". Não altera dados. |
| `04_consultas_financas.sql` | Cria a view `vw_atendimentos` e traz as consultas de finanças. |
| `00_configuracao_banco.sql` | Configura o fuso horário de Brasília. Rode uma vez só. |

Sempre que rodar o `01` de novo, rode o `04` também: o `01` apaga a view junto com as tabelas.

**Usuários de teste** (senha `imperio123`): `imperio@example.com` e `teste@example.com`.