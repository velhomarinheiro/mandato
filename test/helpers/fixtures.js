// Utilidades de teste: cenário padrão, papéis e congelamento profundo.
import cenarioPadrao from '../../data/cenarios/porto-esperanca.json' with { type: 'json' };
import programasJson from '../../data/cartas/programas.json' with { type: 'json' };
import crisesJson from '../../data/crises.json' with { type: 'json' };
import referenciasJson from '../../data/referencias.json' with { type: 'json' };
import { criarPartida } from '../../src/engine/estado.js';
import { resolverEtapa } from '../../src/engine/fases.js';

export const cenario = cenarioPadrao;

/** Pacote de dados que o motor recebe: cenário, cartas e catálogo de crises. */
export const DADOS = Object.freeze({ cenario: cenarioPadrao, cartas: programasJson.cartas, crises: crisesJson.crises });

/** Leituras de referência (data/referencias.json), como o servidor as recebe. */
export const REFERENCIAS = Object.freeze({ obras: referenciasJson.obras, regras: referenciasJson.regras });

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

/**
 * Resolve etapas (com decisões padrão ou dadas por `decisoes(estado)`) até chegar
 * ao ano/fase/etapa pedidos. Falha se a partida terminar antes.
 */
export function irAte(estado, { ano = estado.ano, fase, etapa }, decisoes = () => ({})) {
  let e = estado;
  for (let n = 0; !(e.ano === ano && e.fase === fase && e.etapa === etapa); n++) {
    if (e.status !== 'em_andamento' || n > 300) throw new Error(`não chegou a ${ano}/${fase}/${etapa} (status ${e.status})`);
    e = resolverEtapa(e, DADOS, decisoes(e)).estado;
  }
  return e;
}

/** Resolve a etapa atual e devolve só o estado. */
export function resolver(estado, decisoes = {}) {
  return resolverEtapa(estado, DADOS, decisoes).estado;
}

/**
 * Saúde Fiscal usada nos testes de regra que navegam até uma etapa (orçamento do ano = 9).
 * Fixá-la aqui evita que a calibração do cenário quebre testes que não tratam de calibração.
 */
export const FISCAL_TESTE = 4;

/** Estado novo já parado na etapa pedida do ano 1. */
export function partidaEm(fase, etapa, { semente = 'm2', papeis = PAPEIS_BASICOS, ajuste, fiscal = FISCAL_TESTE } = {}) {
  let e = criarPartida(cenarioPadrao, semente, papeis);
  e = comAjuste(e, (x) => { x.trilhas.fiscal = fiscal; ajuste?.(x); });
  return irAte(e, { fase, etapa });
}
