import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import CartaoTarefa from './CartaoTarefa';

export default function CartaoArrastavel({ tarefa, aoAbrirTarefa }) {
  const desabilitado = tarefa.status === 'concluida';

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `tarefa-${tarefa.id}`,
    data: { tarefa },
    disabled: desabilitado,
  });

  return (
    <div
      ref={setNodeRef}
      data-tarefa-id={tarefa.id}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      }}
      className={desabilitado ? '' : 'cursor-grab touch-none active:cursor-grabbing'}
      {...attributes}
      {...listeners}
      onClick={() => aoAbrirTarefa?.(tarefa)}
    >
      <CartaoTarefa tarefa={tarefa} />
    </div>
  );
}
