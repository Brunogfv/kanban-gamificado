# Kanban Gamificado

Trabalho final de **Programação Web 2** + **Banco de Dados 2**: um Kanban pessoal com XP, níveis, sequência (streak), conquistas, subtarefas, etiquetas, anotações, histórico e relatórios.

## Funcionalidades

- Cadastro, login com JWT e rotas protegidas
- Quadro Kanban com arrastar e soltar, filtros, busca e atualização otimista
- Tarefas compostas por subtarefas (até 3 níveis), com progresso
- Prioridades, prazos, etiquetas e anotações com checklist
- Conclusão via função transacional do PostgreSQL, com XP, nível, streak e conquistas
- Perfil de gamificação e relatórios (XP por dia, status, prioridade, atividades e atrasadas)
- Configurações do quadro: tema claro/escuro, mostrar concluídas, ordenação e limite WIP

## Stack

- **Backend:** Node.js 20.19+ (testado com Node 24), Express 4, pg, Mongoose, JWT, bcryptjs, Zod
- **Frontend:** React 19, Vite 8, React Router 7, React Query 5, Tailwind CSS 4, dnd-kit, Recharts, react-hot-toast
- **Bancos:** PostgreSQL 16 (`usuarios`, `tarefas`, `etiquetas`, `tarefa_etiqueta`) e MongoDB 7 (`historico_atividades`, `eventos_gamificacao`, `conquistas`, `perfis_gamificacao`, `anotacoes`, `config_quadros`)
- **Infra local:** Docker Compose

## Arquitetura

```
React (Vite :5173) ── HTTP/JSON + JWT ──> API Express (:3000)
                                           routes → controllers → services → repositories
                                                │                    │
                                          PostgreSQL           MongoDB
                                     dados transacionais    logs e documentos flexíveis
```

O PostgreSQL é a fonte da verdade de XP, nível e streak. O MongoDB guarda histórico, eventos, conquistas desbloqueadas, anotações e configurações. A gravação no MongoDB é "melhor esforço": uma falha nela não desfaz uma conclusão já confirmada no PostgreSQL.

## Requisitos

- Node.js 20.19 ou superior
- npm
- Docker Desktop com Docker Compose

## Como rodar

### 1. Bancos de dados

```bash
docker compose up -d
docker compose ps
```

> O PostgreSQL do compose fica na porta **5433** do host, porque a porta 5432 desta máquina já está ocupada por um PostgreSQL local. Os arquivos `.env` já apontam para 5433. Se a 5433 também estiver ocupada, ajuste `docker-compose.yml`, `backend/.env` e `PROJETO.md`.

O schema é aplicado automaticamente na primeira inicialização do volume. Se precisar recriar tudo do zero (apaga os dados):

```bash
docker compose down -v
docker compose up -d
```

### 2. Backend

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run seed
npm run dev
```

Em Linux/macOS, use `cp .env.example .env`.

- API: `http://localhost:3000`
- Saúde: `http://localhost:3000/api/saude`

### 3. Frontend

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Em Linux/macOS, use `cp .env.example .env`.

Abra `http://localhost:5173`.

## Credenciais e dados de demonstração

O seed cria/reseta **somente** o usuário de demonstração:

- **E-mail:** `teste@exemplo.com`
- **Senha:** `Senha@123`

Estado criado pelo seed:

- **Usuário Demo**, nível **3**, **530 XP**, sequência atual **4** e melhor sequência **4**
- **5 de 6 conquistas** desbloqueadas: Primeiro passo, Bombeiro, Em chamas, Máquina de produtividade e Veterano
- **18 tarefas** (10 concluídas, 2 em andamento e 6 a fazer, incluindo subtarefas)
- Etiquetas **Faculdade**, **Trabalho** e **Pessoal**
- Anotações com checklist, histórico de atividades e XP distribuído pelos últimos dias (bom para os gráficos)
- Tarefa atrasada para demonstrar o destaque em vermelho

Para restaurar o estado de demonstração a qualquer momento (com os containers rodando):

```powershell
cd backend
npm run seed
```

> O seed apaga apenas as tarefas, etiquetas e documentos Mongo do usuário `teste@exemplo.com`. Outros usuários não são afetados.

## Scripts

### Backend

| Comando | Descrição |
|---|---|
| `npm run dev` | Sobe a API com nodemon |
| `npm start` | Sobe a API sem nodemon |
| `npm run seed` | Recria os dados de demonstração do usuário de teste |

### Frontend

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (porta 5173) |
| `npm run build` | Build de produção em `dist/` |
| `npm run lint` | Lint com oxlint |
| `npm run preview` | Pré-visualiza o build |

## Estrutura de pastas

```
.
├─ backend/
│  ├─ database/          schema.sql, 00-config.sql
│  ├─ scripts/           seed.js
│  └─ src/               config, middlewares, models, repositories, services, controllers, routes
├─ frontend/
│  └─ src/               api, components, contexts, hooks, pages, utils
├─ docs/                 diagrama-er.mermaid, consultas-bd2.md
├─ docker-compose.yml
├─ PROJETO.md            documento de referência completo
└─ requests.http         testes manuais com a extensão REST Client
```

## API REST (resumo)

Prefixo `/api`. Todas as rotas exigem `Authorization: Bearer <token>`, exceto cadastro, login e saúde.

| Recurso | Rotas principais |
|---|---|
| Autenticação | `POST /auth/cadastro`, `POST /auth/login`, `GET /auth/me` |
| Tarefas | `GET/POST /tarefas`, `GET/PATCH/DELETE /tarefas/:id`, `PATCH /tarefas/:id/mover`, `POST /tarefas/:id/concluir` |
| Etiquetas | `GET/POST /etiquetas`, `PATCH/DELETE /etiquetas/:id` |
| Anotações | `GET/POST /tarefas/:id/anotacoes`, `PATCH/DELETE /anotacoes/:id` |
| Gamificação | `GET /gamificacao/perfil`, `GET /gamificacao/eventos` |
| Histórico | `GET /historico?tarefaId=&limite=` |
| Configuração | `GET/PUT /config/quadro` |
| Relatórios | `GET /relatorios/resumo`, `GET /relatorios/xp-por-dia?dias=30`, `GET /relatorios/atividades-por-tipo?dias=30` |
| Saúde | `GET /saude` |

Contratos completos, regras de negócio e formato dos erros estão em `PROJETO.md`.

## Banco de Dados 2

Pontos para demonstrar na apresentação:

- Modelo relacional com chaves, `CHECK`, `UNIQUE` (inclusive com `lower()`), `ON DELETE CASCADE` e auto-relacionamento em `tarefas`
- **CTE recursiva** em `fn_arvore_tarefa()`
- **Trigger** de XP automático e **trigger anti-ciclo** na hierarquia
- **Função transacional** `concluir_tarefa()` com `FOR UPDATE`, validação de subtarefas, XP, nível e streak
- **View** `v_progresso_tarefas`
- Índices, incluindo os parciais de tarefas concluídas e prazos pendentes
- **Aggregation pipelines** no MongoDB, incluindo `$lookup` no perfil de conquistas

As consultas e os planos de execução estão em [`docs/consultas-bd2.md`](docs/consultas-bd2.md). O diagrama ER está em [`docs/diagrama-er.mermaid`](docs/diagrama-er.mermaid).

## Testes e validação

- `requests.http` (extensão REST Client do VS Code) cobre autenticação, tarefas, subtarefas, etiquetas, mover, concluir, gamificação, anotações, configuração e relatórios
- A seção 13 do `PROJETO.md` tem a bateria manual completa, incluindo casos de 400, 401, 404, 409 e 422
- Frontend: `npm run lint` e `npm run build`
- API: `GET /api/saude` retorna `{ "postgres": "ok", "mongo": "ok" }`

### Backend (Jest + Supertest)

Com os containers rodando:

```powershell
cd backend
npm run lint
npm run format:check
npm test
```

- `npm run format` aplica o Prettier
- `npm test` roda auth e conclusão; os testes criam usuários aleatórios e removem tudo ao final, sem tocar na conta demo
- Os testes de conclusão precisam do MongoDB, pois exercitam XP, nível, streak e conquistas

### E2E com navegador

A suíte fica em [`tests/e2e/`](tests/e2e/) e usa Edge headless via CDP:

```powershell
powershell -ExecutionPolicy Bypass -File tests/e2e/run.ps1
```

O runner sobe os bancos, roda o seed, sobe API e front, executa os cenários, limpa os usuários de teste e para os processos. Veja [`tests/e2e/README.md`](tests/e2e/README.md) para cenários individuais e opções.

## Portas

| Serviço | Porta no host |
|---|---|
| Frontend (Vite) | 5173 |
| API Express | 3000 |
| PostgreSQL | 5433 |
| MongoDB | 27017 |

## Limitações conhecidas

- Não há FK entre PostgreSQL e MongoDB; a consistência é garantida pelo PostgreSQL como fonte da verdade e pelo padrão "melhor esforço" no Mongo
- Tarefa concluída é imutável (evita acumular XP); uma evolução seria permitir reabrir com uma coluna `xp_concedido`
- O token fica no `localStorage` (simplicidade didática); cookie `httpOnly` seria mais seguro
- Tema e configurações são por usuário; as páginas de login/cadastro permanecem no tema claro
- Não há deploy configurado; o foco é execução local com Docker

## Documentação principal

O arquivo [`PROJETO.md`](PROJETO.md) é a fonte da verdade do projeto: requisitos, regras de negócio, contratos da API, fases, checklist de entrega, roteiro de apresentação e consultas para a banca.

As consultas e as evidências de banco estão em [`docs/consultas-bd2.md`](docs/consultas-bd2.md). O guia interno de apresentação da dupla não é versionado.
