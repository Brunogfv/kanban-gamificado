import { useEffect, useState } from 'react';

export function useDebounce(valor, atraso = 300) {
  const [debounced, setDebounced] = useState(valor);

  useEffect(() => {
    const temporizador = setTimeout(() => setDebounced(valor), atraso);
    return () => clearTimeout(temporizador);
  }, [valor, atraso]);

  return debounced;
}
