import { Router } from 'express';
import { pool } from '../db/pool.js';
import { autenticar, usuarioLogado } from '../middleware/auth.js';
import { ErroHttp } from '../middleware/erros.js';
import { booleanoOpcional, dinheiroObrigatorio, idDaRota, textoObrigatorio } from '../utils/validacao.js';

export const servicosRouter = Router();

// Todas as rotas daqui precisam de login
servicosRouter.use(autenticar);

// REGRA DE OURO: toda consulta filtra por barbearia_id, e ele vem SEMPRE
// do token (usuarioLogado), nunca do que o site enviar.

const CAMPOS = 'id, nome, preco, ativo';

// GET /api/servicos            -> todos (ativos primeiro)
// GET /api/servicos?ativos=sim -> só os ativos (para escolher no agendamento)
servicosRouter.get('/', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const somenteAtivos = req.query.ativos === 'sim';

  const { rows } = await pool.query(
    `SELECT ${CAMPOS} FROM servicos
     WHERE barbearia_id = $1 AND ($2 = FALSE OR ativo)
     ORDER BY ativo DESC, nome`,
    [barbeariaId, somenteAtivos]
  );
  res.json(rows);
});

// POST /api/servicos  { "nome": "Pezinho", "preco": 15 }
servicosRouter.post('/', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const nome = textoObrigatorio(req.body?.nome, 'Informe o nome do serviço.');
  const preco = dinheiroObrigatorio(req.body?.preco, 'o preço');

  const { rows } = await pool.query(
    `INSERT INTO servicos (barbearia_id, nome, preco) VALUES ($1, $2, $3)
     RETURNING ${CAMPOS}`,
    [barbeariaId, nome, preco]
  );
  res.status(201).json(rows[0]);
});

// PUT /api/servicos/5  { "nome": "Cabelo", "preco": 40, "ativo": true }
// Também serve para DESATIVAR: { ..., "ativo": false }
servicosRouter.put('/:id', async (req, res) => {
  const { barbeariaId } = usuarioLogado(req);
  const id = idDaRota(req.params.id, 'Serviço não encontrado.');
  const nome = textoObrigatorio(req.body?.nome, 'Informe o nome do serviço.');
  const preco = dinheiroObrigatorio(req.body?.preco, 'o preço');
  const ativo = booleanoOpcional(req.body?.ativo, true);

  const { rows } = await pool.query(
    `UPDATE servicos SET nome = $3, preco = $4, ativo = $5
     WHERE id = $1 AND barbearia_id = $2
     RETURNING ${CAMPOS}`,
    [id, barbeariaId, nome, preco, ativo]
  );

  // Não achou: o serviço não existe OU é de outra barbearia (a resposta é a mesma)
  if (!rows[0]) throw new ErroHttp(404, 'Serviço não encontrado.');
  res.json(rows[0]);
});

// Não existe rota para APAGAR serviço: serviços são desativados (regra 6).