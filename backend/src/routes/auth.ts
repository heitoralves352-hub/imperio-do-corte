import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db/pool.js';
import { gerarToken } from '../auth/token.js';
import { autenticar, usuarioLogado } from '../middleware/auth.js';
import { ErroHttp } from '../middleware/erros.js';

export const authRouter = Router();

// Campos da barbearia que o site precisa (nome, cores, logo, horário da agenda)
const CAMPOS_BARBEARIA = `
  b.id AS barbearia_id, b.nome AS barbearia_nome, b.cor_primaria, b.logo_url,
  b.hora_inicio, b.hora_fim
`;

function montarResposta(linha: any) {
  return {
    usuario: { id: linha.usuario_id, nome: linha.usuario_nome, email: linha.email },
    barbearia: {
      id: linha.barbearia_id,
      nome: linha.barbearia_nome,
      corPrimaria: linha.cor_primaria,
      logoUrl: linha.logo_url,
      horaInicio: linha.hora_inicio,
      horaFim: linha.hora_fim,
    },
  };
}

// POST /api/auth/login  { "email": "...", "senha": "..." }
authRouter.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const senha = String(req.body?.senha ?? '');

  if (!email || !senha) {
    throw new ErroHttp(400, 'Informe o e-mail e a senha.');
  }

  const { rows } = await pool.query(
    `SELECT u.id AS usuario_id, u.nome AS usuario_nome, u.email, u.senha_hash, ${CAMPOS_BARBEARIA}
     FROM usuarios u
     JOIN barbearias b ON b.id = u.barbearia_id
     WHERE u.email = $1 AND u.ativo AND b.ativa`,
    [email]
  );
  const linha = rows[0];

  // A mesma mensagem para "e-mail não existe" e "senha errada":
  // assim ninguém descobre quais e-mails estão cadastrados.
  const senhaCerta = linha ? await bcrypt.compare(senha, linha.senha_hash) : false;
  if (!senhaCerta) {
    throw new ErroHttp(401, 'E-mail ou senha incorretos.');
  }

  const token = gerarToken({
    usuarioId: linha.usuario_id,
    barbeariaId: linha.barbearia_id,
    nome: linha.usuario_nome,
  });

  res.json({ token, ...montarResposta(linha) });
});

// GET /api/auth/eu  (rota protegida: precisa do token)
// O site usa para saber quem está logado ao abrir de novo.
authRouter.get('/eu', autenticar, async (req, res) => {
  const { usuarioId, barbeariaId } = usuarioLogado(req);

  const { rows } = await pool.query(
    `SELECT u.id AS usuario_id, u.nome AS usuario_nome, u.email, ${CAMPOS_BARBEARIA}
     FROM usuarios u
     JOIN barbearias b ON b.id = u.barbearia_id
     WHERE u.id = $1 AND u.barbearia_id = $2 AND u.ativo AND b.ativa`,
    [usuarioId, barbeariaId]
  );

  if (!rows[0]) {
    throw new ErroHttp(401, 'Usuário não encontrado ou desativado.');
  }

  res.json(montarResposta(rows[0]));
});
// PUT /api/auth/senha  { "senhaAtual": "...", "senhaNova": "..." }
// (tela de Configurações) Pede a senha atual de novo: assim, se alguém pegar
// o celular com o app aberto, não consegue trocar a senha do barbeiro.
authRouter.put('/senha', autenticar, async (req, res) => {
  const { usuarioId } = usuarioLogado(req);
  const senhaAtual = String(req.body?.senhaAtual ?? '');
  const senhaNova = String(req.body?.senhaNova ?? '');

  if (senhaNova.length < 8) {
    throw new ErroHttp(400, 'A nova senha precisa ter pelo menos 8 caracteres.');
  }
  if (senhaNova === senhaAtual) {
    throw new ErroHttp(400, 'A nova senha precisa ser diferente da atual.');
  }

  const { rows } = await pool.query('SELECT senha_hash FROM usuarios WHERE id = $1 AND ativo', [usuarioId]);
  const senhaCerta = rows[0] ? await bcrypt.compare(senhaAtual, rows[0].senha_hash) : false;
  if (!senhaCerta) {
    throw new ErroHttp(400, 'A senha atual está incorreta.');
  }

  const novoHash = await bcrypt.hash(senhaNova, 10);
  await pool.query('UPDATE usuarios SET senha_hash = $2 WHERE id = $1', [usuarioId, novoHash]);
  res.status(204).end();
});
