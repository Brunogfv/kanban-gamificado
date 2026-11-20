# Testes E2E

Suíte opcional de testes ponta a ponta com navegador real (Microsoft Edge headless via
Chrome DevTools Protocol) cobrindo autenticação, quadro com arrastar e soltar, modal de
tarefa, gamificação, relatórios/configurações e a demonstração final.

## Requisitos

- Windows com PowerShell 5.1 ou superior
- Microsoft Edge instalado
- Docker com os containers do projeto
- Node.js 20.19+ e dependências instaladas em `backend/` e `frontend/`

Os testes não usam nenhuma biblioteca extra: usam `fetch`, `WebSocket` e o protocolo CDP do
próprio Node 20+.

## Como rodar

Na raiz do projeto:

```powershell
powershell -ExecutionPolicy Bypass -File tests/e2e/run.ps1
```

O runner:

1. Sobe os bancos com `docker compose up -d`
2. Roda `npm run seed` no backend (recria a demo; use `-SkipSeed` para pular)
3. Sobe a API (`node src/server.js`) e o Vite
4. Abre o Edge headless na porta de depuração 9223
5. Executa os cenários
6. Remove os usuários de teste e seus documentos Mongo
7. Para os processos

### Cenários individuais

```powershell
powershell -File tests/e2e/run.ps1 -Scenario demo
powershell -File tests/e2e/run.ps1 -Scenario auth
powershell -File tests/e2e/run.ps1 -Scenario quadro
powershell -File tests/e2e/run.ps1 -Scenario modal
powershell -File tests/e2e/run.ps1 -Scenario gamificacao
powershell -File tests/e2e/run.ps1 -Scenario relatorios-config
```

`-SkipSeed` mantém a demo atual em vez de recriá-la. Use quando já tiver rodado o seed ou
quando quiser preservar o estado.

Se o Edge estiver em outro caminho:

```powershell
powershell -File tests/e2e/run.ps1 -EdgePath "C:\Caminho\msedge.exe"
```

## O que cada cenário cobre

| Arquivo | Cobertura |
|---|---|
| `auth.mjs` | Login inválido, login demo, sessão após reload, logout, rota protegida, cadastro pela UI |
| `quadro.mjs` | Criação de tarefas por API, arrastar entre colunas, persistência após reload, arrastar de volta |
| `modal.mjs` | Edição da tarefa, etiquetas, subtarefas de 3 níveis, bloqueio no 4º nível, XP, anotações, histórico, concluir com subtarefa aberta |
| `gamificacao.mjs` | Toasts de XP, nível e conquistas, header atualizado, perfil com conquistas e datas |
| `relatorios-config.mjs` | Relatórios com dados e estados vazios, tema, WIP, ordenação, coluna Concluído oculta, persistência |
| `demo.mjs` | Demo final read-only: login, quadro, modal, perfil, relatórios e configurações padrão |

## Usuários de teste

Os cenários isolados criam usuários temporários (`e2e-teste`, `e2e-drag`, `e2e-fase9`,
`e2e-fase10`, `e2e-fase11` e `e2e-fase11-vazio`). O runner apaga esses usuários, suas
tarefas e seus documentos Mongo no início e no fim. A conta demo (`teste@exemplo.com`) e
outros usuários reais não são removidos.

O cenário `auth` usa a conta demo para login/sessão/logout e cria `e2e-teste` pelo cadastro.
O cenário `demo` apenas lê os dados da conta demo.

## Saída

Cada cenário imprime `OK`/`FALHOU` por verificação e um `RESULTADO` final. O runner mostra
uma tabela com o código de saída de cada cenário e imprime os logs da API/Vite se algo
falhar. Os logs ficam em `%TEMP%\kanban-e2e\`.

## Limitações

- Os scripts usam seletores de DOM e o Edge headless; mudanças grandes de layout podem
  exigir ajuste nos seletores.
- Os testes dependem de Docker, dos bancos e do Edge local; não são executados no build.
- O seed reseta a conta demo. Se estiver preparando a apresentação, rode o seed novamente
  depois ou use `-SkipSeed` com uma demo já pronta.
