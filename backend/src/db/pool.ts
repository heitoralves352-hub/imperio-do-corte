import pg from '../../node_modules/@types/pg/index.js';

// Endereço do banco vem do arquivo .env (nunca escrito direto no código)
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL não foi definida no arquivo .env');
}

// Como o PostgreSQL entrega alguns tipos para o JavaScript:
// - DATE (código 1082): como texto "2026-12-12". Se virasse Date do JavaScript,
//   o fuso horário poderia mudar o dia (o famoso "um dia a menos").
// - NUMERIC (código 1700): o pg entrega como texto; convertemos para número.
pg.types.setTypeParser(1082, (valor) => valor);
pg.types.setTypeParser(1700, (valor) => Number(valor));

// Pool = um "grupo" de conexões reaproveitadas, em vez de abrir uma nova a cada pedido
// O fuso horário (Brasília) é configurado no próprio banco: database/00_configuracao_banco.sql
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});