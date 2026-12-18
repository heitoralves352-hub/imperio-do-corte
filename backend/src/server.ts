import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { pool } from './db/pool.js';
import { authRouter } from './routes/auth.js';
import { servicosRouter } from './routes/servicos.js';
import { ErroHttp, tratarErros } from './middleware/erros.js';
import { agendamentosRouter } from './routes/agendamentos.js';
import { financasRouter } from './routes/financas.js';
import { barbeariaRouter } from './routes/barbearia.js';

const app = express();
const PORTA = Number(process.env.PORT) || 3000;

// Só o site do próprio sistema pode chamar a API
// Só o site do próprio sistema pode chamar a API.
// FRONTEND_URL pode ter mais de um endereço, separados por vírgula
// (ex.: o site publicado e o do seu PC). A barra no final é ignorada.
const sitesPermitidos = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((endereco) => endereco.trim().replace(/\/$/, ''));
app.use(cors({ origin: sitesPermitidos }));

// Permite receber dados em JSON no corpo das requisições
app.use(express.json());

// A API está de pé?
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', mensagem: 'API do Império do Corte funcionando!' });
});

// A API consegue conversar com o banco?
app.get('/api/health/banco', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT current_database() AS banco,
             now()              AS horario_banco,
             CURRENT_DATE       AS hoje,
             (SELECT count(*)::int FROM barbearias) AS barbearias
    `);
    res.json({ status: 'ok', ...rows[0] });
  } catch (erro) {
    console.error('Erro ao conectar ao banco:', erro);
    res.status(503).json({ status: 'erro', mensagem: 'Banco de dados indisponível' });
  }
});

// Rotas do sistema
app.use('/api/auth', authRouter);
app.use('/api/servicos', servicosRouter);
app.use('/api/agendamentos', agendamentosRouter);
app.use('/api/financas', financasRouter);
app.use('/api/barbearia', barbeariaRouter);

// Endereço que não existe
app.use((_req, _res) => {
  throw new ErroHttp(404, 'Rota não encontrada.');
});

// Tratamento de erros: sempre o ÚLTIMO
app.use(tratarErros);

// No seu PC, o app.listen "liga" a API na porta 3000.
// Na Vercel quem liga é a própria Vercel (ela cria a variável VERCEL),
// então lá a API só precisa ser exportada.
if (!process.env.VERCEL) {
  app.listen(PORTA, () => {
    console.log(`API rodando em http://localhost:${PORTA}`);
  });
}

export default app;