BEGIN;

CREATE TYPE prioridade_tarefa AS ENUM ('baixa', 'media', 'alta', 'urgente');
CREATE TYPE status_tarefa AS ENUM ('a_fazer', 'em_andamento', 'concluida');

CREATE TABLE usuarios (
  id               SERIAL PRIMARY KEY,
  nome             VARCHAR(100) NOT NULL CHECK (length(btrim(nome)) BETWEEN 2 AND 100),
  email            VARCHAR(255) NOT NULL,
  senha_hash       VARCHAR(255) NOT NULL,
  xp_total         INTEGER NOT NULL DEFAULT 0 CHECK (xp_total >= 0),
  nivel            INTEGER NOT NULL DEFAULT 1 CHECK (nivel >= 1),
  streak_atual     INTEGER NOT NULL DEFAULT 0 CHECK (streak_atual >= 0),
  melhor_streak    INTEGER NOT NULL DEFAULT 0 CHECK (melhor_streak >= 0),
  ultimo_dia_ativo DATE,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX ux_usuarios_email ON usuarios (lower(email));

CREATE TABLE tarefas (
  id             SERIAL PRIMARY KEY,
  usuario_id     INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tarefa_pai_id  INTEGER REFERENCES tarefas(id) ON DELETE CASCADE,
  titulo         VARCHAR(150) NOT NULL CHECK (length(btrim(titulo)) BETWEEN 1 AND 150),
  descricao      TEXT,
  prioridade     prioridade_tarefa NOT NULL DEFAULT 'media',
  status         status_tarefa NOT NULL DEFAULT 'a_fazer',
  posicao        INTEGER NOT NULL DEFAULT 0 CHECK (posicao >= 0),
  prazo          TIMESTAMPTZ,
  xp_recompensa  INTEGER NOT NULL DEFAULT 0 CHECK (xp_recompensa >= 0),
  concluida_em   TIMESTAMPTZ,
  arquivada_em   TIMESTAMPTZ,
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_tarefa_conclusao CHECK ((status = 'concluida') = (concluida_em IS NOT NULL)),
  CONSTRAINT ck_tarefa_arquivamento CHECK (arquivada_em IS NULL OR status = 'concluida'),
  CONSTRAINT ck_tarefa_pai_proprio CHECK (tarefa_pai_id IS NULL OR tarefa_pai_id <> id)
);

CREATE INDEX ix_tarefas_usuario_status_posicao ON tarefas (usuario_id, status, posicao);
CREATE INDEX ix_tarefas_pai ON tarefas (tarefa_pai_id);
CREATE INDEX ix_tarefas_concluidas ON tarefas (usuario_id, concluida_em) WHERE status = 'concluida';
CREATE INDEX ix_tarefas_prazo_pendente ON tarefas (usuario_id, prazo)
  WHERE status <> 'concluida' AND prazo IS NOT NULL;
CREATE INDEX ix_tarefas_ativas ON tarefas (usuario_id, status, posicao)
  WHERE arquivada_em IS NULL;
CREATE INDEX ix_tarefas_arquivadas ON tarefas (usuario_id, arquivada_em)
  WHERE arquivada_em IS NOT NULL;

CREATE TABLE etiquetas (
  id         SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome       VARCHAR(50) NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 50),
  cor        VARCHAR(7) NOT NULL DEFAULT '#6366F1' CHECK (cor ~ '^#[0-9A-Fa-f]{6}$'),
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX ux_etiquetas_usuario_nome ON etiquetas (usuario_id, lower(nome));

CREATE TABLE tarefa_etiqueta (
  tarefa_id   INTEGER NOT NULL REFERENCES tarefas(id) ON DELETE CASCADE,
  etiqueta_id INTEGER NOT NULL REFERENCES etiquetas(id) ON DELETE CASCADE,
  PRIMARY KEY (tarefa_id, etiqueta_id)
);

CREATE INDEX ix_tarefa_etiqueta_etiqueta ON tarefa_etiqueta (etiqueta_id);

CREATE OR REPLACE FUNCTION fn_xp_por_prioridade(p_prioridade prioridade_tarefa)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_prioridade
    WHEN 'baixa' THEN 10
    WHEN 'media' THEN 20
    WHEN 'alta' THEN 40
    WHEN 'urgente' THEN 60
  END;
$$;

CREATE OR REPLACE FUNCTION fn_nivel_por_xp(p_xp INTEGER)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT (floor(sqrt(greatest(p_xp, 0) / 100.0)) + 1)::INTEGER;
$$;

CREATE OR REPLACE FUNCTION fn_tarefas_preencher()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.xp_recompensa := fn_xp_por_prioridade(NEW.prioridade);
  NEW.atualizado_em := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tarefas_preencher
BEFORE INSERT OR UPDATE ON tarefas
FOR EACH ROW EXECUTE FUNCTION fn_tarefas_preencher();

CREATE OR REPLACE FUNCTION fn_tarefas_valida_hierarquia()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_pai_usuario INTEGER;
  v_ciclo       BOOLEAN;
BEGIN
  IF NEW.tarefa_pai_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT usuario_id INTO v_pai_usuario FROM tarefas WHERE id = NEW.tarefa_pai_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tarefa pai inexistente.' USING ERRCODE = '23514';
  END IF;

  IF v_pai_usuario <> NEW.usuario_id THEN
    RAISE EXCEPTION 'A tarefa pai pertence a outro usuário.' USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    WITH RECURSIVE ancestrais AS (
      SELECT t.id, t.tarefa_pai_id
      FROM tarefas t
      WHERE t.id = NEW.tarefa_pai_id
      UNION ALL
      SELECT t.id, t.tarefa_pai_id
      FROM tarefas t
      JOIN ancestrais a ON t.id = a.tarefa_pai_id
    )
    SELECT EXISTS (SELECT 1 FROM ancestrais WHERE id = NEW.id) INTO v_ciclo;

    IF v_ciclo THEN
      RAISE EXCEPTION 'Hierarquia inválida: ciclo detectado.' USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tarefas_valida_hierarquia
BEFORE INSERT OR UPDATE OF tarefa_pai_id, usuario_id ON tarefas
FOR EACH ROW EXECUTE FUNCTION fn_tarefas_valida_hierarquia();

CREATE OR REPLACE FUNCTION fn_arvore_tarefa(p_tarefa_id INTEGER, p_usuario_id INTEGER)
RETURNS TABLE (id INTEGER, profundidade INTEGER, caminho INTEGER[])
LANGUAGE sql
STABLE
AS $$
  WITH RECURSIVE arvore AS (
    SELECT t.id, 1 AS profundidade, ARRAY[t.id] AS caminho
    FROM tarefas t
    WHERE t.id = p_tarefa_id AND t.usuario_id = p_usuario_id
    UNION ALL
    SELECT filha.id, a.profundidade + 1, a.caminho || filha.id
    FROM tarefas filha
    JOIN arvore a ON filha.tarefa_pai_id = a.id
    WHERE filha.usuario_id = p_usuario_id
  )
  SELECT a.id, a.profundidade, a.caminho
  FROM arvore a
  ORDER BY a.caminho;
$$;

CREATE OR REPLACE VIEW v_progresso_tarefas AS
SELECT
  t.id,
  COALESCE(s.total_subtarefas, 0)::INTEGER AS total_subtarefas,
  COALESCE(s.subtarefas_concluidas, 0)::INTEGER AS subtarefas_concluidas,
  CASE
    WHEN COALESCE(s.total_subtarefas, 0) = 0 THEN NULL
    ELSE round(100.0 * s.subtarefas_concluidas / s.total_subtarefas, 1)
  END AS percentual_concluido
FROM tarefas t
LEFT JOIN LATERAL (
  SELECT
    count(*) AS total_subtarefas,
    count(*) FILTER (WHERE f.status = 'concluida') AS subtarefas_concluidas
  FROM tarefas f
  WHERE f.tarefa_pai_id = t.id
) s ON TRUE;

CREATE OR REPLACE FUNCTION concluir_tarefa(p_tarefa_id INTEGER, p_usuario_id INTEGER)
RETURNS TABLE (
  xp_ganho INTEGER,
  xp_total_novo INTEGER,
  nivel_anterior INTEGER,
  nivel_novo INTEGER,
  streak_novo INTEGER
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_tarefa      RECORD;
  v_usuario     RECORD;
  v_novo_streak INTEGER;
BEGIN
  SELECT * INTO v_tarefa
  FROM tarefas
  WHERE id = p_tarefa_id AND usuario_id = p_usuario_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tarefa não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_tarefa.status = 'concluida' THEN
    RAISE EXCEPTION 'Tarefa já está concluída.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM tarefas
    WHERE tarefa_pai_id = p_tarefa_id
      AND usuario_id = p_usuario_id
      AND status <> 'concluida'
  ) THEN
    RAISE EXCEPTION 'Conclua todas as subtarefas antes de concluir esta tarefa.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_usuario FROM usuarios WHERE id = p_usuario_id FOR UPDATE;

  UPDATE tarefas
  SET status = 'concluida', concluida_em = now()
  WHERE id = p_tarefa_id;

  IF v_usuario.ultimo_dia_ativo = CURRENT_DATE THEN
    v_novo_streak := v_usuario.streak_atual;
  ELSIF v_usuario.ultimo_dia_ativo = CURRENT_DATE - 1 THEN
    v_novo_streak := v_usuario.streak_atual + 1;
  ELSE
    v_novo_streak := 1;
  END IF;

  UPDATE usuarios
  SET xp_total = xp_total + v_tarefa.xp_recompensa,
      nivel = fn_nivel_por_xp(xp_total + v_tarefa.xp_recompensa),
      streak_atual = v_novo_streak,
      melhor_streak = GREATEST(melhor_streak, v_novo_streak),
      ultimo_dia_ativo = CURRENT_DATE,
      atualizado_em = now()
  WHERE id = p_usuario_id;

  RETURN QUERY
  SELECT v_tarefa.xp_recompensa,
         u.xp_total,
         v_usuario.nivel,
         u.nivel,
         u.streak_atual
  FROM usuarios u
  WHERE u.id = p_usuario_id;
END;
$$;

COMMIT;
