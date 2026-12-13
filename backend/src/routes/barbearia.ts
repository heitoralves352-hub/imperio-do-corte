import { Router } from 'express';
import { pool } from '../db/pool.js';
import { autenticar, usuarioLogado } from '../middleware/auth.js';
import { horaObrigatoria } from '../utils/validacao.js';
import { ErroHttp } from '../middleware/erros.js';

export const barbeariaRouter = Router();
barbeariaRouter.use(autenticar);

const CAMPOS = `id, nome, cor_primaria AS "corPrimaria", logo_url AS "logoUrl",
                hora_inicio AS "horaInicio", hora_fim AS "horaFim"`;

// GET /api/barbearia  -> dados da barbearia de quem está logado
barbeariaRouter.get('/', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const { rows } = await pool.query(`SELECT ${CAMPOS} FROM barbearias WHERE id = $1`, [barbeariaId]);
  res.json(rows[0]);
});

// PUT /api/barbearia/horario  { "horaInicio": 8, "horaFim": 20 }
// (tela de Configurações: a faixa de horários da agenda)
barbeariaRouter.put('/horario', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const horaInicio = horaObrigatoria(req.body?.horaInicio);
  // O fim pode ser 24 (meia-noite), por isso não usa horaObrigatoria
  const horaFim = Number(req.body?.horaFim);
  if (!Number.isInteger(horaFim) || horaFim < 1 || horaFim > 24) {
    throw new ErroHttp(400, 'Informe a hora de fim entre 1 e 24.');
  }

  const { rows } = await pool.query(
    `UPDATE barbearias SET hora_inicio = $2, hora_fim = $3 WHERE id = $1 RETURNING ${CAMPOS}`,
    [barbeariaId, horaInicio, horaFim]
  );
  res.json(rows[0]);
});