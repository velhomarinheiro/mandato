// Utilidades de teste: cenário padrão, papéis e congelamento profundo.
import cenarioPadrao from '../../data/cenarios/porto-esperanca.json' with { type: 'json' };

export const cenario = cenarioPadrao;

export const PAPEIS_BASICOS = {
  EXE: { controle: 'humano' },
  LEG: { controle: 'humano' },
  CTL: { controle: 'humano' },
  SOC: { controle: 'humano' },
};

export const PAPEIS_COM_PAR = { ...PAPEIS_BASICOS, PAR: { controle: 'bot', perfilBot: null } };

/** Congela o objeto em profundidade, para provar que o motor não o altera. */
export function congelar(obj) {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const v of Object.values(obj)) congelar(v);
  }
  return obj;
}

/** Devolve uma cópia do estado com alterações aplicadas por `fn` (só para montar cenários de teste). */
export function comAjuste(estado, fn) {
  const copia = structuredClone(estado);
  fn(copia);
  return copia;
}
