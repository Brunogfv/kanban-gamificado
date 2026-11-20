const pool = require('../config/postgres');
const HttpError = require('../utils/HttpError');
const { mapear } = require('../utils/mapear');
const { COLUNAS_USUARIO, montarUsuario } = require('./auth.service');
const {
  AtividadeTarefa,
  EventoGamificacao,
  Conquista,
  PerfilGamificacao,
} = require('../models/mongo');

async function registrarConclusao({ usuarioId, tarefa, resultado }) {
  const { xpGanho, nivelAnterior, nivelNovo, streakNovo } = resultado;

  await AtividadeTarefa.create({
    usuarioId,
    tarefaId: tarefa.id,
    tipo: 'concluiu',
    statusNovo: 'concluida',
  });

  const eventos = [
    { usuarioId, tipo: 'xp_ganho', tarefaId: tarefa.id, xp: xpGanho },
    { usuarioId, tipo: 'streak_atualizado', tarefaId: tarefa.id, streak: streakNovo },
  ];

  if (nivelNovo > nivelAnterior) {
    eventos.push({ usuarioId, tipo: 'nivel_subiu', nivelAnterior, nivelNovo });
  }

  const perfil = await PerfilGamificacao.findOneAndUpdate(
    { usuarioId },
    {
      $inc: {
        'contadores.tarefasConcluidas': 1,
        'contadores.urgentesConcluidas': tarefa.prioridade === 'urgente' ? 1 : 0,
      },
      $max: { 'contadores.melhorStreak': streakNovo },
    },
    { upsert: true, returnDocument: 'after' }
  );

  const catalogo = await Conquista.find().lean();
  const jaTem = new Set((perfil.conquistas || []).map((conquista) => conquista.codigo));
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

    for (const conquista of catalogo) {
      if (
        jaTem.has(conquista.codigo) ||
        valores[conquista.criterio.metrica] < conquista.criterio.valorMinimo
      ) {
        continue;
      }

      jaTem.add(conquista.codigo);

      const atualizacao = await PerfilGamificacao.updateOne(
        { usuarioId, 'conquistas.codigo': { $ne: conquista.codigo } },
        { $push: { conquistas: { codigo: conquista.codigo } } }
      );

      if (atualizacao.modifiedCount === 0) continue;

      houveNova = true;
      desbloqueadas.push({
        codigo: conquista.codigo,
        nome: conquista.nome,
        icone: conquista.icone,
        xpBonus: conquista.xpBonus,
      });

      eventos.push({
        usuarioId,
        tipo: 'conquista_desbloqueada',
        conquistaCodigo: conquista.codigo,
        xp: conquista.xpBonus,
      });

      if (conquista.xpBonus > 0) {
        const { rows } = await pool.query(
          `UPDATE usuarios
           SET xp_total = xp_total + $2,
               nivel = fn_nivel_por_xp(xp_total + $2),
               atualizado_em = now()
           WHERE id = $1
           RETURNING nivel`,
          [usuarioId, conquista.xpBonus]
        );

        if (rows[0].nivel > nivelAtual) {
          eventos.push({
            usuarioId,
            tipo: 'nivel_subiu',
            nivelAnterior: nivelAtual,
            nivelNovo: rows[0].nivel,
          });
          nivelAtual = rows[0].nivel;
        }
      }
    }
  }

  await EventoGamificacao.insertMany(eventos);

  return desbloqueadas;
}

async function obterPerfil(usuarioId) {
  const { rows } = await pool.query(
    `SELECT ${COLUNAS_USUARIO}, melhor_streak FROM usuarios WHERE id = $1`,
    [usuarioId]
  );

  if (!rows[0]) throw new HttpError(401, 'Usuário não encontrado.');

  const usuario = montarUsuario(mapear(rows[0]));
  const melhorStreak = rows[0].melhor_streak;

  const perfil = await PerfilGamificacao.findOneAndUpdate(
    { usuarioId },
    {},
    { upsert: true, returnDocument: 'after' }
  );

  const catalogo = await Conquista.find().sort({ xpBonus: 1, codigo: 1 }).lean();
  const desbloqueadas = new Map(
    (perfil.conquistas || []).map((conquista) => [conquista.codigo, conquista.desbloqueadaEm])
  );

  return {
    xpTotal: usuario.xpTotal,
    nivel: usuario.nivel,
    xpNivelAtual: usuario.xpNivelAtual,
    xpProximoNivel: usuario.xpProximoNivel,
    streakAtual: usuario.streakAtual,
    melhorStreak,
    contadores: {
      tarefasConcluidas: perfil.contadores?.tarefasConcluidas ?? 0,
      urgentesConcluidas: perfil.contadores?.urgentesConcluidas ?? 0,
    },
    conquistas: catalogo.map((conquista) => ({
      codigo: conquista.codigo,
      nome: conquista.nome,
      descricao: conquista.descricao,
      icone: conquista.icone,
      xpBonus: conquista.xpBonus,
      desbloqueada: desbloqueadas.has(conquista.codigo),
      desbloqueadaEm: desbloqueadas.get(conquista.codigo) || null,
    })),
  };
}

async function listarEventos(usuarioId, limite) {
  const eventos = await EventoGamificacao.find({ usuarioId })
    .sort({ criadoEm: -1 })
    .limit(limite)
    .lean();

  return eventos.map((evento) => ({
    id: evento._id.toString(),
    tipo: evento.tipo,
    tarefaId: evento.tarefaId ?? null,
    xp: evento.xp ?? null,
    streak: evento.streak ?? null,
    nivelAnterior: evento.nivelAnterior ?? null,
    nivelNovo: evento.nivelNovo ?? null,
    conquistaCodigo: evento.conquistaCodigo ?? null,
    criadoEm: evento.criadoEm,
  }));
}

module.exports = { registrarConclusao, obterPerfil, listarEventos };
