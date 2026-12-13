import type { PoolClient } from 'pg';
import { pool } from './pool.js';

// Executa vários comandos como UM só: ou tudo dá certo (COMMIT),
// ou nada fica gravado (ROLLBACK). Ex.: criar o agendamento E os serviços dele.
export async function emTransacao<T>(tarefa: (cliente: PoolClient) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await tarefa(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release(); // devolve a conexão para o pool
  }
}