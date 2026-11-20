import toast from 'react-hot-toast';
import ToastConquista from '../components/gamificacao/ToastConquista';
import ToastNivel from '../components/gamificacao/ToastNivel';

export function notificarGamificacao(gamificacao) {
  if (!gamificacao) return;

  const { xpGanho, nivelAnterior, nivelAtual, conquistasDesbloqueadas = [] } = gamificacao;

  toast.success(`+${xpGanho} XP`, { duration: 3000, position: 'top-right' });

  if (nivelAtual > nivelAnterior) {
    toast.custom((t) => <ToastNivel nivel={nivelAtual} id={t.id} />, {
      duration: 5000,
      position: 'top-center',
    });
  }

  for (const conquista of conquistasDesbloqueadas) {
    toast.custom((t) => <ToastConquista conquista={conquista} id={t.id} />, {
      duration: 6000,
      position: 'top-right',
    });
  }
}
