// Efeito de uma revelação pública (R-7.7) e resignação (R-7.8).
import { PARAMETROS } from './parametros.js';
import { aplicarDeltaNaCopia } from './trilhas.js';

/** R-7.7: expectativa de sanção conforme o histórico do mandato. */
export function expectativaDeSancao(mandato) {
  if (mandato.houveSancao) return PARAMETROS.EXPECTATIVA_SANCAO.sancao;
  if (mandato.houveRespostaBranda) return PARAMETROS.EXPECTATIVA_SANCAO.branda;
  return PARAMETROS.EXPECTATIVA_SANCAO.nunca;
}

/** R-7.7: alcance = transp_fato ÷ 10, com +0,3 se a SOC mobilizar, limitado a 1. */
export function alcanceDaRevelacao(transpFato, mobilizada) {
  return Math.min(1, transpFato / 10 + (mobilizada ? PARAMETROS.BONUS_ALCANCE_MOBILIZACAO : 0));
}

/** R-7.7: impacto em legitimidade = ⌊3 × Alcance × Saliência × Expectativa⌋. */
export function impactoDaRevelacao({ alcance, saliencia, expectativa }) {
  if (alcance <= 0 || saliencia <= 0 || expectativa <= 0) return 0;
  // Arredonda antes do piso para evitar erros de ponto flutuante (ex.: 2,9999…).
  const bruto = Math.round(PARAMETROS.FATOR_REVELACAO * alcance * saliencia * expectativa * 1e9) / 1e9;
  return Math.floor(bruto);
}

/**
 * Aplica uma revelação pública: perda de legitimidade (R-7.7) e, se a confiança
 * cívica estiver abaixo de 3, perda de mobilização da SOC no ano seguinte (R-7.8).
 * Devolve o impacto aplicado.
 */
export function aplicarRevelacaoNaCopia(copia, { saliencia, mobilizada, expectativa }) {
  const impacto = impactoDaRevelacao({
    alcance: alcanceDaRevelacao(copia.trilhas.transp_fato, mobilizada),
    saliencia: Math.min(1, saliencia),
    expectativa: expectativa ?? expectativaDeSancao(copia.mandato),
  });
  if (impacto > 0) aplicarDeltaNaCopia(copia, 'legitimidade', -impacto);
  if (copia.oculto.confianca_civica < PARAMETROS.LIMIAR_RESIGNACAO) copia.oculto.mobilizacaoPerdida += 1;
  return impacto;
}
