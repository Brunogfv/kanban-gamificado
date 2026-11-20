# Consultas para a apresentação de Banco de Dados 2

Consultas executadas sobre os dados de demonstração criados por `backend/scripts/seed.js`
(usuário `teste@exemplo.com`, id **3**, com 18 tarefas e 10 concluídas).

> Os exemplos usam o id **3** do usuário demo desta base. Em uma base criada do zero, descubra o id com:
> `SELECT id FROM usuarios WHERE lower(email) = 'teste@exemplo.com';`
> Os ids de tarefas mudam se o seed for executado novamente. Nas consultas de demonstração, prefira buscar o id pelo título, como no exemplo da árvore.

Para repetir os testes no `psql`:

```powershell
docker exec -it kanban-postgres psql -U kanban -d kanban
```

## 1. PostgreSQL

### 1.1 Árvore de subtarefas (CTE recursiva)

```sql
SELECT t.id, t.titulo, a.profundidade, a.caminho
FROM fn_arvore_tarefa(
  (SELECT id FROM tarefas WHERE usuario_id = 3 AND titulo = 'Entregar projeto de Web 2'),
  3
) a
JOIN tarefas t ON t.id = a.id
ORDER BY a.caminho;
```

```text
 id |          titulo           | profundidade | caminho
----+---------------------------+--------------+---------
 57 | Entregar projeto de Web 2 |            1 | {57}
 58 | Modelar o banco           |            2 | {57,58}
 59 | Criar a API               |            2 | {57,59}
 60 | Montar o front-end        |            2 | {57,60}
 61 | Preparar a apresentação   |            2 | {57,61}
```

### 1.2 Progresso das tarefas compostas (view)

```sql
SELECT t.id, t.titulo, p.total_subtarefas, p.subtarefas_concluidas, p.percentual_concluido
FROM tarefas t
JOIN v_progresso_tarefas p ON p.id = t.id
WHERE t.usuario_id = 3 AND p.total_subtarefas > 0
ORDER BY t.id;
```

```text
 id |            titulo            | total_subtarefas | subtarefas_concluidas | percentual_concluido
----+------------------------------+------------------+-----------------------+----------------------
 57 | Entregar projeto de Web 2    |                4 |                     2 |                 50.0
 62 | Estudar para a prova de BD 2 |                2 |                     0 |                  0.0
```

### 1.3 Resumo por status e prioridade

```sql
SELECT status, count(*)::int AS total
FROM tarefas WHERE usuario_id = 3
GROUP BY status ORDER BY status;

SELECT prioridade, count(*)::int AS total
FROM tarefas WHERE usuario_id = 3
GROUP BY prioridade ORDER BY prioridade;
```

```text
    status    | total        prioridade | total
--------------+-------       ------------+-------
 a_fazer      |     6        baixa      |     2
 em_andamento |     2        media      |     8
 concluida    |    10        alta       |     6
                             urgente    |     2
```

### 1.4 Tarefas atrasadas

```sql
SELECT id, titulo, prazo::date, prioridade
FROM tarefas
WHERE usuario_id = 3 AND status <> 'concluida' AND prazo < now()
ORDER BY prazo;
```

```text
 id |               titulo               |   prazo    | prioridade
----+------------------------------------+------------+------------
 66 | Revisar o pull request do parceiro | 2026-11-19 | baixa
```

### 1.5 Concluídas por semana

```sql
SELECT date_trunc('week', concluida_em)::date AS semana, count(*)::int AS concluidas
FROM tarefas
WHERE usuario_id = 3 AND status = 'concluida'
GROUP BY semana ORDER BY semana;
```

```text
   semana   | concluidas
------------+------------
 2026-11-16 |         10
```

### 1.6 Tarefas por etiqueta

```sql
SELECT e.nome, count(te.tarefa_id)::int AS total
FROM etiquetas e
LEFT JOIN tarefa_etiqueta te ON te.etiqueta_id = e.id
WHERE e.usuario_id = 3
GROUP BY e.id, e.nome
ORDER BY total DESC;
```

```text
   nome    | total
-----------+-------
 Trabalho  |    12
 Faculdade |     7
 Pessoal   |     1
```

### 1.7 Índices criados

```sql
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE tablename IN ('tarefas', 'etiquetas', 'tarefa_etiqueta', 'usuarios')
ORDER BY tablename, indexname;
```

```text
    tablename    |             indexname             |                                      indexdef
-----------------+-----------------------------------+--------------------------------------------------------------------------------------
 etiquetas       | ux_etiquetas_usuario_nome         | CREATE UNIQUE INDEX ... (usuario_id, lower(nome))
 tarefas         | ix_tarefas_concluidas             | CREATE INDEX ... (usuario_id, concluida_em) WHERE status = 'concluida'
 tarefas         | ix_tarefas_pai                    | CREATE INDEX ... (tarefa_pai_id)
 tarefas         | ix_tarefas_prazo_pendente         | CREATE INDEX ... (usuario_id, prazo) WHERE status <> 'concluida' AND prazo IS NOT NULL
 tarefas         | ix_tarefas_usuario_status_posicao | CREATE INDEX ... (usuario_id, status, posicao)
 usuarios        | ux_usuarios_email                 | CREATE UNIQUE INDEX ... (lower(email))
```

### 1.8 Plano com poucos dados

Com 18 tarefas, o planejador prefere `Seq Scan`:

```sql
EXPLAIN ANALYZE
SELECT id, titulo, posicao FROM tarefas
WHERE usuario_id = 3 AND status = 'a_fazer'
ORDER BY posicao, id LIMIT 20;
```

```text
 Limit  (cost=1.36..1.38 rows=6 width=30) (actual time=0.009..0.010 rows=6 loops=1)
   ->  Sort  (cost=1.36..1.38 rows=6 width=30) ...
         Sort Key: posicao, id
         ->  Seq Scan on tarefas  (cost=0.00..1.28 rows=6 width=30) ...
               Filter: ((usuario_id = 3) AND (status = 'a_fazer'::status_tarefa))
               Rows Removed by Filter: 13
```

### 1.9 Índices em ação (5000 tarefas em transação)

Para demonstrar os índices sem alterar os dados de demonstração:

```sql
BEGIN;

INSERT INTO tarefas (usuario_id, titulo, prioridade, status, posicao, prazo)
SELECT 3, 'Carga ' || g, 'media', 'a_fazer', g,
       now() + ((g % 40) - 20) * interval '1 day'
FROM generate_series(1, 5000) g;

ANALYZE tarefas;

EXPLAIN (ANALYZE, BUFFERS)
SELECT id, titulo, posicao FROM tarefas
WHERE usuario_id = 3 AND status = 'a_fazer'
ORDER BY posicao, id LIMIT 20;

EXPLAIN (ANALYZE, BUFFERS)
SELECT id, titulo, prazo FROM tarefas
WHERE usuario_id = 3 AND status <> 'concluida' AND prazo < now()
ORDER BY prazo LIMIT 20;

ROLLBACK;
ANALYZE tarefas;
```

Plano da lista por status (índice composto):

```text
 Limit  (cost=0.36..2.62 rows=20 width=18) (actual time=0.034..0.036 rows=20 loops=1)
   Buffers: shared hit=4
   ->  Incremental Sort  ...
         Sort Key: posicao, id
         Presorted Key: posicao
         ->  Index Scan using ix_tarefas_usuario_status_posicao on tarefas
               Index Cond: ((usuario_id = 3) AND (status = 'a_fazer'::status_tarefa))
               Buffers: shared hit=4
 Execution Time: 0.054 ms
```

Plano das atrasadas (índice parcial):

```text
 Limit  (cost=0.29..1.86 rows=20 width=22) (actual time=0.012..0.026 rows=20 loops=1)
   Buffers: shared hit=12
   ->  Index Scan using ix_tarefas_prazo_pendente on tarefas
         Index Cond: ((usuario_id = 3) AND (prazo < now()))
         Buffers: shared hit=12
 Execution Time: 0.033 ms
```

Após o `ROLLBACK`, as 18 tarefas originais permanecem.

### 1.10 Bloqueio e concorrência em `concluir_tarefa()`

Abra dois terminais `psql` e execute:

```sql
-- terminal 1
BEGIN;
SELECT * FROM concluir_tarefa(
  (SELECT id FROM tarefas WHERE usuario_id = 3 AND titulo = 'Revisar o pull request do parceiro'),
  3
); -- não dê COMMIT

-- terminal 2
SELECT * FROM concluir_tarefa(
  (SELECT id FROM tarefas WHERE usuario_id = 3 AND titulo = 'Revisar o pull request do parceiro'),
  3
); -- fica esperando o FOR UPDATE

-- terminal 1
COMMIT;
```

O segundo terminal recebe o erro de tarefa já concluída, provando que o XP não é concedido duas vezes.
A tarefa usada neste exemplo é concluída ao final; rode `npm run seed` (no backend) para restaurar os dados de demonstração.

## 2. MongoDB

### 2.1 XP e tarefas por dia (aggregation)

```js
EventoGamificacao.aggregate([
  { $match: { usuarioId: 3, tipo: 'xp_ganho' } },
  {
    $group: {
      _id: {
        $dateToString: {
          format: '%Y-%m-%d',
          date: '$criadoEm',
          timezone: 'America/Recife',
        },
      },
      xp: { $sum: '$xp' },
      tarefas: { $sum: 1 },
    },
  },
  { $sort: { _id: 1 } },
  { $project: { _id: 0, data: '$_id', xp: 1, tarefas: 1 } },
]);
```

```json
[
  { "xp": 60, "tarefas": 2, "data": "2026-11-17" },
  { "xp": 90, "tarefas": 3, "data": "2026-11-18" },
  { "xp": 80, "tarefas": 3, "data": "2026-11-19" },
  { "xp": 80, "tarefas": 2, "data": "2026-11-20" }
]
```

### 2.2 Atividades por tipo (aggregation)

```js
AtividadeTarefa.aggregate([
  { $match: { usuarioId: 3 } },
  { $group: { _id: '$tipo', total: { $sum: 1 } } },
  { $sort: { total: -1 } },
  { $project: { _id: 0, tipo: '$_id', total: 1 } },
]);
```

```json
[
  { "total": 18, "tipo": "criou" },
  { "total": 10, "tipo": "concluiu" },
  { "total": 8, "tipo": "editou" },
  { "total": 1, "tipo": "moveu" }
]
```

### 2.3 Conquistas do usuário com `$lookup`

```js
PerfilGamificacao.aggregate([
  { $match: { usuarioId: 3 } },
  { $unwind: '$conquistas' },
  {
    $lookup: {
      from: 'conquistas',
      localField: 'conquistas.codigo',
      foreignField: 'codigo',
      as: 'detalhe',
    },
  },
  { $unwind: '$detalhe' },
  {
    $project: {
      _id: 0,
      codigo: '$detalhe.codigo',
      nome: '$detalhe.nome',
      icone: '$detalhe.icone',
      xpBonus: '$detalhe.xpBonus',
      desbloqueadaEm: '$conquistas.desbloqueadaEm',
    },
  },
  { $sort: { desbloqueadaEm: 1 } },
]);
```

```json
[
  { "codigo": "primeira_tarefa", "nome": "Primeiro passo", "icone": "🌱", "xpBonus": 10 },
  { "codigo": "bombeiro", "nome": "Bombeiro", "icone": "⚡", "xpBonus": 30 },
  { "codigo": "em_chamas", "nome": "Em chamas", "icone": "🔥", "xpBonus": 30 },
  { "codigo": "produtivo_10", "nome": "Máquina de produtividade", "icone": "✅", "xpBonus": 50 },
  { "codigo": "veterano", "nome": "Veterano", "icone": "⭐", "xpBonus": 100 }
]
```

As datas de desbloqueio foram distribuídas de 2026-11-17 a 2026-11-20 pelo seed.

## 3. Fórmulas de XP e nível

```sql
SELECT fn_xp_por_prioridade('baixa') AS baixa,
       fn_xp_por_prioridade('media') AS media,
       fn_xp_por_prioridade('alta') AS alta,
       fn_xp_por_prioridade('urgente') AS urgente;

SELECT fn_nivel_por_xp(0) AS n0,
       fn_nivel_por_xp(99) AS n99,
       fn_nivel_por_xp(100) AS n100,
       fn_nivel_por_xp(400) AS n400,
       fn_nivel_por_xp(900) AS n900;
```

```text
 baixa | media | alta | urgente
-------+-------+------+---------
    10 |    20 |   40 |      60

 n0 | n99 | n100 | n400 | n900
----+-----+------+------+------
  1 |   1 |    2 |    3 |    4
```

## 4. Diagrama

O diagrama ER e o modelo de documentos estão em [`diagrama-er.mermaid`](diagrama-er.mermaid).
