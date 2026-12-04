ALTER TABLE tarefas ADD COLUMN IF NOT EXISTS arquivada_em TIMESTAMPTZ;

ALTER TABLE tarefas DROP CONSTRAINT IF EXISTS ck_tarefa_arquivamento;
ALTER TABLE tarefas ADD CONSTRAINT ck_tarefa_arquivamento
  CHECK (arquivada_em IS NULL OR status = 'concluida');

CREATE INDEX IF NOT EXISTS ix_tarefas_ativas ON tarefas (usuario_id, status, posicao)
  WHERE arquivada_em IS NULL;

CREATE INDEX IF NOT EXISTS ix_tarefas_arquivadas ON tarefas (usuario_id, arquivada_em)
  WHERE arquivada_em IS NOT NULL;
