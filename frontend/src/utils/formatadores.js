export function formatarData(valor) {
  if (!valor) return '';
  return new Date(valor).toLocaleDateString('pt-BR');
}

export function formatarDataHora(valor) {
  if (!valor) return '';
  return new Date(valor).toLocaleString('pt-BR');
}

export function paraInputDatetime(valor) {
  if (!valor) return '';
  const data = new Date(valor);
  const pad = (numero) => String(numero).padStart(2, '0');
  return `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}T${pad(
    data.getHours()
  )}:${pad(data.getMinutes())}`;
}

export function estaAtrasada(tarefa) {
  return Boolean(tarefa.prazo) && tarefa.status !== 'concluida' && new Date(tarefa.prazo) < new Date();
}

