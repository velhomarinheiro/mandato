// Reconstrução de uma partida a partir da semente e do log (regra de ouro 7).
import { criarPartida } from './estado.js';
import { resolverEtapa } from './fases.js';

/** Refaz a partida usando o evento de criação e as decisões de cada etapa registradas no log. */
export function reconstruirPartida(dados, log) {
  const criacao = log.find((ev) => ev.tipo === 'partida_criada');
  if (!criacao) throw new RangeError('log sem evento partida_criada');
  let estado = criarPartida(dados.cenario, criacao.dados.semente, criacao.dados.papeis);
  for (const ev of log) {
    if (ev.tipo !== 'etapa_resolvida') continue;
    if (ev.dados.fase !== estado.fase || ev.dados.etapa !== estado.etapa) {
      throw new RangeError(`log fora de ordem: esperado ${estado.fase}/${estado.etapa}, veio ${ev.dados.fase}/${ev.dados.etapa}`);
    }
    estado = resolverEtapa(estado, dados, ev.dados.decisoes, ev.dados.explicacoes ?? {}).estado;
  }
  return estado;
}
