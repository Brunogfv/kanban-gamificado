# Kanban Gamificado — Guia Completo do Projeto

> Trabalho em dupla de **Programação Web 2** + **Banco de Dados 2**.
> Documento de referência para construir o projeto passo a passo no VS Code com um assistente de IA.
> Este arquivo é a **fonte da verdade**: se algo mudar (endpoint, regra, tabela), atualize aqui primeiro.

## Sumário

0. Como usar este documento com a IA no VS Code
1. Visão geral e regras de negócio
2. Stack e dependências
3. Arquitetura
4. Estrutura de pastas
5. Infraestrutura e arquivos de configuração
6. Modelo de dados
7. API REST (contratos)
8. Segurança e validação
9. Frontend (React)
10. Trechos de referência (código-chave)
11. Passo a passo por fases
12. Consultas para demonstrar Banco de Dados 2
13. Testes e roteiro de validação
14. Divisão de trabalho e Git
15. Checklist de entrega e roteiro de apresentação
16. Problemas comuns e melhorias futuras

---

## 0. Como usar este documento com a IA no VS Code

1. Crie a pasta do projeto e salve este arquivo na raiz como `PROJETO.md`.
2. Crie o arquivo de **instruções permanentes** da sua ferramenta e cole o bloco da seção 0.1:
   - `CLAUDE.md` (Claude Code)
   - `.github/copilot-instructions.md` (GitHub Copilot)
   - `.cursor/rules/projeto.mdc` (Cursor)
3. Trabalhe **uma fase por vez** (seção 11). Em cada fase: peça para a IA ler o `PROJETO.md`, cole o prompt sugerido, revise o código gerado, rode, confira o **critério de aceite** e só então faça o commit e avance.
4. Se a IA sugerir mudar o schema, os endpoints ou as convenções, **pare e decida com o parceiro**; depois atualize este documento.
5. Sempre peça para a IA **explicar** os trechos de banco de dados (triggers, CTE, funções, aggregation). Vocês precisam saber defender isso na apresentação.

### 0.1 Bloco de contexto (copiar para o arquivo de instruções da IA)

```
Projeto: Kanban Gamificado (Web 2 + BD 2). Leia PROJETO.md antes de qualquer tarefa.

- Monorepo: backend/ (Node 20+ com Express 4, CommonJS) e frontend/ (React 18 ou 19 + Vite, ESM).
- Bancos: PostgreSQL (usuarios, tarefas, etiquetas) + MongoDB via Mongoose
  (histórico, eventos de gamificação, conquistas, anotações, config do quadro).
- Nomes de domínio em português (tarefa, usuario, prioridade). Termos técnicos
  consagrados em inglês (controller, service, repository, middleware).
- Banco em snake_case; API e JavaScript em camelCase (converter na camada de repositório).
- Valores fixos: prioridade = baixa | media | alta | urgente;
  status = a_fazer | em_andamento | concluida.
- Concluir tarefa SOMENTE via POST /api/tarefas/:id/concluir, que chama a função
  concluir_tarefa() do PostgreSQL. Nunca por PATCH.
- SQL sempre parametrizado ($1, $2...). Toda consulta filtra pelo usuario_id do token.
- Falhas no MongoDB nunca desfazem uma operação já confirmada no PostgreSQL
  (registro de histórico e eventos é "melhor esforço", com try/catch e log).
- Erros da API no formato { "erro": { "codigo", "mensagem", "detalhes" } }.
- Não altere schema.sql nem contratos da API sem pedir confirmação.
- Entregue código completo e funcional, sem "..." nem TODO.
```

---

## 1. Visão geral e regras de negócio

### 1.1 Requisitos da disciplina e onde cada um é atendido

| Requisito dos professores | Como é atendido |
|---|---|
| Aplicação web para gerenciar tarefas pessoais | SPA em React consumindo uma API REST em Node/Express |
| Login | Cadastro e login com senha em bcrypt e autenticação por JWT |
| Cadastro de tarefa com prioridade | Enum `prioridade_tarefa` (baixa, media, alta, urgente) |
| Gestão de tarefas | CRUD, mover entre colunas, concluir, etiquetas, filtros e busca |
| Tarefa composta por outras tarefas | Auto-relacionamento `tarefa_pai_id`, consulta recursiva (CTE), trigger anti-ciclo |
| React | Todo o front-end |
| MongoDB | Histórico, eventos de gamificação, conquistas, anotações, configuração do quadro |
| Banco relacional | PostgreSQL: usuários, tarefas, etiquetas e regras de negócio |
| Uso obrigatório dos dois tipos de banco | Cada banco tem papel real e justificado (seção 3) |

### 1.2 Conceito do produto

Um **Kanban pessoal gamificado**. O usuário organiza tarefas em colunas (**A fazer**, **Em andamento**, **Concluído**) e ganha **XP** ao concluí-las. O XP depende da prioridade da tarefa. Com XP o usuário sobe de **nível**, mantém uma **sequência de dias seguidos** (streak) e desbloqueia **conquistas**.

### 1.3 Regras de negócio

| Código | Regra |
|---|---|
| RN-01 | Cada tarefa pertence a um usuário. Um usuário só enxerga e altera as próprias tarefas. Acesso a tarefa de outro usuário responde **404**. |
| RN-02 | Prioridade: `baixa`, `media`, `alta`, `urgente`. Padrão: `media`. |
| RN-03 | O XP da tarefa é definido **pelo banco** (trigger) conforme a prioridade: baixa 10, media 20, alta 40, urgente 60. O cliente nunca envia XP. |
| RN-04 | Uma tarefa pode ter subtarefas (tarefa composta). Profundidade máxima: **3 níveis** (tarefa principal + 2 níveis). O banco impede ciclos e pai de outro usuário. |
| RN-05 | Uma tarefa só pode ser concluída quando **todas as suas subtarefas diretas** estiverem concluídas. |
| RN-06 | Concluir concede o XP daquela tarefa. Subtarefas também concedem o próprio XP. |
| RN-07 | Nível = `floor(sqrt(xp / 100)) + 1`. XP inicial de cada nível = `100 × (nível − 1)²`. Veja a tabela abaixo. |
| RN-08 | Streak: dias seguidos com pelo menos uma conclusão. Mesmo dia mantém; dia seguinte soma 1; quebra reinicia em 1. Na leitura, se o último dia ativo for anterior a ontem, o streak exibido é **0**. |
| RN-09 | Tarefa **concluída é imutável**: não edita, não move, não reabre (evita "farmar" XP). Pode ser excluída. Tentativa responde **409**. |
| RN-10 | O quadro mostra apenas **tarefas principais**. Subtarefas aparecem dentro do modal da tarefa. |
| RN-11 | Soltar um cartão na coluna **Concluído** executa "concluir" (RN-05 e RN-06 se aplicam), não "mover". |
| RN-12 | Não é permitido criar subtarefa dentro de tarefa concluída (409). |
| RN-13 | Conquistas são desbloqueadas uma única vez e podem dar **XP bônus**, gravado no PostgreSQL. |
| RN-14 | A coluna "Em andamento" tem limite sugerido (WIP, padrão 5). Ao ultrapassar, o front mostra um **aviso visual**, sem bloquear. |
| RN-15 | Uma tarefa **concluída** pode ser **arquivada** (coluna `arquivada_em`), deixando de aparecer no quadro ativo sem ser excluída. Arquivar é reversível, não altera XP, nível, streak, histórico nem relatórios. O arquivamento pode ser manual (`POST /api/tarefas/:id/arquivar`, em lote por `POST /api/tarefas/arquivar-concluidas`) ou automático após `diasParaArquivar` dias da conclusão, conforme a configuração do quadro. |

Tabela de níveis (exemplo):

| Nível | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| XP inicial | 0 | 100 | 400 | 900 | 1600 | 2500 |

---

## 2. Stack e dependências

**Ferramentas:** Node.js 22 LTS (mínimo 20.19, exigido pelo Vite atual), Docker Desktop, Git, VS Code.

**Extensões recomendadas do VS Code:** ESLint, Prettier, REST Client (Huachao Mao), Docker, MongoDB for VS Code, uma extensão de PostgreSQL (SQLTools + driver PostgreSQL, ou "PostgreSQL" da Microsoft), GitLens.

**Backend (CommonJS)**

| Pacote | Uso |
|---|---|
| `express@4` | Servidor HTTP (se usarem Express 5, o `asyncHandler` da seção 10 deixa de ser necessário) |
| `pg` | Driver PostgreSQL |
| `mongoose` | ODM do MongoDB (v8) |
| `bcryptjs` | Hash de senha (JavaScript puro, evita problemas de compilação no Windows) |
| `jsonwebtoken` | JWT |
| `zod` | Validação de entrada |
| `cors`, `helmet`, `express-rate-limit` | Segurança |
| `dotenv`, `morgan` | Variáveis de ambiente e log de requisições |
| `nodemon` (dev) | Reinício automático |

**Frontend (ESM)**

| Pacote | Uso |
|---|---|
| `react`, `react-dom` (18 ou 19; o `npm create vite` instala a versão atual) | Interface |
| `vite` | Build e servidor de desenvolvimento |
| `react-router-dom` | Rotas |
| `@tanstack/react-query` | Cache e sincronização de dados do servidor |
| `axios` | Cliente HTTP |
| `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | Arrastar e soltar |
| `recharts` | Gráficos |
| `react-hot-toast` | Notificações |
| Tailwind CSS v4 com `@tailwindcss/vite` | Estilos (siga a documentação oficial para a configuração; CSS comum também serve) |

---

## 3. Arquitetura

```
┌──────────────────────┐    HTTP/JSON + JWT     ┌───────────────────────────────┐
│ React (Vite :5173)   │ ─────────────────────► │ API Express (:3000)           │
│ pages / components   │ ◄───────────────────── │ routes → controllers →        │
└──────────────────────┘                        │ services → repositories       │
                                                └───────┬───────────────┬───────┘
                                                        │ pg            │ mongoose
                                             ┌──────────▼───────┐ ┌─────▼──────────────┐
                                             │ PostgreSQL       │ │ MongoDB            │
                                             │ usuarios         │ │ historico_atividades│
                                             │ tarefas          │ │ eventos_gamificacao │
                                             │ etiquetas        │ │ conquistas          │
                                             │ tarefa_etiqueta  │ │ perfis_gamificacao  │
                                             │ funções/triggers │ │ anotacoes           │
                                             └──────────────────┘ │ config_quadros      │
                                                                  └─────────────────────┘
```

**Camadas do backend**

- **routes**: define caminhos, aplica `autenticar` e `validar`.
- **controllers**: lê `req`, chama o service, devolve `res`. Sem regra de negócio.
- **services**: regras de negócio e orquestração entre os dois bancos.
- **repositories**: SQL puro e conversão `snake_case → camelCase`.

**Por que dois bancos (argumento para a apresentação)**

| PostgreSQL (relacional) | MongoDB (não relacional) |
|---|---|
| Dados estruturados com integridade referencial (FK, CHECK, UNIQUE) | Dados flexíveis, em formato de log ou documento |
| Hierarquia de tarefas (auto-relacionamento + CTE recursiva) | Histórico e eventos: muitas escritas, nunca atualizados |
| Regras transacionais: concluir tarefa, XP, nível, streak | Anotações com checklist e anexos embutidos (um documento só) |
| Triggers e funções | Configuração do quadro (estrutura que pode mudar sem migração) |

**Fluxo de "concluir tarefa"**

1. `POST /api/tarefas/:id/concluir` chega ao service.
2. O service chama `SELECT * FROM concluir_tarefa($1, $2)` no PostgreSQL. Dentro de **uma transação** o banco trava a tarefa (`FOR UPDATE`), valida as subtarefas, marca como concluída, soma XP, recalcula nível e streak.
3. Com o resultado, o service grava no MongoDB (melhor esforço): atividade `concluiu`, eventos de XP/streak/nível, atualização dos contadores do perfil e verificação de conquistas.
4. Se houver conquista com XP bônus, o service soma o bônus no PostgreSQL.
5. A API responde com a tarefa e o resumo de gamificação.

**Consistência entre os bancos:** não existe FK entre eles. O PostgreSQL é a fonte da verdade (XP, nível, streak). Se o MongoDB falhar depois do commit, o usuário já ganhou o XP e apenas o log fica incompleto. Isso é aceito e documentado como limitação.

---

## 4. Estrutura de pastas

```
kanban-gamificado/
├─ PROJETO.md
├─ CLAUDE.md                      # ou .github/copilot-instructions.md (seção 0.1)
├─ README.md
├─ docker-compose.yml
├─ .gitignore
├─ requests.http                  # testes manuais (REST Client)
├─ backend/
│  ├─ package.json
│  ├─ .env.example
│  ├─ database/
│  │  ├─ 00-config.sql            # fuso horário do banco
│  │  └─ schema.sql               # entregue junto com este guia
│  └─ src/
│     ├─ server.js                # conecta bancos e sobe a API
│     ├─ app.js                   # monta o Express
│     ├─ config/
│     │  ├─ env.js
│     │  ├─ postgres.js
│     │  └─ mongo.js
│     ├─ middlewares/
│     │  ├─ autenticar.js
│     │  ├─ validar.js
│     │  └─ tratarErros.js
│     ├─ utils/
│     │  ├─ HttpError.js
│     │  ├─ asyncHandler.js
│     │  └─ mapear.js             # snake_case → camelCase
│     ├─ schemas/                 # esquemas Zod por recurso
│     ├─ models/mongo/index.js    # mongo-models.js entregue junto com este guia
│     ├─ repositories/            # usuarios, tarefas, etiquetas
│     ├─ services/                # auth, tarefas, etiquetas, gamificacao, historico, relatorios
│     ├─ controllers/
│     └─ routes/                  # index.js + um arquivo por recurso
└─ frontend/
   ├─ package.json
   ├─ vite.config.js
   ├─ index.html
   └─ src/
      ├─ main.jsx
      ├─ App.jsx
      ├─ api/                     # cliente axios e funções por recurso
      ├─ contexts/AuthContext.jsx
      ├─ hooks/                   # useTarefas, usePerfil, etc. (React Query)
      ├─ pages/                   # Login, Cadastro, Quadro, Perfil, Relatorios
      ├─ components/
      │  ├─ layout/               # Header, RotaProtegida
      │  ├─ quadro/               # Coluna, CartaoTarefa, FiltrosQuadro
      │  ├─ tarefas/              # ModalTarefa, FormTarefa, ArvoreSubtarefas, BadgePrioridade
      │  └─ gamificacao/          # BarraXP, GradeConquistas, ToastConquista
      └─ utils/                   # formatadores de data, cores de prioridade
```

---

## 5. Infraestrutura e arquivos de configuração

### 5.1 `docker-compose.yml` (raiz)

```yaml
services:
  postgres:
    image: postgres:16
    container_name: kanban-postgres
    environment:
      POSTGRES_USER: kanban
      POSTGRES_PASSWORD: kanban123
      POSTGRES_DB: kanban
    ports:
      - "5433:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./backend/database/00-config.sql:/docker-entrypoint-initdb.d/00-config.sql:ro
      - ./backend/database/schema.sql:/docker-entrypoint-initdb.d/01-schema.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U kanban -d kanban"]
      interval: 5s
      timeout: 5s
      retries: 10

  mongo:
    image: mongo:7
    container_name: kanban-mongo
    ports:
      - "27017:27017"
    volumes:
      - mongodata:/data/db

volumes:
  pgdata:
  mongodata:
```

- Os scripts de `docker-entrypoint-initdb.d` rodam **apenas na primeira inicialização** (volume vazio). Para reaplicar o schema do zero: `docker compose down -v && docker compose up -d` (**apaga os dados**).
- Se a porta 5432 já estiver ocupada por um PostgreSQL local, use `"5433:5432"` e ajuste o `DATABASE_URL`. **Este projeto já está configurado assim nesta máquina** (porta 5433), porque há um PostgreSQL local na 5432.
- Alternativa sem Docker: MongoDB Atlas (plano gratuito) e um PostgreSQL gratuito na nuvem (Neon ou Supabase). Nesse caso rode `00-config.sql` e `schema.sql` manualmente.

### 5.2 `backend/database/00-config.sql`

```sql
-- Usa o fuso de Brasília/Recife para CURRENT_DATE (afeta o cálculo do streak)
ALTER DATABASE kanban SET timezone TO 'America/Recife';
```

Sem isso o banco usa UTC e o "dia" do streak vira às 21h no horário local.

### 5.3 `backend/.env.example` (copie para `.env`, que **não** vai para o Git)

```
PORT=3000
DATABASE_URL=postgres://kanban:kanban123@localhost:5433/kanban
MONGODB_URI=mongodb://localhost:27017/kanban
JWT_SECRET=troque-por-um-segredo-longo-e-aleatorio
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
```

### 5.4 `.gitignore` (raiz)

```
node_modules/
.env
dist/
*.log
.DS_Store
```

### 5.5 Scripts do `backend/package.json`

```json
{
  "scripts": {
    "dev": "nodemon src/server.js",
    "start": "node src/server.js"
  }
}
```

---

## 6. Modelo de dados

Os arquivos `schema.sql` (PostgreSQL), `mongo-models.js` (Mongoose) e `diagrama-er.mermaid` foram entregues junto com este guia. Copie-os assim:

- `schema.sql` → `backend/database/schema.sql`
- `mongo-models.js` → `backend/src/models/mongo/index.js`
- `diagrama-er.mermaid` → `docs/diagrama-er.mermaid` (e use na apresentação)

### 6.1 PostgreSQL

| Objeto | Descrição |
|---|---|
| `usuarios` | Login, `xp_total`, `nivel`, `streak_atual`, `melhor_streak`, `ultimo_dia_ativo` |
| `tarefas` | `tarefa_pai_id` (auto-relacionamento), `prioridade`, `status`, `posicao`, `prazo`, `xp_recompensa`, `concluida_em`, `arquivada_em` |
| `etiquetas` | Etiquetas do usuário (nome único por usuário, sem diferenciar maiúsculas) |
| `tarefa_etiqueta` | Relação N:N entre tarefas e etiquetas |
| `fn_xp_por_prioridade()` / `fn_nivel_por_xp()` | Regras de XP e de nível |
| `fn_arvore_tarefa(id, usuario)` | CTE recursiva: devolve a tarefa e todas as subtarefas, com `profundidade` e `caminho` |
| `trg_tarefas_preencher` | Preenche `atualizado_em` e `xp_recompensa` automaticamente |
| `trg_tarefas_valida_hierarquia` | Pai do mesmo usuário e sem ciclos (erro SQLSTATE `23514`) |
| `concluir_tarefa(id, usuario)` | Transação atômica: valida, conclui, soma XP, recalcula nível e streak. Retorna `xp_ganho`, `xp_total_novo`, `nivel_anterior`, `nivel_novo`, `streak_novo` |
| `v_progresso_tarefas` | Total de subtarefas e percentual concluído de cada tarefa |

**Pontos de atenção do schema**

- `xp_recompensa` é **sobrescrito pelo trigger** em todo INSERT/UPDATE. Nunca tente gravar esse campo pela aplicação.
- A constraint `ck_tarefa_conclusao` exige `concluida_em` preenchido **se e somente se** `status = 'concluida'`. Por isso concluir deve passar sempre por `concluir_tarefa()`.
- A constraint `ck_tarefa_arquivamento` exige que `arquivada_em` só seja preenchida em tarefa **concluída**. Arquivar não altera `status`, `xp_recompensa` nem `concluida_em`.
- Os índices parciais `ix_tarefas_ativas` (`WHERE arquivada_em IS NULL`) e `ix_tarefas_arquivadas` (`WHERE arquivada_em IS NOT NULL`) separam o quadro ativo do arquivo.
- A view `v_progresso_tarefas` calcula para todas as tarefas antes de filtrar por usuário. Para uma base grande, prefira `fn_arvore_tarefa()` por tarefa. Para o trabalho, a view basta.
- Erros levantados por `concluir_tarefa()`: `P0002` (tarefa não encontrada) e `P0001` (já concluída ou com subtarefas abertas). O service converte em 404 e 409.
- Contagens (`COUNT`, tipo `BIGINT`) e percentuais (`NUMERIC`) chegam do driver `pg` como **string**. Configure os parsers (seção 10.1).

### 6.2 MongoDB

| Coleção | Conteúdo | Consultas típicas |
|---|---|---|
| `historico_atividades` | Log de ações sobre tarefas (criou, editou, moveu, concluiu, excluiu) | Linha do tempo do usuário e de uma tarefa |
| `eventos_gamificacao` | XP ganho, nível, streak, conquista | Relatório de XP por dia (aggregation) |
| `conquistas` | Catálogo de medalhas (código, critério, XP bônus) | Listar catálogo; `$lookup` com perfis |
| `perfis_gamificacao` | Conquistas desbloqueadas e contadores por usuário (1 documento por usuário) | Perfil do usuário |
| `anotacoes` | Texto, checklist e anexos de uma tarefa | Listar por tarefa |
| `config_quadros` | Colunas, tema, ordenação, limite WIP e `diasParaArquivar` | Ler e salvar preferências |

- `usuarioId` e `tarefaId` guardam os ids numéricos do PostgreSQL.
- Ao excluir uma tarefa no PostgreSQL, apague também as anotações dela no MongoDB.
- `PerfilGamificacao` e `ConfigQuadro` são criados sob demanda com `findOneAndUpdate({ usuarioId }, {}, { upsert: true, new: true })`. O Mongoose aplica os valores padrão do schema no upsert.
- O catálogo de conquistas é populado por `semearConquistas()` no início do servidor (é idempotente).

---

## 7. API REST (contratos)

**Convenções**

- Prefixo `/api`. JSON em `camelCase`. Datas em ISO 8601.
- Autenticação: `Authorization: Bearer <token>` em tudo, exceto cadastro, login e saúde.
- Ids na URL são inteiros.
- Erro: `{ "erro": { "codigo": "NAO_ENCONTRADO", "mensagem": "Tarefa não encontrada.", "detalhes": [] } }`

| Status | Quando | `codigo` |
|---|---|---|
| 400 | Validação (Zod), id inválido | `VALIDACAO` |
| 401 | Token ausente, inválido ou credenciais erradas | `NAO_AUTENTICADO` |
| 404 | Não existe ou pertence a outro usuário | `NAO_ENCONTRADO` |
| 409 | Conflito ou regra de estado (e-mail duplicado, tarefa concluída, subtarefas abertas) | `CONFLITO` |
| 422 | Regra de negócio (profundidade máxima, ciclo) | `REGRA_DE_NEGOCIO` |
| 429 | Limite de requisições | `MUITAS_REQUISICOES` |
| 500 | Erro interno | `ERRO_INTERNO` |

### 7.1 Autenticação

| Método e rota | Corpo | Resposta |
|---|---|---|
| `POST /api/auth/cadastro` | `{ nome, email, senha }` (senha: mínimo 8 caracteres) | `201 { usuario, token }` |
| `POST /api/auth/login` | `{ email, senha }` | `200 { usuario, token }` |
| `GET /api/auth/me` | (nenhum) | `200 { usuario }` com resumo de gamificação |

Formato de `usuario`:

```json
{
  "id": 1,
  "nome": "Usuário Teste",
  "email": "teste@exemplo.com",
  "xpTotal": 140,
  "nivel": 2,
  "xpNivelAtual": 100,
  "xpProximoNivel": 400,
  "streakAtual": 3
}
```

`xpNivelAtual = 100 × (nivel − 1)²` e `xpProximoNivel = 100 × nivel²`. `streakAtual` segue a RN-08.

### 7.2 Tarefas

| Método e rota | Descrição |
|---|---|
| `GET /api/tarefas` | Lista **tarefas principais** (sem pai) com etiquetas e progresso. Filtros: `status`, `prioridade`, `etiquetaId`, `busca` (título, `ILIKE`) e `arquivadas` (`true` mostra o arquivo; padrão mostra só as ativas). Ordem: `posicao, id` |
| `GET /api/tarefas/:id` | Detalhe com `subtarefas` (árvore aninhada, montada a partir de `fn_arvore_tarefa`), etiquetas e progresso |
| `POST /api/tarefas` | Cria. Corpo: `{ titulo, descricao?, prioridade?, prazo?, tarefaPaiId?, etiquetaIds? }`. Nasce em `a_fazer` na última posição |
| `PATCH /api/tarefas/:id` | Edita `titulo`, `descricao`, `prioridade`, `prazo` (aceita `null`) e `etiquetaIds` (substitui o conjunto). **Não** altera `status`, `posicao` nem `tarefaPaiId` |
| `PATCH /api/tarefas/:id/mover` | Corpo `{ status, posicao }` com `status` ∈ `a_fazer`, `em_andamento` (`concluida` é rejeitado com 400) |
| `POST /api/tarefas/:id/concluir` | Conclui e retorna a gamificação |
| `DELETE /api/tarefas/:id` | Exclui a tarefa e as subtarefas (cascata) e as anotações no MongoDB. `204` |
| `POST /api/tarefas/:id/arquivar` | Arquiva uma tarefa **concluída**. Já arquivada ou não concluída responde **409**. Não altera XP |
| `POST /api/tarefas/:id/desarquivar` | Desarquiva (volta ao quadro ativo). Não arquivada responde **409** |
| `POST /api/tarefas/arquivar-concluidas` | Arquiva em lote todas as tarefas concluídas ativas do usuário. Retorna `{ total }` |

Formato de tarefa:

```json
{
  "id": 12,
  "titulo": "Entregar trabalho",
  "descricao": null,
  "prioridade": "alta",
  "status": "em_andamento",
  "posicao": 0,
  "prazo": "2026-12-01T20:00:00.000Z",
  "xpRecompensa": 40,
  "concluidaEm": null,
  "arquivadaEm": null,
  "tarefaPaiId": null,
  "criadoEm": "2026-11-20T12:00:00.000Z",
  "atualizadoEm": "2026-11-20T12:00:00.000Z",
  "etiquetas": [{ "id": 1, "nome": "Faculdade", "cor": "#6366F1" }],
  "progresso": { "totalSubtarefas": 3, "subtarefasConcluidas": 1, "percentual": 33.3 }
}
```

`progresso.percentual` é `null` quando não há subtarefas. No detalhe, cada item de `subtarefas` tem os campos da tarefa (sem `etiquetas` e `progresso`) mais `profundidade` e a lista `subtarefas` aninhada.

`arquivadaEm` fica `null` enquanto a tarefa está ativa e recebe a data/hora ao arquivar. Tarefas arquivadas só aparecem com `GET /api/tarefas?arquivadas=true`; o detalhe (`GET /api/tarefas/:id`) continua acessível.

Resposta de `POST /api/tarefas/:id/concluir`:

```json
{
  "tarefa": { "id": 12, "status": "concluida", "concluidaEm": "2026-11-20T15:00:00.000Z" },
  "gamificacao": {
    "xpGanho": 40,
    "xpTotal": 150,
    "nivelAnterior": 1,
    "nivelAtual": 2,
    "streakAtual": 3,
    "conquistasDesbloqueadas": [
      { "codigo": "primeira_tarefa", "nome": "Primeiro passo", "icone": "🌱", "xpBonus": 10 }
    ]
  }
}
```

`xpTotal` já inclui eventuais bônus de conquistas.

### 7.3 Etiquetas

| Método e rota | Descrição |
|---|---|
| `GET /api/etiquetas` | Lista as do usuário |
| `POST /api/etiquetas` | `{ nome, cor? }`. Nome repetido responde 409 |
| `PATCH /api/etiquetas/:id` | Edita nome e cor |
| `DELETE /api/etiquetas/:id` | Exclui (remove o vínculo com tarefas). `204` |

### 7.4 Anotações (MongoDB)

Antes de qualquer operação, confirme no PostgreSQL que a tarefa pertence ao usuário.

| Método e rota | Descrição |
|---|---|
| `GET /api/tarefas/:id/anotacoes` | Lista por data decrescente |
| `POST /api/tarefas/:id/anotacoes` | `{ texto, checklist?, anexos? }` |
| `PATCH /api/anotacoes/:id` | Edita texto, checklist e anexos (valide o dono pelo `usuarioId` do documento) |
| `DELETE /api/anotacoes/:id` | Exclui. `204` |

### 7.5 Gamificação, histórico, configuração e relatórios

| Método e rota | Descrição |
|---|---|
| `GET /api/gamificacao/perfil` | Resumo do usuário + contadores + **catálogo completo de conquistas** com `desbloqueada` e `desbloqueadaEm` |
| `GET /api/gamificacao/eventos?limite=20` | Últimos eventos (XP, nível, conquistas) |
| `GET /api/historico?tarefaId=&limite=50` | Linha do tempo de atividades |
| `GET /api/config/quadro` | Configuração do quadro (cria a padrão se não existir) |
| `PUT /api/config/quadro` | Salva colunas, tema, `mostrarConcluidas`, ordenação, limite WIP e `diasParaArquivar` (`null` desativa o arquivamento automático) |
| `GET /api/relatorios/resumo` | PostgreSQL: contagem por status e prioridade, tarefas atrasadas, concluídas na semana |
| `GET /api/relatorios/xp-por-dia?dias=30` | MongoDB (aggregation): XP e tarefas por dia |
| `GET /api/relatorios/atividades-por-tipo?dias=30` | MongoDB (aggregation): ações por tipo |
| `GET /api/saude` | `{ postgres: "ok", mongo: "ok" }` (sem autenticação) |

Formato de `GET /api/gamificacao/perfil`:

```json
{
  "xpTotal": 150,
  "nivel": 2,
  "xpNivelAtual": 100,
  "xpProximoNivel": 400,
  "streakAtual": 3,
  "melhorStreak": 3,
  "contadores": { "tarefasConcluidas": 4, "urgentesConcluidas": 1 },
  "conquistas": [
    {
      "codigo": "primeira_tarefa",
      "nome": "Primeiro passo",
      "descricao": "Conclua sua primeira tarefa.",
      "icone": "🌱",
      "xpBonus": 10,
      "desbloqueada": true,
      "desbloqueadaEm": "2026-11-20T15:00:00.000Z"
    }
  ]
}
```

O perfil é criado sob demanda (upsert) quando não existe. `melhorStreak` vem do PostgreSQL (fonte da verdade) e o catálogo de conquistas é ordenado por `xpBonus` e `codigo`.

Formato de `GET /api/relatorios/resumo`:

```json
{
  "porStatus": [
    { "status": "a_fazer", "total": 2 },
    { "status": "em_andamento", "total": 0 },
    { "status": "concluida", "total": 8 }
  ],
  "porPrioridade": [
    { "prioridade": "baixa", "total": 0 },
    { "prioridade": "media", "total": 8 },
    { "prioridade": "alta", "total": 1 },
    { "prioridade": "urgente", "total": 1 }
  ],
  "atrasadas": [
    { "id": 5, "titulo": "Entregar relatório", "prazo": "2026-11-10T20:00:00.000Z", "prioridade": "alta" }
  ],
  "concluidasNaSemana": 8
}
```

Os status e prioridades sem tarefas aparecem com `total: 0`, na ordem fixa acima. `concluidasNaSemana` considera a semana ISO corrente (`concluida_em >= date_trunc('week', now())`).

`GET /api/gamificacao/eventos` e `GET /api/historico` devolvem listas em ordem decrescente de `criadoEm`, com `id` (ObjectId em string) e `limite` padrão 20 e 50, respectivamente. `GET /api/config/quadro` cria a configuração padrão sob demanda; `PUT` faz upsert apenas dos campos enviados.

---

## 8. Segurança e validação

- **Senhas:** `bcryptjs` com custo 10. Nunca devolver `senha_hash`.
- **JWT:** payload `{ sub: usuarioId }`, validade de 7 dias, segredo vindo do `.env`. O token fica no `localStorage` (simples para o trabalho). Registre na apresentação que a alternativa mais segura é cookie `httpOnly`.
- **Login:** mensagem genérica ("E-mail ou senha inválidos") para não revelar se o e-mail existe. Aplique `express-rate-limit` em `POST /api/auth/cadastro` e `POST /api/auth/login` (20 requisições a cada 15 minutos); `GET /api/auth/me` não é limitado.
- **Propriedade dos dados (RN-01):** todo SQL de tarefas e etiquetas inclui `usuario_id = $n`. Recurso de outro usuário responde 404.
- **SQL injection:** somente consultas parametrizadas. Para `busca`, monte `'%' || $n || '%'` no SQL ou concatene o `%` no valor, sempre como parâmetro.
- **Validação:** Zod em corpo, query e params. Rejeite campos desconhecidos nos corpos (`.strict()`).
- **Cabeçalhos e CORS:** `helmet()` e `cors({ origin: CORS_ORIGIN })`.
- **Segredos:** `.env` fora do Git, `.env.example` versionado.
- **Mongo:** nunca passe `req.body` direto para `find`/`update`. Monte o filtro com campos conhecidos (evita injeção de operadores como `$ne`).

---

## 9. Frontend (React)

### 9.1 Rotas

| Rota | Página | Acesso |
|---|---|---|
| `/login`, `/cadastro` | Autenticação | Pública |
| `/` | Quadro Kanban | Protegida |
| `/perfil` | Nível, XP, streak, conquistas | Protegida |
| `/relatorios` | Gráficos e indicadores | Protegida |

`RotaProtegida` redireciona para `/login` sem token. O interceptor do axios envia o token e, ao receber 401, faz logout e redireciona.

### 9.2 Layout

Cabeçalho fixo: nome do app, navegação (Quadro, Perfil, Relatórios), **badge de nível**, **barra de XP** até o próximo nível, **streak 🔥** e botão sair. A barra de XP usa `xpNivelAtual` e `xpProximoNivel` de `GET /api/auth/me`.

### 9.3 Quadro

- Três colunas (A fazer, Em andamento, Concluído) com contador de cartões. Em andamento mostra aviso quando passa do limite WIP (RN-14).
- Barra de filtros: busca por título, prioridade, etiqueta.
- Botão "Nova tarefa" abre um formulário (título, descrição, prioridade, prazo, etiquetas).
- **Cartão:** título, badge de prioridade (cor por nível), prazo (vermelho quando atrasado), etiquetas, barra de progresso das subtarefas (`2/5`) e XP (`+40 XP`). Clique abre o modal.
- **Arrastar e soltar** com `@dnd-kit`:
  - Dentro da coluna ou entre A fazer e Em andamento: `PATCH /mover` com a nova posição.
  - Solto em **Concluído**: `POST /concluir` (RN-11).
  - Atualização **otimista**: a UI move o cartão na hora; se a API falhar, desfaz e mostra o `mensagem` do erro em um toast.
  - Configure o sensor com `activationConstraint: { distance: 5 }` para o clique não virar arrasto.
  - Cartões concluídos não são arrastáveis (RN-09).
- Botões **"Arquivar concluídas"** (lote) e **"Ver arquivadas"/"Voltar ao quadro"**: o segundo alterna `GET /tarefas?arquivadas=true`. Arquivadas não aparecem no quadro ativo (RN-15).

### 9.4 Modal da tarefa

Abas:

1. **Detalhes**: edição de título, descrição, prioridade, prazo e etiquetas. Somente leitura se concluída.
2. **Subtarefas**: árvore indentada. Cada item tem caixa de seleção que chama `concluir`, botão de adicionar subtarefa abaixo dele (oculto no 3º nível ou em tarefa concluída) e botão de excluir. Mostre a barra de progresso do total.
3. **Anotações** (diferencial): lista, formulário com texto e checklist.
4. **Histórico** (diferencial): linha do tempo vinda de `/api/historico?tarefaId=`.

No cabeçalho do modal, uma tarefa **concluída** exibe o botão **"Arquivar"**; se já estiver arquivada, exibe **"Desarquivar"**. Essas ações chamam `POST /api/tarefas/:id/arquivar` e `/desarquivar` e não alteram XP (RN-15).

### 9.5 Gamificação na interface

Ao concluir uma tarefa, a resposta de `/concluir` dispara, em sequência: toast **"+40 XP"**, modal ou animação **"Você chegou ao nível 2!"** quando `nivelAtual > nivelAnterior`, e um toast para cada item de `conquistasDesbloqueadas`. A página **Perfil** mostra a barra de XP, o streak, o melhor streak, os contadores e a grade de conquistas (bloqueadas em cinza com o critério visível).

### 9.6 Relatórios e configurações

- Gráfico de linhas ou barras de **XP por dia** (`xp-por-dia`).
- Gráficos de pizza de tarefas **por status** e **por prioridade** (`resumo`).
- Lista de **tarefas atrasadas** e indicador de concluídas na semana.
- Modal "Configurações do quadro": tema, mostrar concluídas, ordenação, limite WIP e **arquivar concluídas após N dias** (`diasParaArquivar`, vazio desativa) via `PUT /config/quadro`.

### 9.7 Estado e dados

- **React Query** com chaves `['tarefas', filtros]`, `['tarefa', id]`, `['perfil']`, `['me']`, `['config']`, `['relatorios', tipo]`.
- Após concluir: invalide `tarefas`, `tarefa`, `perfil` e `me`.
- `AuthContext` guarda `token` e `usuario`.
- Todas as telas tratam **carregando**, **vazio** e **erro**.
- Layout responsivo (no celular, as colunas rolam na horizontal).

---

## 10. Trechos de referência (código-chave)

Estes trechos cobrem as partes sutis do projeto (conexões, erros, autenticação, regras de tarefa, conclusão e gamificação). O restante (CRUDs simples, telas) a IA gera a partir dos contratos da seção 7.

### 10.1 Configuração e inicialização do backend

`src/config/env.js`

```js
require('dotenv').config();

const obrigatorias = ['DATABASE_URL', 'MONGODB_URI', 'JWT_SECRET'];
for (const chave of obrigatorias) {
  if (!process.env[chave]) throw new Error(`Variável de ambiente ausente: ${chave}`);
}

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  DATABASE_URL: process.env.DATABASE_URL,
  MONGODB_URI: process.env.MONGODB_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
};
```

`src/config/postgres.js`

```js
const { Pool, types } = require('pg');
const env = require('./env');

// COUNT() e BIGINT (oid 20) e NUMERIC (oid 1700) chegam como string por padrão; converte para número
types.setTypeParser(20, (valor) => parseInt(valor, 10));
types.setTypeParser(1700, (valor) => parseFloat(valor));

const pool = new Pool({ connectionString: env.DATABASE_URL });
pool.on('error', (err) => console.error('[postgres] erro inesperado no pool:', err.message));

module.exports = pool;
```

`src/config/mongo.js`

```js
const mongoose = require('mongoose');
const env = require('./env');

async function conectarMongo() {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.log('MongoDB conectado');
}

module.exports = { conectarMongo };
```

`src/server.js`

```js
const app = require('./app');
const env = require('./config/env');
const pool = require('./config/postgres');
const { conectarMongo } = require('./config/mongo');
const { semearConquistas } = require('./models/mongo');

async function iniciar() {
  await pool.query('SELECT 1');
  console.log('PostgreSQL conectado');
  await conectarMongo();
  await semearConquistas();
  app.listen(env.PORT, () => console.log(`API em http://localhost:${env.PORT}`));
}

iniciar().catch((err) => {
  console.error('Falha ao iniciar:', err);
  process.exit(1);
});
```

`src/app.js`

```js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const rotas = require('./routes');
const HttpError = require('./utils/HttpError');
const tratarErros = require('./middlewares/tratarErros');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: '100kb' }));
app.use(morgan('dev'));

app.use('/api', rotas);
app.use((_req, _res, next) => next(new HttpError(404, 'Rota não encontrada.')));
app.use(tratarErros);

module.exports = app;
```

### 10.2 Utilitários e middlewares

`src/utils/HttpError.js`

```js
const CODIGOS = {
  400: 'VALIDACAO',
  401: 'NAO_AUTENTICADO',
  404: 'NAO_ENCONTRADO',
  409: 'CONFLITO',
  422: 'REGRA_DE_NEGOCIO',
  429: 'MUITAS_REQUISICOES',
};

class HttpError extends Error {
  constructor(status, mensagem, detalhes = []) {
    super(mensagem);
    this.status = status;
    this.codigo = CODIGOS[status] || 'ERRO';
    this.detalhes = detalhes;
  }
}

module.exports = HttpError;
```

`src/utils/asyncHandler.js` (desnecessário no Express 5)

```js
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
```

`src/utils/mapear.js` (snake_case → camelCase, para linhas "planas")

```js
const paraCamel = (texto) => texto.replace(/_([a-z])/g, (_, letra) => letra.toUpperCase());

function mapear(linha) {
  if (!linha) return linha;
  return Object.fromEntries(Object.entries(linha).map(([chave, valor]) => [paraCamel(chave), valor]));
}

const mapearLista = (linhas) => linhas.map(mapear);

module.exports = { mapear, mapearLista };
```

Atenção: `mapear` só converte o primeiro nível. Se uma consulta devolver JSON aninhado (`json_agg`, `json_build_object`), nomeie as chaves já em camelCase no próprio SQL.

`src/middlewares/validar.js` (guarda o resultado em `req.dados`, sem sobrescrever `req.query`, que é somente leitura no Express 5)

```js
const validar = (esquemas) => (req, _res, next) => {
  try {
    req.dados = {
      params: esquemas.params ? esquemas.params.parse(req.params) : req.params,
      query: esquemas.query ? esquemas.query.parse(req.query) : req.query,
      body: esquemas.body ? esquemas.body.parse(req.body) : req.body,
    };
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = validar;
```

Exemplo de uso (`routes/tarefas.routes.js`):

```js
const { z } = require('zod');

const idParam = z.object({ id: z.coerce.number().int().positive() });

const criarTarefaBody = z
  .object({
    titulo: z.string().trim().min(1).max(150),
    descricao: z.string().max(5000).nullish(),
    prioridade: z.enum(['baixa', 'media', 'alta', 'urgente']).optional(),
    prazo: z.coerce.date().nullish(),
    tarefaPaiId: z.number().int().positive().nullish(),
    etiquetaIds: z.array(z.number().int().positive()).max(20).optional(),
  })
  .strict();

router.post('/', validar({ body: criarTarefaBody }), asyncHandler(controller.criar));
router.post('/:id/concluir', validar({ params: idParam }), asyncHandler(controller.concluir));
```

`src/middlewares/autenticar.js`

```js
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

function autenticar(req, _res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) return next(new HttpError(401, 'Token ausente.'));
  try {
    const { sub } = jwt.verify(token, env.JWT_SECRET);
    req.usuarioId = Number(sub);
    return next();
  } catch {
    return next(new HttpError(401, 'Token inválido ou expirado.'));
  }
}

module.exports = autenticar;
```

`src/middlewares/tratarErros.js`

```js
const { ZodError } = require('zod');
const HttpError = require('../utils/HttpError');

const responder = (res, status, codigo, mensagem, detalhes = []) =>
  res.status(status).json({ erro: { codigo, mensagem, detalhes } });

function tratarErros(err, _req, res, _next) {
  if (err instanceof HttpError) return responder(res, err.status, err.codigo, err.message, err.detalhes);

  if (err instanceof ZodError) {
    const detalhes = err.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message }));
    return responder(res, 400, 'VALIDACAO', 'Dados inválidos.', detalhes);
  }

  // Erros do PostgreSQL (SQLSTATE)
  if (err.code === '23505') return responder(res, 409, 'CONFLITO', 'Registro já existe.');
  if (err.code === '23514') return responder(res, 422, 'REGRA_DE_NEGOCIO', err.message);
  if (err.code === '23503') return responder(res, 400, 'VALIDACAO', 'Referência inválida.');
  if (err.code === '22P02') return responder(res, 400, 'VALIDACAO', 'Valor em formato inválido.');

  console.error(err);
  return responder(res, 500, 'ERRO_INTERNO', 'Erro interno do servidor.');
}

module.exports = tratarErros;
```

### 10.3 Autenticação e resumo do usuário

`src/services/auth.service.js`

```js
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/postgres');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');
const { mapear } = require('../utils/mapear');

// streak_efetivo: se o último dia ativo é anterior a ontem, o streak exibido é 0 (RN-08)
const COLUNAS_USUARIO = `id, nome, email, xp_total, nivel,
  CASE WHEN ultimo_dia_ativo >= CURRENT_DATE - 1 THEN streak_atual ELSE 0 END AS streak_efetivo`;

function montarUsuario(l) {
  return {
    id: l.id,
    nome: l.nome,
    email: l.email,
    xpTotal: l.xpTotal,
    nivel: l.nivel,
    xpNivelAtual: 100 * (l.nivel - 1) ** 2,
    xpProximoNivel: 100 * l.nivel ** 2,
    streakAtual: l.streakEfetivo,
  };
}

const gerarToken = (usuarioId) =>
  jwt.sign({ sub: usuarioId }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

async function cadastrar({ nome, email, senha }) {
  const senhaHash = await bcrypt.hash(senha, 10);
  try {
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1, lower($2), $3)
       RETURNING ${COLUNAS_USUARIO}`,
      [nome, email, senhaHash]
    );
    const usuario = montarUsuario(mapear(rows[0]));
    return { usuario, token: gerarToken(usuario.id) };
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'E-mail já cadastrado.');
    throw err;
  }
}

async function login({ email, senha }) {
  const { rows } = await pool.query(
    `SELECT ${COLUNAS_USUARIO}, senha_hash FROM usuarios WHERE lower(email) = lower($1)`,
    [email]
  );
  const linha = mapear(rows[0]);
  const senhaConfere = linha && (await bcrypt.compare(senha, linha.senhaHash));
  if (!senhaConfere) throw new HttpError(401, 'E-mail ou senha inválidos.');
  const usuario = montarUsuario(linha);
  return { usuario, token: gerarToken(usuario.id) };
}

async function buscarUsuario(usuarioId) {
  const { rows } = await pool.query(`SELECT ${COLUNAS_USUARIO} FROM usuarios WHERE id = $1`, [usuarioId]);
  if (!rows[0]) throw new HttpError(401, 'Usuário não encontrado.');
  return montarUsuario(mapear(rows[0]));
}

module.exports = { cadastrar, login, buscarUsuario, COLUNAS_USUARIO, montarUsuario };
```

### 10.4 Criar tarefa (profundidade, posição e etiquetas)

Trecho de `src/services/tarefas.service.js`:

```js
const pool = require('../config/postgres');
const HttpError = require('../utils/HttpError');
const { mapear } = require('../utils/mapear');
const historico = require('./historico.service');

const PROFUNDIDADE_MAXIMA = 3;

async function criar(usuarioId, dados) {
  const {
    titulo, descricao = null, prioridade = 'media',
    prazo = null, tarefaPaiId = null, etiquetaIds = [],
  } = dados;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (tarefaPaiId !== null) {
      const { rows: [pai] } = await client.query(
        'SELECT status FROM tarefas WHERE id = $1 AND usuario_id = $2',
        [tarefaPaiId, usuarioId]
      );
      if (!pai) throw new HttpError(404, 'Tarefa pai não encontrada.');
      if (pai.status === 'concluida') {
        throw new HttpError(409, 'Não é possível adicionar subtarefa a uma tarefa concluída.');
      }

      // Profundidade do pai: sobe pela hierarquia contando os níveis (principal = 1)
      const { rows: [{ profundidade }] } = await client.query(
        `WITH RECURSIVE ancestrais AS (
           SELECT id, tarefa_pai_id, 1 AS nivel FROM tarefas WHERE id = $1
           UNION ALL
           SELECT t.id, t.tarefa_pai_id, a.nivel + 1
           FROM tarefas t JOIN ancestrais a ON t.id = a.tarefa_pai_id
         )
         SELECT MAX(nivel) AS profundidade FROM ancestrais`,
        [tarefaPaiId]
      );
      if (profundidade >= PROFUNDIDADE_MAXIMA) {
        throw new HttpError(422, 'Profundidade máxima de subtarefas atingida (3 níveis).');
      }
    }

    // Última posição entre os "irmãos" que estão em A fazer
    const { rows: [{ proxima }] } = await client.query(
      `SELECT COALESCE(MAX(posicao), -1) + 1 AS proxima FROM tarefas
       WHERE usuario_id = $1 AND status = 'a_fazer' AND tarefa_pai_id IS NOT DISTINCT FROM $2`,
      [usuarioId, tarefaPaiId]
    );

    const { rows: [tarefa] } = await client.query(
      `INSERT INTO tarefas (usuario_id, tarefa_pai_id, titulo, descricao, prioridade, prazo, posicao)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [usuarioId, tarefaPaiId, titulo, descricao, prioridade, prazo, proxima]
    );

    if (etiquetaIds.length > 0) {
      // O filtro por usuario_id garante que só etiquetas do próprio usuário sejam vinculadas
      await client.query(
        `INSERT INTO tarefa_etiqueta (tarefa_id, etiqueta_id)
         SELECT $1::int, id FROM etiquetas WHERE usuario_id = $2 AND id = ANY($3::int[])`,
        [tarefa.id, usuarioId, etiquetaIds]
      );
    }

    await client.query('COMMIT');
    await historico.registrar({ usuarioId, tarefaId: tarefa.id, tipo: 'criou', statusNovo: 'a_fazer' });
    return mapear(tarefa);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

`src/services/historico.service.js` (nunca lança erro: o MongoDB é "melhor esforço")

```js
const { AtividadeTarefa } = require('../models/mongo');

async function registrar(dados) {
  try {
    await AtividadeTarefa.create(dados);
  } catch (err) {
    console.error('[historico] falha ao registrar:', err.message);
  }
}

module.exports = { registrar };
```

### 10.5 Mover tarefa no quadro

```js
async function mover(usuarioId, id, { status, posicao }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: [t] } = await client.query(
      'SELECT id, status, tarefa_pai_id FROM tarefas WHERE id = $1 AND usuario_id = $2 FOR UPDATE',
      [id, usuarioId]
    );
    if (!t) throw new HttpError(404, 'Tarefa não encontrada.');
    if (t.status === 'concluida') throw new HttpError(409, 'Tarefa concluída não pode ser movida.');

    // Abre espaço na posição de destino entre os "irmãos" da coluna
    await client.query(
      `UPDATE tarefas SET posicao = posicao + 1
       WHERE usuario_id = $1 AND status = $2 AND tarefa_pai_id IS NOT DISTINCT FROM $3
         AND posicao >= $4 AND id <> $5`,
      [usuarioId, status, t.tarefa_pai_id, posicao, id]
    );

    const { rows: [atualizada] } = await client.query(
      'UPDATE tarefas SET status = $1, posicao = $2 WHERE id = $3 RETURNING *',
      [status, posicao, id]
    );

    await client.query('COMMIT');
    await historico.registrar({
      usuarioId, tarefaId: id, tipo: 'moveu', statusAnterior: t.status, statusNovo: status,
    });
    return mapear(atualizada);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

As posições não precisam ser contíguas: o que importa é a ordem. **Na implementação entregue**, em vez de apenas abrir espaço com `posicao + 1` (o que erra a ordem ao mover um cartão para baixo dentro da mesma coluna), a transação reindexa a coluna de destino e a de origem em `0..n-1` com `unnest(...) WITH ORDINALITY`. O Zod do corpo deve aceitar `status` apenas `a_fazer` ou `em_andamento`, e `posicao` inteiro maior ou igual a 0.

### 10.6 Concluir tarefa

```js
const gamificacao = require('./gamificacao.service');
const { COLUNAS_USUARIO, montarUsuario } = require('./auth.service');

async function concluir(usuarioId, tarefaId) {
  // 1. Regra de negócio e transação no PostgreSQL
  let resultado;
  try {
    const { rows } = await pool.query('SELECT * FROM concluir_tarefa($1, $2)', [tarefaId, usuarioId]);
    resultado = mapear(rows[0]); // xpGanho, xpTotalNovo, nivelAnterior, nivelNovo, streakNovo
  } catch (err) {
    if (err.code === 'P0002') throw new HttpError(404, 'Tarefa não encontrada.');
    if (err.code === 'P0001') throw new HttpError(409, err.message);
    throw err;
  }

  const { rows: [tarefa] } = await pool.query('SELECT * FROM tarefas WHERE id = $1', [tarefaId]);

  // 2. MongoDB (melhor esforço): uma falha aqui NÃO desfaz o XP já confirmado
  let conquistasDesbloqueadas = [];
  try {
    conquistasDesbloqueadas = await gamificacao.registrarConclusao({
      usuarioId, tarefa: mapear(tarefa), resultado,
    });
  } catch (err) {
    console.error('[gamificacao] falha ao registrar no MongoDB:', err.message);
  }

  // 3. Estado final do usuário (já inclui bônus de conquistas)
  const { rows: [u] } = await pool.query(`SELECT ${COLUNAS_USUARIO} FROM usuarios WHERE id = $1`, [usuarioId]);
  const usuario = montarUsuario(mapear(u));

  return {
    tarefa: mapear(tarefa),
    gamificacao: {
      xpGanho: resultado.xpGanho,
      xpTotal: usuario.xpTotal,
      nivelAnterior: resultado.nivelAnterior,
      nivelAtual: usuario.nivel,
      streakAtual: usuario.streakAtual,
      conquistasDesbloqueadas,
    },
  };
}
```

### 10.7 Gamificação no MongoDB

`src/services/gamificacao.service.js`

```js
const pool = require('../config/postgres');
const { AtividadeTarefa, EventoGamificacao, Conquista, PerfilGamificacao } = require('../models/mongo');

async function registrarConclusao({ usuarioId, tarefa, resultado }) {
  const { xpGanho, nivelAnterior, nivelNovo, streakNovo } = resultado;

  await AtividadeTarefa.create({
    usuarioId, tarefaId: tarefa.id, tipo: 'concluiu', statusNovo: 'concluida',
  });

  const eventos = [
    { usuarioId, tipo: 'xp_ganho', tarefaId: tarefa.id, xp: xpGanho },
    { usuarioId, tipo: 'streak_atualizado', tarefaId: tarefa.id, streak: streakNovo },
  ];
  if (nivelNovo > nivelAnterior) {
    eventos.push({ usuarioId, tipo: 'nivel_subiu', nivelAnterior, nivelNovo });
  }

  // Contadores do perfil (cria o documento na primeira vez)
  const perfil = await PerfilGamificacao.findOneAndUpdate(
    { usuarioId },
    {
      $inc: {
        'contadores.tarefasConcluidas': 1,
        'contadores.urgentesConcluidas': tarefa.prioridade === 'urgente' ? 1 : 0,
      },
      $max: { 'contadores.melhorStreak': streakNovo },
    },
    { upsert: true, new: true }
  );

  // Verifica conquistas. Repete porque o bônus de XP pode subir o nível e liberar outra.
  const catalogo = await Conquista.find().lean();
  const jaTem = new Set(perfil.conquistas.map((c) => c.codigo));
  const desbloqueadas = [];
  let nivelAtual = nivelNovo;
  let houveNova = true;

  while (houveNova) {
    houveNova = false;
    const valores = {
      tarefas_concluidas: perfil.contadores.tarefasConcluidas,
      urgentes_concluidas: perfil.contadores.urgentesConcluidas,
      streak: perfil.contadores.melhorStreak,
      nivel: nivelAtual,
    };

    for (const c of catalogo) {
      if (jaTem.has(c.codigo) || valores[c.criterio.metrica] < c.criterio.valorMinimo) continue;
      jaTem.add(c.codigo);

      // O filtro $ne evita conquista duplicada se duas requisições concluírem ao mesmo tempo
      const r = await PerfilGamificacao.updateOne(
        { usuarioId, 'conquistas.codigo': { $ne: c.codigo } },
        { $push: { conquistas: { codigo: c.codigo } } }
      );
      if (r.modifiedCount === 0) continue;

      houveNova = true;
      desbloqueadas.push({ codigo: c.codigo, nome: c.nome, icone: c.icone, xpBonus: c.xpBonus });
      eventos.push({ usuarioId, tipo: 'conquista_desbloqueada', conquistaCodigo: c.codigo, xp: c.xpBonus });

      if (c.xpBonus > 0) {
        // O bônus fica no PostgreSQL (fonte da verdade do XP). No UPDATE, as expressões
        // do SET usam os valores antigos da linha, então o nível sai correto.
        const { rows } = await pool.query(
          `UPDATE usuarios SET xp_total = xp_total + $2, nivel = fn_nivel_por_xp(xp_total + $2)
           WHERE id = $1 RETURNING nivel`,
          [usuarioId, c.xpBonus]
        );
        if (rows[0].nivel > nivelAtual) {
          eventos.push({ usuarioId, tipo: 'nivel_subiu', nivelAnterior: nivelAtual, nivelNovo: rows[0].nivel });
          nivelAtual = rows[0].nivel;
        }
      }
    }
  }

  await EventoGamificacao.insertMany(eventos);
  return desbloqueadas;
}

module.exports = { registrarConclusao };
```

### 10.8 Cliente HTTP do frontend

`frontend/src/api/cliente.js`

```js
import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (resposta) => resposta,
  (erro) => {
    const ehLogin = erro.config?.url?.includes('/auth/login');
    if (erro.response?.status === 401 && !ehLogin) {
      localStorage.removeItem('token');
      window.location.assign('/login');
    }
    return Promise.reject(erro);
  }
);

export const mensagemDeErro = (erro) =>
  erro.response?.data?.erro?.mensagem ?? 'Não foi possível concluir a operação.';
```

Lógica ao soltar um cartão no quadro (`onDragEnd`):

```
colunaDestino = coluna onde o cartão foi solto
se colunaDestino == 'concluida':
    chamar POST /tarefas/:id/concluir        (RN-11)
    sucesso -> disparar toasts de XP, nível e conquistas; invalidar queries
    erro    -> reverter o cartão e mostrar mensagemDeErro(erro)
senão:
    posicao = índice do cartão na coluna de destino
    atualizar o cache de forma otimista
    chamar PATCH /tarefas/:id/mover { status: colunaDestino, posicao }
    erro    -> reverter o cache e mostrar mensagemDeErro(erro)
```

---

## 11. Passo a passo por fases

Legenda: ⭐ **Essencial** (necessário para cumprir o enunciado) e ➕ **Diferencial** (agrega nota se houver tempo). Faça **um commit por fase** (`feat: fase 3 - autenticação`). Antes de cada fase, peça à IA: *"Leia o PROJETO.md e confirme o que vamos fazer na Fase N antes de escrever código."*

---

### Fase 0 — Preparação do ambiente e do repositório ⭐

**Objetivo:** ambiente pronto e repositório compartilhado organizado.

**Passos**

1. Instale Node.js 22 LTS (ou 20.19+), Git, Docker Desktop e VS Code com as extensões da seção 2.
2. Crie o repositório no GitHub e adicione o parceiro como colaborador.
3. Crie a estrutura inicial:

```bash
mkdir kanban-gamificado && cd kanban-gamificado
git init
mkdir -p backend/database backend/src/models/mongo frontend docs
```

4. Copie os arquivos entregues: `schema.sql` → `backend/database/`, `mongo-models.js` → `backend/src/models/mongo/index.js`, `diagrama-er.mermaid` → `docs/`.
5. Salve este documento como `PROJETO.md` na raiz e crie o arquivo de instruções da IA com o bloco da seção 0.1.
6. Crie o `.gitignore` (seção 5.4) e faça o primeiro commit.

**Critério de aceite**

- [ ] `node -v` mostra 20.19 ou superior e `docker --version` responde.
- [ ] Os dois integrantes clonaram o repositório.
- [ ] Commit inicial com `PROJETO.md`, `schema.sql`, `mongo-models.js` e `.gitignore`.

---

### Fase 1 — Infraestrutura e bancos de dados ⭐

**Objetivo:** PostgreSQL e MongoDB rodando, com o schema aplicado e testado **direto no banco**.

**Passos**

1. Crie `docker-compose.yml` (seção 5.1) e `backend/database/00-config.sql` (seção 5.2).
2. Suba os bancos e confira:

```bash
docker compose up -d
docker compose ps
docker exec -it kanban-postgres psql -U kanban -d kanban -c "\dt"
docker exec -it kanban-postgres psql -U kanban -d kanban -c "SHOW timezone;"
docker exec -it kanban-mongo mongosh --eval "db.runCommand({ ping: 1 })"
```

3. Teste as regras no `psql` (`docker exec -it kanban-postgres psql -U kanban -d kanban`):

```sql
INSERT INTO usuarios (nome, email, senha_hash) VALUES ('Usuário Teste', 'teste@exemplo.com', 'hash-de-teste');
INSERT INTO tarefas (usuario_id, titulo, prioridade) VALUES (1, 'Tarefa pai', 'alta');
INSERT INTO tarefas (usuario_id, tarefa_pai_id, titulo) VALUES (1, 1, 'Subtarefa A'), (1, 1, 'Subtarefa B');

SELECT * FROM fn_arvore_tarefa(1, 1);              -- árvore com profundidade
SELECT * FROM v_progresso_tarefas;                 -- progresso por tarefa
SELECT * FROM concluir_tarefa(1, 1);               -- deve FALHAR: subtarefas em aberto
SELECT * FROM concluir_tarefa(2, 1);               -- sucesso: +20 XP
UPDATE tarefas SET tarefa_pai_id = 2 WHERE id = 1; -- deve FALHAR: criaria ciclo
```

4. Limpe os dados de teste: `TRUNCATE usuarios RESTART IDENTITY CASCADE;`

**Critério de aceite**

- [ ] Existem as tabelas `usuarios`, `tarefas`, `etiquetas` e `tarefa_etiqueta`.
- [ ] `SHOW timezone;` retorna `America/Recife`.
- [ ] As duas operações marcadas como "deve FALHAR" realmente falham, e `concluir_tarefa(2, 1)` retorna 20 de XP.
- [ ] `mongosh` responde ao ping.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 5 e 6). Crie o docker-compose.yml e o 00-config.sql exatamente como na seção 5.
Explique como o docker-entrypoint-initdb.d aplica o schema.sql e quando ele NÃO roda de novo.
Depois me passe os comandos para validar o banco e explique o que cada teste da Fase 1 prova.
```

---

### Fase 2 — Backend: base da API ⭐

**Objetivo:** servidor Express conectado aos dois bancos, com tratamento de erros padronizado.

**Passos**

1. Inicialize o projeto e instale as dependências:

```bash
cd backend
npm init -y
npm install express@4 pg mongoose bcryptjs jsonwebtoken zod cors helmet express-rate-limit dotenv morgan
npm install -D nodemon
```

2. Adicione os scripts `dev` e `start` (seção 5.5) e crie o `.env` a partir do `.env.example`.
3. Crie os arquivos das seções 10.1 e 10.2: `config/*`, `app.js`, `server.js`, `utils/*`, `middlewares/*`.
4. Crie `routes/index.js` com `GET /api/saude`, que testa `SELECT 1` no PostgreSQL e `mongoose.connection.readyState === 1` no MongoDB.

**Critério de aceite**

- [ ] `npm run dev` mostra "PostgreSQL conectado", "MongoDB conectado" e a URL da API.
- [ ] `GET /api/saude` retorna `{ "postgres": "ok", "mongo": "ok" }`.
- [ ] Uma rota inexistente retorna o JSON de erro padrão com status 404.
- [ ] Na coleção `conquistas` do MongoDB existem as 6 conquistas iniciais.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 3, 5, 8 e 10). Implemente a Fase 2 do backend: config, app, server, utils,
middlewares e a rota GET /api/saude. Use CommonJS e Express 4. Siga os trechos da seção 10 e explique
o papel de cada camada (routes, controllers, services, repositories).
```

---

### Fase 3 — Autenticação ⭐

**Objetivo:** cadastro, login com JWT e rotas protegidas.

**Passos**

1. Crie os esquemas Zod (`schemas/auth.schema.js`): cadastro (`nome` de 2 a 100 caracteres, `email` válido, `senha` com no mínimo 8) e login.
2. Crie `services/auth.service.js` (seção 10.3), `controllers/auth.controller.js` e `routes/auth.routes.js`.
3. Aplique `express-rate-limit` em `POST /api/auth/cadastro` e `POST /api/auth/login` (20 requisições a cada 15 minutos). `GET /api/auth/me` fica fora do limite.
4. Implemente `GET /api/auth/me` com o middleware `autenticar`.
5. Crie o `requests.http` na raiz (seção 13) com os testes de autenticação.

**Critério de aceite**

- [ ] Cadastro retorna 201 com `usuario` e `token`; a senha nunca aparece na resposta.
- [ ] Cadastro com e-mail repetido (inclusive com maiúsculas diferentes) retorna 409.
- [ ] Login com senha errada retorna 401 com mensagem genérica.
- [ ] `GET /api/auth/me` funciona com token e retorna 401 sem token ou com token inválido.
- [ ] A coluna `senha_hash` no banco tem um hash bcrypt (começa com `$2`).

**Prompt sugerido**

```
Leia o PROJETO.md (seções 7.1, 8 e 10.3). Implemente a Fase 3: autenticação completa seguindo os
contratos. Use Zod com .strict(), bcryptjs, JWT com sub = usuarioId e rate limit em /api/auth.
Crie o requests.http com os casos de sucesso e de erro.
```

---

### Fase 4 — Tarefas, subtarefas e etiquetas (CRUD) ⭐

**Objetivo:** gestão completa de tarefas compostas, respeitando as regras RN-01 a RN-05, RN-09 e RN-12.

**Passos**

1. Crie `repositories/tarefas.repository.js` e `services/tarefas.service.js` com: listar, detalhar, criar (seção 10.4), editar e excluir.
2. **Listar** (somente tarefas principais, com etiquetas e progresso). Ponto de partida:

```sql
SELECT t.*, p.total_subtarefas, p.subtarefas_concluidas, p.percentual_concluido,
       COALESCE(json_agg(json_build_object('id', e.id, 'nome', e.nome, 'cor', e.cor))
                FILTER (WHERE e.id IS NOT NULL), '[]') AS etiquetas
FROM tarefas t
JOIN v_progresso_tarefas p ON p.id = t.id
LEFT JOIN tarefa_etiqueta te ON te.tarefa_id = t.id
LEFT JOIN etiquetas e ON e.id = te.etiqueta_id
WHERE t.usuario_id = $1 AND t.tarefa_pai_id IS NULL
GROUP BY t.id, p.total_subtarefas, p.subtarefas_concluidas, p.percentual_concluido
ORDER BY t.posicao, t.id;
```

   Acrescente os filtros `status`, `prioridade`, `etiquetaId` e `busca` de forma dinâmica, **sempre com parâmetros**. Converta `total_subtarefas`, `subtarefas_concluidas` e `percentual_concluido` para o objeto `progresso` do contrato.

3. **Detalhar**: busque a árvore com `SELECT t.*, a.profundidade, a.caminho FROM fn_arvore_tarefa($1, $2) a JOIN tarefas t ON t.id = a.id ORDER BY a.caminho` e monte o aninhamento em JavaScript (guarde um mapa por `id` e insira cada item na lista `subtarefas` do pai).
4. **Editar**: aceite apenas `titulo`, `descricao`, `prioridade`, `prazo` e `etiquetaIds` (substitui o conjunto dentro de uma transação). Tarefa concluída responde 409 (RN-09).
5. **Excluir**: antes de apagar, guarde os ids da árvore (`SELECT id FROM fn_arvore_tarefa($1, $2)`). Apague a tarefa (a cascata remove as subtarefas) e, depois, as anotações do MongoDB desses ids. Registre `excluiu` no histórico.
6. Crie o CRUD de **etiquetas** (seção 7.3). Nome repetido para o mesmo usuário retorna 409.
7. Acrescente os casos ao `requests.http`.

**Critério de aceite**

- [ ] Criar tarefa com prioridade funciona e `xpRecompensa` vem preenchido pelo banco (10, 20, 40 ou 60).
- [ ] Criar subtarefa dentro de subtarefa dentro de subtarefa (4º nível) retorna 422.
- [ ] Criar subtarefa com `tarefaPaiId` de **outro usuário** retorna 404.
- [ ] A listagem traz somente tarefas principais, com `progresso` e `etiquetas`.
- [ ] O detalhe traz a árvore aninhada.
- [ ] Excluir a tarefa principal apaga as subtarefas.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 1.3, 6, 7.2, 7.3 e 10.4). Implemente a Fase 4: CRUD de tarefas e etiquetas.
Regras: listar só tarefas principais usando a view v_progresso_tarefas; detalhe com árvore usando
fn_arvore_tarefa; criar com validação de profundidade e de pai concluído; PATCH não altera status,
posicao nem tarefaPaiId; tarefa concluída é imutável (409). Todo SQL parametrizado e filtrado por usuario_id.
```

---

### Fase 5 — Mover, concluir e gamificação (MongoDB) ⭐

**Objetivo:** o coração do sistema: Kanban funcional, XP, nível, streak e conquistas.

**Passos**

1. Implemente `mover` (seção 10.5) e `PATCH /api/tarefas/:id/mover` (Zod: `status` apenas `a_fazer` ou `em_andamento`, `posicao` inteiro ≥ 0).
2. Implemente `concluir` (seção 10.6) e `POST /api/tarefas/:id/concluir`.
3. Crie `services/gamificacao.service.js` (seção 10.7) e `services/historico.service.js` (seção 10.4).
4. Registre `editou` no histórico ao editar (com os campos alterados em `detalhes`).
5. Confira os documentos no MongoDB:

```bash
docker exec -it kanban-mongo mongosh kanban --eval "db.eventos_gamificacao.find().sort({criadoEm:-1}).limit(5)"
docker exec -it kanban-mongo mongosh kanban --eval "db.perfis_gamificacao.find()"
```

**Critério de aceite**

- [ ] Concluir tarefa com subtarefa aberta retorna 409 e **não** altera XP.
- [ ] Concluir cada subtarefa e depois a tarefa principal soma o XP de todas.
- [ ] Ao cruzar 100 XP, `nivelAtual` passa a 2.
- [ ] Concluir em dias seguidos aumenta o streak (para testar, ajuste `ultimo_dia_ativo` no banco).
- [ ] A primeira conclusão desbloqueia "Primeiro passo" e soma o bônus de 10 XP no PostgreSQL.
- [ ] Concluir a mesma tarefa duas vezes retorna 409 na segunda.
- [ ] `PATCH /mover` com `status: "concluida"` retorna 400. Mover tarefa concluída retorna 409.
- [ ] Existem documentos em `historico_atividades`, `eventos_gamificacao` e `perfis_gamificacao`.
- [ ] Se o MongoDB estiver parado (`docker compose stop mongo`), concluir ainda funciona e a falha só aparece no log.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 1.3, 3, 10.5, 10.6 e 10.7). Implemente a Fase 5: mover, concluir e a
gamificação no MongoDB. A regra de concluir fica na função concluir_tarefa() do PostgreSQL; o service
só traduz erros P0002 -> 404 e P0001 -> 409. A gravação no MongoDB é melhor esforço (try/catch).
Explique por que o bônus de XP das conquistas é gravado no PostgreSQL.
```

---

### Fase 6 — Perfil, histórico, anotações, configurações e relatórios ➕

**Objetivo:** concluir a API e exibir o uso profundo do MongoDB e das consultas de BD2.

**Passos**

1. `GET /api/gamificacao/perfil`: combine os dados do usuário (PostgreSQL, com `streakAtual` efetivo) com o perfil do Mongo e o catálogo `conquistas`, marcando `desbloqueada` e `desbloqueadaEm`. Crie o perfil sob demanda com upsert.
2. `GET /api/gamificacao/eventos` e `GET /api/historico`.
3. Anotações (seção 7.4): confirme no PostgreSQL que a tarefa é do usuário antes de qualquer operação.
4. `GET` e `PUT /api/config/quadro` (upsert; valide `colunas`, `tema` e `ordenacaoPadrao` com Zod).
5. Relatórios com as consultas da seção 12: `resumo` (SQL), `xp-por-dia` e `atividades-por-tipo` (aggregation).
6. Garanta que o filtro do Mongo seja montado com campos conhecidos (seção 8).

**Critério de aceite**

- [ ] O perfil lista as 6 conquistas, com as desbloqueadas marcadas.
- [ ] Anotação em tarefa de outro usuário retorna 404.
- [ ] `xp-por-dia` retorna uma lista `[{ data, xp, tarefas }]` ordenada por data.
- [ ] `resumo` retorna contagens por status e prioridade, atrasadas e concluídas na semana.
- [ ] `PUT /config/quadro` persiste e `GET` devolve o mesmo conteúdo.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 6.2, 7.4, 7.5 e 12). Implemente a Fase 6: perfil de gamificação, eventos,
histórico, anotações, configuração do quadro e relatórios. Use as consultas da seção 12 e explique
cada aggregation pipeline etapa por etapa. Valide o dono da tarefa no PostgreSQL antes de tocar nas anotações.
```

---

### Fase 7 — Frontend: base, autenticação e layout ⭐

**Objetivo:** aplicação React com login funcionando e layout geral.

**Passos**

1. Crie o projeto e instale as dependências:

```bash
cd ..
npm create vite@latest frontend -- --template react
cd frontend
npm install react-router-dom @tanstack/react-query axios @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities recharts react-hot-toast
npm install tailwindcss @tailwindcss/vite
```

2. Configure o Tailwind seguindo a documentação oficial (plugin no `vite.config.js` e `@import "tailwindcss";` no CSS principal). O template atual do Vite pode gerar Vite 8, React 19 e **oxlint**; o script `npm run lint` já usa oxlint no lugar do ESLint, e os demais comandos continuam válidos.
3. Crie `.env` com `VITE_API_URL=http://localhost:3000/api`.
4. Monte `main.jsx` com `QueryClientProvider`, `BrowserRouter` e `Toaster`. Crie `api/cliente.js` (seção 10.8), `AuthContext`, `RotaProtegida`, as páginas `Login` e `Cadastro` e o `Header` com badge de nível, barra de XP e streak (dados de `/auth/me`).
5. Rode o backend e o frontend ao mesmo tempo (dois terminais).

**Critério de aceite**

- [ ] Cadastro e login funcionam pela interface, com mensagens de erro da API visíveis.
- [ ] Recarregar a página mantém a sessão.
- [ ] Acessar `/` sem login redireciona para `/login`.
- [ ] O cabeçalho mostra nível, XP e streak do usuário.
- [ ] Sem erro de CORS no console.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 7.1, 9 e 10.8). Implemente a Fase 7 no frontend (React + Vite, JavaScript):
providers, cliente axios com interceptors, AuthContext, RotaProtegida, páginas de Login e Cadastro e o
Header com nível, barra de XP e streak. Use Tailwind. Todas as telas tratam carregando e erro.
```

---

### Fase 8 — Frontend: quadro Kanban ⭐

**Objetivo:** quadro com colunas, cartões, filtros e arrastar e soltar.

**Passos**

1. Crie os hooks de dados com React Query (`useTarefas(filtros)`, `useCriarTarefa`, `useMoverTarefa`, `useConcluirTarefa`).
2. Crie `Coluna`, `CartaoTarefa`, `BadgePrioridade` e `FiltrosQuadro` (busca, prioridade, etiqueta).
3. Crie o formulário de nova tarefa (título, descrição, prioridade, prazo).
4. Implemente o arrastar e soltar com `@dnd-kit` seguindo a lógica da seção 10.8, com atualização otimista e reversão em caso de erro.
5. Mostre o aviso de limite WIP em "Em andamento" (RN-14). Cartões concluídos não arrastam.

**Critério de aceite**

- [ ] O quadro lista as tarefas principais nas colunas certas, ordenadas por posição.
- [ ] Arrastar dentro da coluna e entre colunas persiste após recarregar a página.
- [ ] Soltar em Concluído chama `/concluir`. Se houver subtarefa aberta, o cartão volta e aparece um toast com a mensagem da API.
- [ ] Filtros e busca funcionam.
- [ ] Prazo vencido aparece em vermelho.
- [ ] Clique simples no cartão não inicia arrasto.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 1.3, 7.2, 9.3 e 10.8). Implemente a Fase 8: quadro Kanban com @dnd-kit.
Soltar em "Concluído" chama POST /concluir (não /mover); fora disso, PATCH /mover com status e posição.
Use atualização otimista com rollback e toast do erro. Cartão mostra prioridade, prazo, etiquetas,
progresso de subtarefas e XP. Sensor com activationConstraint de distância 5.
```

---

### Fase 9 — Frontend: modal da tarefa, subtarefas e etiquetas ⭐ (anotações e histórico ➕)

**Objetivo:** gerenciar tarefas compostas pela interface.

**Passos**

1. Crie `ModalTarefa` com abas **Detalhes** e **Subtarefas** (e, se der tempo, **Anotações** e **Histórico**).
2. `ArvoreSubtarefas`: itens indentados por nível, caixa de seleção que conclui, adicionar subtarefa, excluir. Oculte "adicionar" no 3º nível e em tarefa concluída. Mostre a barra de progresso.
3. Gerenciador de etiquetas: criar etiqueta com cor e selecionar etiquetas na tarefa.
4. Edição somente leitura quando a tarefa estiver concluída.
5. Conclua subtarefas pelo modal reaproveitando `useConcluirTarefa`.

**Critério de aceite**

- [ ] É possível criar uma tarefa com subtarefas de dois níveis e ver o progresso no cartão e no modal.
- [ ] Marcar uma subtarefa como concluída atualiza o progresso e concede XP.
- [ ] O botão de adicionar não aparece no 3º nível.
- [ ] Concluir a tarefa principal com subtarefa aberta mostra a mensagem de erro da API.
- [ ] Etiquetas criadas aparecem nos cartões e funcionam como filtro.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 1.3, 7.2, 7.3 e 9.4). Implemente a Fase 9: ModalTarefa com abas Detalhes e
Subtarefas, ArvoreSubtarefas recursiva (limite de 3 níveis), gerenciador de etiquetas e edição somente
leitura para tarefas concluídas. Use React Query e invalide as chaves corretas após cada mutação.
```

---

### Fase 10 — Frontend: gamificação ⭐

**Objetivo:** tornar o XP, o nível e as conquistas visíveis e recompensadores.

**Passos**

1. Ao concluir uma tarefa, dispare em sequência os toasts de **"+N XP"**, **nível** (modal ou animação quando `nivelAtual > nivelAnterior`) e uma notificação para cada conquista desbloqueada.
2. Crie `BarraXP` e `ToastConquista`.
3. Crie a página **Perfil**: barra de XP, streak e melhor streak, contadores e `GradeConquistas` (bloqueadas em cinza, com a descrição do critério).
4. Invalide `me` e `perfil` após concluir.

**Critério de aceite**

- [ ] A barra do cabeçalho atualiza na hora após concluir.
- [ ] Subir de nível mostra a celebração; desbloquear conquista mostra a notificação com o bônus.
- [ ] A página Perfil lista as 6 conquistas, com as desbloqueadas destacadas e com data.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 7.2, 7.5 e 9.5). Implemente a Fase 10: feedback de gamificação ao concluir
(toast de XP, celebração de nível, notificação de conquistas), BarraXP, ToastConquista e a página Perfil
com a grade de conquistas. Use os campos retornados por POST /concluir e GET /gamificacao/perfil.
```

---

### Fase 11 — Frontend: relatórios e configurações ➕

**Objetivo:** mostrar os dados agregados dos dois bancos.

**Passos**

1. Página **Relatórios** com Recharts: XP por dia, tarefas por status, tarefas por prioridade, lista de atrasadas e concluídas na semana.
2. Modal de **Configurações do quadro** (tema, mostrar concluídas, ordenação e limite WIP) com `PUT /config/quadro`.
3. Aplique a configuração no quadro (tema, filtro de concluídas, limite WIP, ordenação).

**Critério de aceite**

- [ ] Os gráficos refletem os dados reais e mostram estado vazio quando não há dados.
- [ ] Alterar o limite WIP muda o aviso da coluna Em andamento.
- [ ] As preferências persistem entre sessões.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 7.5, 9.6 e 12). Implemente a Fase 11: página de Relatórios com Recharts
(XP por dia, status, prioridade, atrasadas) e o modal de configurações do quadro, aplicando as
preferências na tela do quadro. Trate estados de carregando, vazio e erro.
```

---

### Fase 12 — Polimento, testes e entrega ⭐

**Objetivo:** projeto estável, documentado e pronto para apresentar.

**Passos**

1. Revise todos os estados de carregando, vazio e erro e a responsividade (celular e desktop).
2. Rode ESLint e Prettier no backend e no frontend.
3. Execute a bateria de testes da seção 13 (manual e com `requests.http`). Opcional: testes automatizados com Jest e Supertest para auth e concluir.
4. Escreva o `README.md` (como instalar, rodar com Docker, variáveis de ambiente, usuários e dados de demonstração).
5. Prepare dados de demonstração (usuário, tarefas com subtarefas, algumas já concluídas).
6. Gere o diagrama ER (`diagrama-er.mermaid`) e prints das consultas da seção 12 (inclusive `EXPLAIN ANALYZE`).
7. Ensaie a apresentação (seção 15) e congele novas funcionalidades 2 a 3 dias antes da entrega.

**Critério de aceite**

- [ ] Um colega consegue rodar o projeto do zero só com o README.
- [ ] Todos os itens do checklist da seção 15 estão marcados.

**Prompt sugerido**

```
Leia o PROJETO.md (seções 13, 15 e 16). Revise o projeto inteiro: aponte inconsistências entre o código
e os contratos da seção 7, erros de tratamento (loading/vazio/erro), riscos de segurança da seção 8 e
gere um README.md completo. Não altere regras de negócio sem me perguntar.
```

---

## 12. Consultas para demonstrar Banco de Dados 2

### 12.1 PostgreSQL

**Árvore de subtarefas (CTE recursiva)**

```sql
SELECT t.id, t.titulo, a.profundidade, a.caminho
FROM fn_arvore_tarefa(1, 1) a
JOIN tarefas t ON t.id = a.id
ORDER BY a.caminho;
```

**Resumo por status e prioridade** (`GET /relatorios/resumo`)

```sql
SELECT status, prioridade, COUNT(*) AS total
FROM tarefas
WHERE usuario_id = $1
GROUP BY status, prioridade
ORDER BY status, prioridade;
```

**Tarefas atrasadas**

```sql
SELECT id, titulo, prazo, prioridade
FROM tarefas
WHERE usuario_id = $1 AND status <> 'concluida' AND prazo < now()
ORDER BY prazo;
```

**Concluídas por semana**

```sql
SELECT date_trunc('week', concluida_em) AS semana, COUNT(*) AS concluidas
FROM tarefas
WHERE usuario_id = $1 AND status = 'concluida'
GROUP BY semana
ORDER BY semana;
```

A consulta acima devolve a série completa por semana. O endpoint `GET /relatorios/resumo` usa apenas a semana corrente: `status = 'concluida' AND concluida_em >= date_trunc('week', now())`.

**Tarefas por etiqueta**

```sql
SELECT e.nome, COUNT(te.tarefa_id) AS total
FROM etiquetas e
LEFT JOIN tarefa_etiqueta te ON te.etiqueta_id = e.id
WHERE e.usuario_id = $1
GROUP BY e.id, e.nome
ORDER BY total DESC;
```

**Mostrar o efeito dos índices** (use com bastante dados, ou gere com `generate_series`):

```sql
EXPLAIN ANALYZE
SELECT * FROM tarefas
WHERE usuario_id = 1 AND status = 'a_fazer'
ORDER BY posicao;
```

**Demonstrar o bloqueio de concorrência** em `concluir_tarefa()`: abra dois terminais `psql`. No primeiro, rode `BEGIN; SELECT * FROM concluir_tarefa(5, 1);` sem dar `COMMIT`. No segundo, rode a mesma chamada: ela fica esperando (`FOR UPDATE`). Dê `COMMIT` no primeiro e o segundo recebe o erro "já está concluída". Isso prova que o XP não é concedido duas vezes.

### 12.2 MongoDB (aggregation pipeline)

**XP e tarefas por dia** (`GET /relatorios/xp-por-dia`)

```js
EventoGamificacao.aggregate([
  { $match: { usuarioId, tipo: 'xp_ganho', criadoEm: { $gte: dataInicio } } },
  { $group: {
      _id: { $dateToString: { format: '%Y-%m-%d', date: '$criadoEm', timezone: 'America/Recife' } },
      xp: { $sum: '$xp' },
      tarefas: { $sum: 1 },
  } },
  { $sort: { _id: 1 } },
  { $project: { _id: 0, data: '$_id', xp: 1, tarefas: 1 } },
]);
```

**Atividades por tipo** (`GET /relatorios/atividades-por-tipo`)

```js
AtividadeTarefa.aggregate([
  { $match: { usuarioId, criadoEm: { $gte: dataInicio } } },
  { $group: { _id: '$tipo', total: { $sum: 1 } } },
  { $sort: { total: -1 } },
  { $project: { _id: 0, tipo: '$_id', total: 1 } },
]);
```

**Conquistas do usuário com detalhes (`$lookup`)**

```js
PerfilGamificacao.aggregate([
  { $match: { usuarioId } },
  { $unwind: '$conquistas' },
  { $lookup: { from: 'conquistas', localField: 'conquistas.codigo', foreignField: 'codigo', as: 'detalhe' } },
  { $unwind: '$detalhe' },
  { $project: {
      _id: 0,
      codigo: '$detalhe.codigo',
      nome: '$detalhe.nome',
      icone: '$detalhe.icone',
      desbloqueadaEm: '$conquistas.desbloqueadaEm',
  } },
]);
```

**Concluídas por semana, a partir do histórico**

```js
AtividadeTarefa.aggregate([
  { $match: { usuarioId, tipo: 'concluiu' } },
  { $group: {
      _id: { $dateTrunc: { date: '$criadoEm', unit: 'week', timezone: 'America/Recife' } },
      total: { $sum: 1 },
  } },
  { $sort: { _id: 1 } },
]);
```

`$dateTrunc` exige MongoDB 5.0 ou superior (a imagem `mongo:7` atende). Em `usuarioId` e `dataInicio` use valores já tipados (`Number` e `Date`).

---

## 13. Testes e roteiro de validação

### 13.1 `requests.http` (extensão REST Client do VS Code)

```http
@base = http://localhost:3000/api

### Saúde
GET {{base}}/saude

### Cadastro
POST {{base}}/auth/cadastro
Content-Type: application/json

{ "nome": "Usuário Teste", "email": "teste@exemplo.com", "senha": "Senha@123" }

### Login
# @name login
POST {{base}}/auth/login
Content-Type: application/json

{ "email": "teste@exemplo.com", "senha": "Senha@123" }

###
@token = {{login.response.body.token}}

### Eu
GET {{base}}/auth/me
Authorization: Bearer {{token}}

### Criar tarefa principal
POST {{base}}/tarefas
Authorization: Bearer {{token}}
Content-Type: application/json

{ "titulo": "Entregar trabalho de Web 2 e BD 2", "prioridade": "alta" }

### Criar subtarefa (ajuste o tarefaPaiId)
POST {{base}}/tarefas
Authorization: Bearer {{token}}
Content-Type: application/json

{ "titulo": "Modelar os bancos", "prioridade": "media", "tarefaPaiId": 1 }

### Listar
GET {{base}}/tarefas
Authorization: Bearer {{token}}

### Detalhar
GET {{base}}/tarefas/1
Authorization: Bearer {{token}}

### Mover
PATCH {{base}}/tarefas/1/mover
Authorization: Bearer {{token}}
Content-Type: application/json

{ "status": "em_andamento", "posicao": 0 }

### Concluir subtarefa
POST {{base}}/tarefas/2/concluir
Authorization: Bearer {{token}}

### Concluir tarefa principal
POST {{base}}/tarefas/1/concluir
Authorization: Bearer {{token}}

### Perfil de gamificação
GET {{base}}/gamificacao/perfil
Authorization: Bearer {{token}}
```

### 13.2 Casos de teste manuais

| Caso | Resultado esperado |
|---|---|
| Cadastro com e-mail repetido | 409 |
| Login com senha errada | 401, mensagem genérica |
| Rota protegida sem token ou com token adulterado | 401 |
| Criar tarefa sem título | 400 com `detalhes` indicando o campo |
| Criar tarefa com prioridade inválida | 400 |
| Criar subtarefa no 4º nível | 422 |
| Criar subtarefa em tarefa concluída | 409 |
| Acessar tarefa de outro usuário (use um segundo cadastro) | 404 |
| Editar tarefa concluída | 409 |
| Mover para `concluida` pelo `/mover` | 400 |
| Concluir tarefa com subtarefa aberta | 409 e XP inalterado |
| Concluir duas vezes a mesma tarefa | 409 na segunda |
| Subir de 99 para 100 XP | `nivelAtual` = 2 |
| Streak em dia seguinte | Soma 1 (ajuste `ultimo_dia_ativo` com `UPDATE usuarios SET ultimo_dia_ativo = CURRENT_DATE - 1`) |
| Streak após 2 dias sem concluir | `GET /auth/me` mostra 0 |
| Criar ciclo na hierarquia (via SQL) | Erro `23514` do trigger |
| Excluir tarefa principal | Subtarefas somem; anotações do Mongo também |
| MongoDB parado ao concluir | Operação funciona; falha só no log |
| `busca` com `'; DROP TABLE tarefas;--` | Tratada como texto, sem efeito |

---

## 14. Divisão de trabalho e Git

### 14.1 Sugestão de divisão (Pessoa A e Pessoa B)

| Fase | Pessoa A (back-end e bancos) | Pessoa B (front-end) |
|---|---|---|
| 0 e 1 | Juntos | Juntos |
| 2 a 5 | Implementa a API e os bancos | Estuda os contratos (seção 7), monta a Fase 7 usando dados falsos (mock) |
| 6 | Implementa | Começa a Fase 8 |
| 7 a 11 | Revisa o código do parceiro, ajusta contratos | Implementa o front |
| 12 | Juntos | Juntos |

**Pontos de sincronização:** ao fim da Fase 3 (login pronto, o front passa a usar a API real) e ao fim da Fase 5 (quadro e concluir prontos). Alterou um contrato? Atualize a seção 7 **antes** de mexer no código.

Ao final, **troquem de papel para revisar** o código um do outro: os dois precisam saber explicar o projeto inteiro.

### 14.2 Fluxo Git

- `main` sempre funcionando. Cada fase em uma branch (`feat/fase-4-tarefas`) e Pull Request revisado pelo parceiro.
- Mensagens de commit no padrão `feat:`, `fix:`, `docs:`, `refactor:`.
- Nunca versionar `.env`, `node_modules` nem dados dos bancos.
- Se `schema.sql` mudar, avise o parceiro e recriem o banco (`docker compose down -v && docker compose up -d`).

---

## 15. Checklist de entrega e roteiro de apresentação

### 15.1 Checklist

**Requisitos do enunciado**

- [ ] Login e cadastro de usuários
- [ ] Cadastro de tarefa com prioridade
- [ ] Gestão de tarefas (editar, mover, concluir, excluir)
- [ ] Tarefa composta por outras tarefas
- [ ] Front-end em React
- [ ] MongoDB com uso real
- [ ] Banco relacional com uso real
- [ ] Os dois tipos de banco funcionando juntos

**Banco de Dados 2**

- [ ] Diagrama ER e modelo de documentos do Mongo
- [ ] Chaves, restrições e auto-relacionamento
- [ ] Índices (incluindo o parcial) com `EXPLAIN ANALYZE`
- [ ] CTE recursiva (`fn_arvore_tarefa`)
- [ ] Triggers (XP automático e anti-ciclo)
- [ ] Função transacional com bloqueio (`concluir_tarefa`)
- [ ] View (`v_progresso_tarefas`)
- [ ] Aggregation pipelines (incluindo `$lookup`)
- [ ] Justificativa da divisão entre os dois bancos

**Programação Web 2**

- [ ] Rotas e rotas protegidas
- [ ] Autenticação com JWT
- [ ] Consumo de API com React Query e axios
- [ ] Arrastar e soltar com atualização otimista
- [ ] Validação de formulários e tratamento de erros
- [ ] Interface responsiva

**Qualidade**

- [ ] README que permite rodar do zero
- [ ] `.env` fora do Git e `.env.example` presente
- [ ] Dados de demonstração prontos

### 15.2 Roteiro da apresentação

1. **Problema e requisitos** (1 min).
2. **Demonstração ao vivo** (5 a 6 min): cadastrar, criar tarefa com subtarefas e etiquetas, arrastar entre colunas, tentar concluir a principal com subtarefa aberta (erro), concluir as subtarefas, concluir a principal, mostrar XP, nível, streak e conquista, abrir o Perfil e os Relatórios.
3. **Arquitetura** (2 min): diagrama da seção 3 e a justificativa dos dois bancos.
4. **Banco de Dados 2** (5 min): ER, CTE recursiva, trigger anti-ciclo falhando ao vivo, função transacional e bloqueio com dois terminais, índices com `EXPLAIN ANALYZE`, aggregation do Mongo.
5. **Programação Web 2** (4 min): estrutura de componentes, rotas protegidas, React Query, DnD otimista.
6. **Limitações e melhorias** (1 min).

### 15.3 Perguntas prováveis

| Pergunta | Ideia de resposta |
|---|---|
| Por que dois bancos? | Integridade e regras transacionais ficam no relacional; logs, anotações e configurações flexíveis ficam no Mongo, que lida bem com muitas escritas e estrutura variável. |
| E se o MongoDB cair? | O XP já está no PostgreSQL (fonte da verdade). Só o log fica incompleto. A gravação é "melhor esforço" e falha só no log. |
| Dá para guardar tudo no PostgreSQL com `jsonb`? | Dá, mas o trabalho exige os dois tipos e cada um foi usado onde é mais forte. |
| Como evitam XP duplicado em requisições simultâneas? | `FOR UPDATE` dentro de `concluir_tarefa()` e conclusão imutável (RN-09). |
| Como evitam ciclos na hierarquia? | Trigger com consulta recursiva nos ancestrais. |
| Como previnem SQL injection? | Consultas parametrizadas; no Mongo, filtros montados com campos conhecidos. |
| Como protegem senhas e sessões? | bcrypt (custo 10), JWT com expiração, rate limit no login. O token no `localStorage` é uma escolha simples; cookie `httpOnly` seria mais seguro. |
| Por que tarefa concluída não pode ser reaberta? | Para impedir "farmar" XP. Uma evolução seria uma coluna `xp_concedido` para permitir reabrir sem pontuar de novo. |
| O que acontece com o XP se excluir a tarefa? | O XP é mantido; excluir não desfaz o que já foi conquistado. |
| Arquivar tarefa apaga o XP? | Não. Arquivar só preenche `arquivada_em`; o XP, o histórico e os relatórios continuam. É reversível com `/desarquivar`. |

---

## 16. Problemas comuns e melhorias futuras

### 16.1 Problemas comuns

| Sintoma | Causa provável e solução |
|---|---|
| `ECONNREFUSED` no PostgreSQL ou no Mongo | Containers parados: `docker compose up -d` e `docker compose ps`. |
| Porta 5432 em uso | Há um PostgreSQL local. Troque a porta no compose (`5433:5432`) e no `DATABASE_URL`. |
| Alterei o `schema.sql` e nada mudou | Os scripts só rodam com volume vazio: `docker compose down -v && docker compose up -d` (apaga dados). |
| Erro de CORS no navegador | `CORS_ORIGIN` diferente da URL do front (porta do Vite). |
| `COUNT` ou percentual aparecem como texto (`"3"`, `"33.3"`) | Faltam os parsers de tipo `BIGINT` e `NUMERIC` em `postgres.js` (seção 10.1). |
| Campo `undefined` no front | Esqueceu de converter `snake_case` para `camelCase` (`mapear`) ou o JSON aninhado veio em snake_case. |
| Streak "vira" às 21h | O banco está em UTC: aplique o `00-config.sql` (seção 5.2). |
| `Cannot set property query of #<IncomingMessage>` | Uso de Express 5 reatribuindo `req.query`. Use `req.dados` (seção 10.2). |
| Erro de rotas assíncronas sem tratamento no Express 4 | Falta o `asyncHandler` nas rotas. |
| Arrastar abre o modal ou o clique inicia o arrasto | Ajuste o sensor do dnd-kit (`distance: 5`). |
| Token expirado causa tela quebrada | O interceptor deve limpar o token e redirecionar para `/login`. |

### 16.2 Melhorias futuras (citar na apresentação como trabalhos futuros)

- Reabrir tarefa com a coluna `xp_concedido` (sem pontuar de novo).
- Mover subtarefas para outro pai (reparentar com validação de altura da subárvore).
- Notificações de prazo e e-mail de lembrete.
- Quadros compartilhados entre usuários e ranking entre amigos.
- PWA e modo offline.
- Testes automatizados (Jest, Supertest, Playwright).
- Deploy: API no Render ou Railway, MongoDB Atlas, PostgreSQL no Neon, front na Vercel.
- Padrão Outbox para sincronizar PostgreSQL e MongoDB sem perder eventos.
