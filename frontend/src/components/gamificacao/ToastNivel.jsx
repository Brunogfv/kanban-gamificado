import toast from 'react-hot-toast';

export default function ToastNivel({ nivel, id }) {
  return (
    <div className="flex w-80 items-center gap-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-4 text-white shadow-xl">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/15 text-2xl font-bold">
        ★
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-100">Novo nível</p>
        <p className="text-lg font-bold leading-tight">Você chegou ao nível {nivel}!</p>
      </div>
      <button
        type="button"
        onClick={() => toast.dismiss(id)}
        className="text-lg leading-none text-indigo-100 transition hover:text-white"
        aria-label="Fechar notificação"
      >
        ×
      </button>
    </div>
  );
}
