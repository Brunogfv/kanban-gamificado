# Instruções permanentes do projeto

Projeto: **Kanban Gamificado** (Programação Web 2 + Banco de Dados 2).
Leia `PROJETO.md` antes de qualquer tarefa. Ele é a fonte da verdade: se algo mudar (endpoint, regra, tabela), atualize o `PROJETO.md` primeiro.

## Stack

- Monorepo: `backend/` (Node 20+ com Express 4, CommonJS) e `frontend/` (React 18/19 + Vite, ESM).
- Bancos: PostgreSQL (`usuarios`, `tarefas`, `etiquetas`, `tarefa_etiqueta`) + MongoDB via Mongoose
  (`historico_atividades`, `eventos_gamificacao`, `conquistas`, `perfis_gamificacao`, `anotacoes`, `config_quadros`).
- Infra local: Docker Compose (`postgres:16` na porta **5433** do host, `mongo:7` na 27017).
  A porta 5432 desta máquina já está ocupada por um PostgreSQL local, por isso o compose expõe 5433.
  Use `DATABASE_URL=postgres://kanban:kanban123@localhost:5433/kanban`.

## Convenções

- Nomes de domínio em português (`tarefa`, `usuario`, `prioridade`). Termos técnicos consagrados em inglês
  (`controller`, `service`, `repository`, `middleware`).
- Banco em `snake_case`; API e JavaScript em `camelCase` (converter na camada de repositório).
- Valores fixos:
  - `prioridade` = `baixa` | `media` | `alta` | `urgente`
  - `status` = `a_fazer` | `em_andamento` | `concluida`
- Concluir tarefa **somente** via `POST /api/tarefas/:id/concluir`, que chama a função
  `concluir_tarefa()` do PostgreSQL. Nunca por `PATCH`.
- SQL sempre parametrizado (`$1`, `$2`...). Toda consulta filtra pelo `usuario_id` do token.
- Falhas no MongoDB nunca desfazem uma operação já confirmada no PostgreSQL (histórico e eventos são
  "melhor esforço", com `try/catch` e log).
- Erros da API no formato `{ "erro": { "codigo", "mensagem", "detalhes" } }`.
- **Não altere `schema.sql`, os contratos da API nem as regras de negócio sem pedir confirmação.**
- Entregue código completo e funcional, sem `...` nem `TODO`.
- Não adicione comentários no código, a menos que seja pedido.
- Não faça commit sem que seja pedido explicitamente.

## Comandos

```powershell
# Bancos
docker compose up -d
docker compose ps
docker compose down          # mantém os dados
docker compose down -v       # apaga os volumes (re-aplica o schema)

# PostgreSQL
docker exec -it kanban-postgres psql -U kanban -d kanban

# MongoDB
docker exec -it kanban-mongo mongosh kanban

# Backend (depois da Fase 2)
cd backend; npm run dev

# Frontend (depois da Fase 7)
cd frontend; npm run dev
```

## Ambiente desta máquina

Node.js 24, npm 11, Docker 29 + Compose v5, Git 2.51 (Windows/PowerShell 5.1).
Em PowerShell não use `&&`; prefira `cmd1; if ($?) { cmd2 }`.
