# Império do Corte

Sistema de **agendamento e finanças** para barbearias. O barbeiro marca os horários, conclui os atendimentos com a forma de pagamento e acompanha quanto entrou no dia, na semana ou no mês. Funciona no celular como um app (PWA), sem precisar de loja de aplicativos.

**Site:** (https://imperio-do-corte-six.vercel.app/)
**API:** https://imperio-do-corte-api.vercel.app/api/health

---

## Telas

| Tela | O que faz |
|---|---|
| **Login** | Entrada com e-mail e senha, com botão de mostrar a senha. |
| **Agenda** | Os horários de um dia, de hora em hora: livres, agendados e concluídos. Setas para trocar de dia. |
| **Agendamento** | Nome do cliente, serviços (opcional) e observação. Editar, trocar de horário ou desmarcar (com confirmação). |
| **Concluir** | Serviços feitos com os preços da tabela (dá para mudar, para dar desconto), total e forma de pagamento: Dinheiro, Pix, Débito ou Crédito. |
| **Semana** | Os atendimentos de segunda a domingo. Botão **Imprimir / PDF** gera uma folha A4 deitada, dias × horários. |
| **Finanças** | Hoje, semana, mês ou datas escolhidas: total faturado, atendimentos, ticket médio, totais por pagamento, por serviço e por dia. Pode ser impresso (A4 em pé). |
| **Serviços** | Tabela de preços: alterar, adicionar e desativar serviços. |

No celular, o menu fica embaixo; no computador, na lateral.

---

## Tecnologias

| Parte | Tecnologia | Onde roda |
|---|---|---|
| Banco de dados | PostgreSQL | [Neon](https://neon.com) |
| API (`backend`) | Node.js, Express 5, TypeScript, `pg`, JWT, bcrypt | Vercel (projeto `imperio-do-corte-api`) |
| Site (`frontend`) | React 19, Vite, TypeScript, React Router | Vercel (projeto `imperio-do-corte`) |

```
Celular ──> Site (Vercel) ──> API (Vercel) ──> Banco (Neon)
```

---

## Estrutura de pastas

```
imperio-do-corte/
├── database/   Scripts SQL numerados (tabelas, regras, exemplos, testes, finanças)
├── backend/    API em Express
│   └── src/
│       ├── server.ts      Monta a API (e exporta para a Vercel)
│       ├── routes/        auth, servicos, agendamentos, financas, barbearia
│       ├── middleware/    login obrigatório e tratamento de erros
│       ├── auth/          criação e leitura do token (JWT)
│       ├── db/pool.ts     conexão com o banco
│       └── utils/         validação dos dados recebidos
└── frontend/   Site em React
    ├── public/            ícones do app e manifest.webmanifest (PWA)
    ├── vercel.json        manda todo endereço para o index.html
    └── src/
        ├── pages/         uma tela por arquivo
        ├── components/    menu, ícones, cabeçalho
        ├── api/           conversa com a API e tipos dos dados
        ├── auth/          sessão de login
        └── utils/         datas, dinheiro e formas de pagamento
```

---

## Rodar no computador

Precisa do **Node.js 22** ou mais novo.

### 1. API

```bash
cd backend
npm install
```

Copie `backend/.env.example` para `backend/.env` e preencha:

| Variável | O que é |
|---|---|
| `DATABASE_URL` | Connection string do Neon (**Connect** no painel) |
| `JWT_SECRET` | Texto longo e aleatório. Gere com `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `FRONTEND_URL` | Endereço(s) do site que podem chamar a API, separados por vírgula. No PC: `http://localhost:5173` |
| `PORT` | Porta da API no PC (padrão `3000`) |

```bash
npm run dev        # API em http://localhost:3000
```

O arquivo `backend/requests.http` tem exemplos de chamadas para testar a API pelo VS Code.

### 2. Site

```bash
cd frontend
npm install
```

Copie `frontend/.env.example` para `frontend/.env` (`VITE_API_URL=http://localhost:3000/api`).

```bash
npm run dev        # site em http://localhost:5173
npm run build      # confere se compila (a Vercel roda este mesmo comando)
npm run lint
```

> ⚠️ O `.env` do PC aponta para o **mesmo banco** que o barbeiro usa. Um agendamento criado em teste aparece na agenda real dele. Para testar à vontade, crie uma *branch* de teste no Neon e use a connection string dela no `.env`.

---

## Banco de dados

Veja [`database/README.md`](database/README.md) para a ordem dos scripts.

**Regras garantidas pelo próprio banco** (nem um erro no site consegue quebrar):

- Um cliente por horário: não existem dois agendamentos na mesma data e hora da mesma barbearia.
- Só horários cheios (9:00, 10:00...), porque cada atendimento dura 1 hora.
- Um atendimento só fica Concluído se tiver forma de pagamento (Dinheiro, Pix, Débito ou Crédito).
- O preço cobrado fica guardado em cada atendimento: mudar a tabela de preços não altera as finanças passadas.
- Serviços são desativados, nunca apagados, para o histórico continuar certo.
- Desmarcar apaga o agendamento e os serviços dele, liberando o horário.
- Uma barbearia nunca vê os dados de outra: a API filtra tudo pela barbearia do usuário logado, que vem do token e nunca da tela.

O banco usa o horário de Brasília (`00_configuracao_banco.sql`). Quem decide "que dia é hoje" é o banco, não o servidor.

---

## API

Todas as rotas, menos as de saúde e o login, exigem o token no cabeçalho `Authorization: Bearer <token>`.

| Método e rota | O que faz |
|---|---|
| `GET /api/health` | A API está de pé? |
| `GET /api/health/banco` | A API consegue falar com o banco? |
| `POST /api/auth/login` | Login. Devolve o token e os dados da barbearia |
| `GET /api/auth/eu` | Quem está logado |
| `GET /api/servicos` | Tabela de preços (`?ativos=sim` só os ativos) |
| `POST /api/servicos` · `PUT /api/servicos/:id` | Adicionar · alterar ou desativar serviço |
| `GET /api/agendamentos?inicio=AAAA-MM-DD&fim=AAAA-MM-DD` | Agendamentos de um dia ou período |
| `GET /api/agendamentos/:id` | Um agendamento |
| `POST /api/agendamentos` · `PUT /api/agendamentos/:id` | Agendar · editar |
| `POST /api/agendamentos/:id/concluir` | Concluir com serviços, preços e forma de pagamento |
| `DELETE /api/agendamentos/:id` | Desmarcar |
| `GET /api/financas?inicio=...&fim=...` | Resumo, por pagamento, por serviço e por dia |
| `GET /api/barbearia` · `PUT /api/barbearia/horario` | Dados da barbearia · faixa de horários da agenda |

---

## Publicação (Vercel + Neon)

O mesmo repositório vira **dois projetos** na Vercel. Cada `git push` na `main` publica os dois sozinho.

| Projeto | Root Directory | Preset | Variáveis de ambiente |
|---|---|---|---|
| `imperio-do-corte-api` | `backend` | Express | `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL` |
| `imperio-do-corte` | `frontend` | Vite | `VITE_API_URL` |

- **`DATABASE_URL`**: use a connection string **com pooling** do Neon (o endereço tem `-pooler`).
- **`JWT_SECRET`**: um segredo só da produção, diferente do usado no PC e nunca escrito no GitHub.
- **`FRONTEND_URL`**: `https://imperio-do-corte.vercel.app,http://localhost:5173`
- **`VITE_API_URL`**: `https://imperio-do-corte-api.vercel.app/api`. Ele entra no site **na hora do build**: se mudar, faça *Redeploy*.
- Variável nova ou alterada só vale depois de um **Redeploy**.
- A região da API (**Settings → Functions**) deve ser a mesma do banco no Neon.

Detalhes que já deram problema:

- O `backend/tsconfig.json` precisa do `"typeRoots": ["./node_modules/@types"]`, senão o compilador da Vercel não acha os tipos do Node.
- O Linux da Vercel diferencia maiúscula de minúscula: `import ... from './Cabecalho'` não acha um arquivo `cabecalho.tsx`.
- No build, import sem uso é **erro**. Rode `npm run build` antes do push.

**Se o site der erro**, aperte F12 e veja o *Console*: **CORS** quer dizer que o `FRONTEND_URL` não bate com o endereço do site; **404** quer dizer que o `VITE_API_URL` está errado. Os erros da API aparecem em **Logs** no projeto da Vercel.

---

## Instalar no celular

- **Android (Chrome):** ⋮ → **Instalar app**
- **iPhone (Safari):** Compartilhar → **Adicionar à Tela de Início**

Para receber uma versão nova, basta fechar e abrir o app.

---

## Tarefas de administração

### Trocar a senha de um usuário

A senha não é guardada, só o *hash* dela. Na pasta `backend`, gere o hash da senha nova:

```bash
node --input-type=module -e "import b from 'bcryptjs'; console.log(b.hashSync('SENHA_NOVA', 10))"
```

E no pgAdmin:

```sql
UPDATE usuarios SET senha_hash = 'COLE_O_HASH' WHERE email = 'email@do.usuario';
```

### Cadastrar uma nova barbearia

Na versão 1, por SQL no pgAdmin (troque os valores):

```sql
INSERT INTO barbearias (nome, cor_primaria) VALUES ('Nome da Barbearia', '#C9A227');

INSERT INTO usuarios (barbearia_id, nome, email, senha_hash)
VALUES ((SELECT id FROM barbearias WHERE nome = 'Nome da Barbearia'),
        'Nome do Barbeiro', 'email@barbeiro.com', 'COLE_O_HASH_DA_SENHA');
```

O e-mail precisa estar todo em **letras minúsculas** (o banco recusa maiúsculas). Os serviços e preços o próprio barbeiro cadastra na tela **Serviços**.

---

## Próximos passos (versão 2)

- Tela de **Configurações** para mudar a faixa de horários (a rota `PUT /api/barbearia/horario` já existe).
- Cadastro de clientes com telefone e histórico de atendimentos.
- Lembrete pelo WhatsApp com a mensagem pronta.
- Registro de despesas, para ver o lucro.
- Mais de um barbeiro na mesma barbearia, cada um com a sua agenda.
- Tela de administração para cadastrar novas barbearias.
- Banco separado para testes (branch no Neon).
