import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { mensagemDeErro } from '../api/cliente';
import BadgePrioridade from '../components/tarefas/BadgePrioridade';
import { useConfigQuadro } from '../hooks/useConfig';
import { useAtividadesPorTipo, useResumoRelatorio, useXpPorDia } from '../hooks/useRelatorios';
import { formatarData } from '../utils/formatadores';

const CORES_STATUS = { a_fazer: '#64748b', em_andamento: '#6366f1', concluida: '#10b981' };
const ROTULOS_STATUS = { a_fazer: 'A fazer', em_andamento: 'Em andamento', concluida: 'Concluída' };
const CORES_PRIORIDADE = { baixa: '#10b981', media: '#f59e0b', alta: '#f97316', urgente: '#ef4444' };
const ROTULOS_PRIORIDADE = { baixa: 'Baixa', media: 'Média', alta: 'Alta', urgente: 'Urgente' };
const ROTULOS_ATIVIDADE = {
  criou: 'Criou',
  editou: 'Editou',
  moveu: 'Moveu',
  concluiu: 'Concluiu',
  excluiu: 'Excluiu',
  arquivou: 'Arquivou',
  desarquivou: 'Desarquivou',
};

function Cartao({ titulo, subtitulo, children, className = '' }) {
  return (
    <article
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{titulo}</h2>
        {subtitulo && (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitulo}</p>
        )}
      </div>
      {children}
    </article>
  );
}

function Vazio({ texto }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-400 dark:border-slate-700 dark:text-slate-500">
      {texto}
    </p>
  );
}

function CartaoEstat({ rotulo, valor, destaque = 'text-slate-900 dark:text-slate-100' }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {rotulo}
      </p>
      <p className={`mt-1 text-2xl font-bold ${destaque}`}>{valor}</p>
    </div>
  );
}

export default function Relatorios() {
  const [dias, setDias] = useState(30);
  const resumo = useResumoRelatorio();
  const xp = useXpPorDia(dias);
  const atividades = useAtividadesPorTipo(dias);
  const { data: config } = useConfigQuadro();

  const escuro = config?.tema === 'escuro';
  const corTexto = escuro ? '#94a3b8' : '#64748b';
  const corGrade = escuro ? '#1e293b' : '#e2e8f0';
  const estiloTooltip = {
    backgroundColor: escuro ? '#0f172a' : '#ffffff',
    borderColor: escuro ? '#1e293b' : '#e2e8f0',
    color: escuro ? '#e2e8f0' : '#0f172a',
    borderRadius: 8,
  };

  const status = useMemo(
    () =>
      (resumo.data?.porStatus ?? []).map((item) => ({
        ...item,
        rotulo: ROTULOS_STATUS[item.status] ?? item.status,
      })),
    [resumo.data]
  );

  const prioridades = useMemo(
    () =>
      (resumo.data?.porPrioridade ?? []).map((item) => ({
        ...item,
        rotulo: ROTULOS_PRIORIDADE[item.prioridade] ?? item.prioridade,
      })),
    [resumo.data]
  );

  const atividadesRotuladas = useMemo(
    () =>
      (atividades.data ?? []).map((item) => ({
        ...item,
        rotulo: ROTULOS_ATIVIDADE[item.tipo] ?? item.tipo,
      })),
    [atividades.data]
  );

  const xpDados = xp.data ?? [];
  const atrasadas = resumo.data?.atrasadas ?? [];
  const totalStatus = status.reduce((soma, item) => soma + item.total, 0);
  const totalPrioridade = prioridades.reduce((soma, item) => soma + item.total, 0);
  const totalAtividades = atividadesRotuladas.reduce((soma, item) => soma + item.total, 0);
  const statusComDados = status.filter((item) => item.total > 0);
  const prioridadesComDados = prioridades.filter((item) => item.total > 0);

  const carregando = resumo.isLoading || xp.isLoading || atividades.isLoading;
  const erro = resumo.isError || xp.isError || atividades.isError;

  function tentarNovamente() {
    resumo.refetch();
    xp.refetch();
    atividades.refetch();
  }

  if (carregando) {
    return (
      <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white p-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500 dark:border-slate-700" />
          Carregando relatórios...
        </div>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
        <p>{mensagemDeErro(resumo.error ?? xp.error ?? atividades.error)}</p>
        <button
          type="button"
          onClick={tentarNovamente}
          className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-100 dark:bg-slate-900 dark:ring-red-500/30 dark:hover:bg-slate-800"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Relatórios</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Acompanhe seu progresso no quadro.
          </p>
        </div>

        <label
          htmlFor="relatorio-dias"
          className="text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          Período
          <select
            id="relatorio-dias"
            value={dias}
            onChange={(evento) => setDias(Number(evento.target.value))}
            className="ml-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value={7}>7 dias</option>
            <option value={30}>30 dias</option>
            <option value={90}>90 dias</option>
          </select>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CartaoEstat
          rotulo="Concluídas na semana"
          valor={resumo.data?.concluidasNaSemana ?? 0}
          destaque="text-emerald-600 dark:text-emerald-400"
        />
        <CartaoEstat
          rotulo="Tarefas atrasadas"
          valor={atrasadas.length}
          destaque="text-red-600 dark:text-red-400"
        />
        <CartaoEstat rotulo="Tarefas cadastradas" valor={totalStatus} />
        <CartaoEstat
          rotulo="Atividades no período"
          valor={totalAtividades}
          destaque="text-indigo-600 dark:text-indigo-400"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Cartao titulo="XP por dia" subtitulo={`Últimos ${dias} dias`} className="lg:col-span-2">
          {xpDados.length === 0 ? (
            <Vazio texto="Sem XP registrado no período." />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={xpDados} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="xpGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={corGrade} strokeDasharray="3 3" />
                <XAxis dataKey="data" tick={{ fill: corTexto, fontSize: 12 }} />
                <YAxis yAxisId="xp" tick={{ fill: corTexto, fontSize: 12 }} />
                <YAxis
                  yAxisId="tarefas"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fill: corTexto, fontSize: 12 }}
                />
                <Tooltip contentStyle={estiloTooltip} />
                <Legend wrapperStyle={{ color: corTexto, fontSize: 12 }} />
                <Area
                  yAxisId="xp"
                  type="monotone"
                  dataKey="xp"
                  name="XP"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fill="url(#xpGradient)"
                />
                <Line
                  yAxisId="tarefas"
                  type="monotone"
                  dataKey="tarefas"
                  name="Tarefas"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </Cartao>

        <Cartao titulo="Atividades por tipo" subtitulo={`Últimos ${dias} dias`}>
          {totalAtividades === 0 ? (
            <Vazio texto="Sem atividades no período." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={atividadesRotuladas} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke={corGrade} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="rotulo" tick={{ fill: corTexto, fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: corTexto, fontSize: 12 }} />
                <Tooltip contentStyle={estiloTooltip} />
                <Bar dataKey="total" name="Atividades" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Cartao>

        <Cartao titulo="Tarefas por status">
          {totalStatus === 0 ? (
            <Vazio texto="Sem tarefas cadastradas." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={statusComDados}
                  dataKey="total"
                  nameKey="rotulo"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {statusComDados.map((item) => (
                    <Cell key={item.status} fill={CORES_STATUS[item.status]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={estiloTooltip} />
                <Legend wrapperStyle={{ color: corTexto, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Cartao>

        <Cartao titulo="Tarefas por prioridade">
          {totalPrioridade === 0 ? (
            <Vazio texto="Sem tarefas cadastradas." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={prioridadesComDados}
                  dataKey="total"
                  nameKey="rotulo"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {prioridadesComDados.map((item) => (
                    <Cell key={item.prioridade} fill={CORES_PRIORIDADE[item.prioridade]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={estiloTooltip} />
                <Legend wrapperStyle={{ color: corTexto, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Cartao>
      </div>

      <Cartao titulo="Tarefas atrasadas" subtitulo="Prazo vencido e ainda não concluídas">
        {atrasadas.length === 0 ? (
          <Vazio texto="Nenhuma tarefa atrasada." />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {atrasadas.map((tarefa) => (
              <li
                key={tarefa.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                    {tarefa.titulo}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    Prazo: {formatarData(tarefa.prazo)}
                  </p>
                </div>
                <BadgePrioridade prioridade={tarefa.prioridade} />
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </section>
  );
}
