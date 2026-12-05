// Aplicação de deltas simples (trilhas, confiança cívica, recursos do ano).
import { PARAMETROS } from './parametros.js';
import { aplicarDeltaNaCopia, limitarTrilha } from './trilhas.js';

const RECURSOS_DO_ANO = { capital_politico: 'EXE', mobilizacao: 'SOC' };

/** Aplica um delta a uma trilha, à confiança cívica ou a um recurso do ano. */
export function aplicarDeltaSimplesNaCopia(copia, chave, delta) {
  if (chave === 'confianca_civica') {
    copia.oculto.confianca_civica = limitarTrilha(copia.oculto.confianca_civica + delta);
    return;
  }
  if (chave in RECURSOS_DO_ANO) {
    const papel = RECURSOS_DO_ANO[chave];
    copia.recursos[papel][chave] = Math.max(0, copia.recursos[papel][chave] + delta);
    return;
  }
  if (PARAMETROS.TRILHAS_SIMPLES.includes(chave) || chave.startsWith('valor.')) {
    aplicarDeltaNaCopia(copia, chave, delta);
    return;
  }
  throw new RangeError(`efeito desconhecido: ${chave}`);
}

/**
 * R-8.5: custo em orçamento depois da F3. Sai primeiro da reserva; o que faltar
 * vira dívida descontada do orçamento do ano seguinte. Devolve { daReserva, divida }.
 */
export function pagarCustoPosExecucaoNaCopia(copia, custo) {
  const daReserva = Math.min(copia.recursos.EXE.reserva, custo);
  copia.recursos.EXE.reserva -= daReserva;
  const divida = custo - daReserva;
  copia.pendentes.dividaOrcamento += divida;
  return { daReserva, divida };
}
