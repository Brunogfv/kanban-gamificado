import toast from 'react-hot-toast';

export default function ToastConquista({ conquista, id }) {
  return (
    <div className="flex w-80 items-start gap-3 rounded-xl border border-indigo-200 bg-white dark:bg-slate-900 p-3.5 shadow-lg">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-2xl">
        {conquista.icone}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-500 dark:text-indigo-400">
          Conquista desbloqueada
        </p>
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{conquista.nome}</p>
        <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">+{conquista.xpBonus} XP de bônus</p>
      </div>
      <button
        type="button"
        onClick={() => toast.dismiss(id)}
        className="text-lg leading-none text-slate-300 transition hover:text-slate-500"
        aria-label="Fechar notificação"
      >
        ×
      </button>
    </div>
  );
}
