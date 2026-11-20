import { obterPrioridade } from '../../utils/prioridades';

export default function BadgePrioridade({ prioridade }) {
  const dados = obterPrioridade(prioridade);

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${dados.classes}`}
    >
      {dados.rotulo}
    </span>
  );
}
