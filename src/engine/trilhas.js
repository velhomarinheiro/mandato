// Trilhas comuns (R-3.1): todas inteiras, de 0 a 10.
import { PARAMETROS } from './parametros.js';

/** R-3.1: limita um valor de trilha ao intervalo 0..10. */
export function limitarTrilha(valor) {
  return Math.min(PARAMETROS.TRILHA_MAX, Math.max(PARAMETROS.TRILHA_MIN, valor));
}

/**
 * R-3.1: soma `delta` a uma trilha e devolve um novo estado.
 * `trilha` é um código simples ('legitimidade') ou de valor ('valor.saude').
 */
export function aplicarDeltaTrilha(estado, trilha, delta) {
  const novo = structuredClone(estado);
  aplicarDeltaNaCopia(novo, trilha, delta);
  return novo;
}

/** Uso interno do motor: altera a cópia que a própria função criou. */
export function aplicarDeltaNaCopia(copia, trilha, delta) {
  if (trilha.startsWith('valor.')) {
    const area = trilha.slice('valor.'.length);
    if (!(area in copia.trilhas.valor)) throw new RangeError(`trilha desconhecida: ${trilha}`);
    copia.trilhas.valor[area] = limitarTrilha(copia.trilhas.valor[area] + delta);
    return;
  }
  if (!PARAMETROS.TRILHAS_SIMPLES.includes(trilha)) throw new RangeError(`trilha desconhecida: ${trilha}`);
  copia.trilhas[trilha] = limitarTrilha(copia.trilhas[trilha] + delta);
}
